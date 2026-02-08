import { VoiceState, ChannelType, PermissionFlagsBits } from 'discord.js';
import { prisma } from '../index.js';

export async function handleVoiceStateUpdate(oldState: VoiceState, newState: VoiceState) {
  const guildId = newState.guild.id;

  const guildSettings = await prisma.guild.findUnique({
    where: { id: guildId },
  });

  if (!guildSettings?.generatorChannelId) return;

  // ジェネレータに参加→作成
  if (newState.channelId === guildSettings.generatorChannelId && oldState.channelId !== guildSettings.generatorChannelId) {
    await createTempChannel(newState, guildSettings);
  }

  // 空になったら削除
  if (oldState.channel && oldState.channel.type === ChannelType.GuildVoice) {
    const tempChannel = await prisma.tempChannel.findUnique({
      where: { id: oldState.channelId! },
    });

    if (tempChannel && oldState.channel.members.size === 0) {
      try {
        await oldState.channel.delete();
        // テキストチャンネルも削除
        if (tempChannel.textChannelId) {
          const textChannel = await oldState.guild.channels.fetch(tempChannel.textChannelId).catch(() => null);
          if (textChannel) await textChannel.delete();
        }
        await prisma.tempChannel.delete({
          where: { id: oldState.channelId! },
        });
        console.log(`🗑️ Deleted empty temp channel: ${oldState.channelId}`);
      } catch (error) {
        console.error('Failed to delete temp channel:', error);
      }
    }
  }
}

async function createTempChannel(voiceState: VoiceState, guildSettings: any) {
  const member = voiceState.member!;
  const guild = voiceState.guild;

  // ユーザーのデフォルト設定取得
  const userDefaults = await prisma.userDefault.findUnique({
    where: {
      userId_guildId: {
        userId: member.id,
        guildId: guild.id,
      },
    },
  });

  // ボイチャ名生成
  let channelName = userDefaults?.name || guildSettings.defaultName;
  channelName = channelName.replace('{{user}}', member.displayName);

  // テキチャ名生成（聞き専）
  let textChannelName = channelName;
  if (textChannelName.includes('Channel')) {
    textChannelName = textChannelName.replace('Channel', '聞き専');
  } else if (textChannelName.includes('ボイスチャット')) {
    textChannelName = textChannelName.replace('ボイスチャット', '聞き専');
  } else {
    textChannelName += '聞き専';
  }

  try {
    // オーナー権限設定
    const permissionOverwrites: any[] = [
      {
        id: member.id,
        allow: [
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
        ],
      },
    ];

    // ViewableRoleがある場合
    if (guildSettings.viewableRoleId) {
      // @everyoneを非表示
      permissionOverwrites.push({
        id: guild.id,
        deny: [PermissionFlagsBits.ViewChannel],
      });

      // ロール権限設定
      const roleAllow = [];
      const roleDeny = [];

      // 非表示でなければ表示許可
      if (!userDefaults?.isHidden) {
        roleAllow.push(PermissionFlagsBits.ViewChannel);
      } else {
        roleDeny.push(PermissionFlagsBits.ViewChannel);
      }

      // ロック状態なら接続拒否
      if (userDefaults?.isLocked) {
        roleDeny.push(PermissionFlagsBits.Connect);
      }

      permissionOverwrites.push({
        id: guildSettings.viewableRoleId,
        allow: roleAllow,
        deny: roleDeny,
      });
    } else {
      // @everyone制御（通常モード）
      const everyoneDeny = [];
      if (userDefaults?.isLocked) everyoneDeny.push(PermissionFlagsBits.Connect);
      if (userDefaults?.isHidden) everyoneDeny.push(PermissionFlagsBits.ViewChannel);

      if (everyoneDeny.length > 0) {
        permissionOverwrites.push({
          id: guild.id,
          deny: everyoneDeny,
        });
      }
    }

    // ボイチャ作成
    const tempChannel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildVoice,
      parent: guildSettings.categoryId,
      userLimit: userDefaults?.userLimit ?? guildSettings.defaultLimit,
      bitrate: userDefaults?.bitrate ?? guildSettings.defaultBitrate,
      permissionOverwrites,
    });

    // テキチャ作成
    const textChannel = await guild.channels.create({
      name: textChannelName,
      type: ChannelType.GuildText,
      parent: guildSettings.categoryId,
      permissionOverwrites,
    });

    // DB保存
    await prisma.tempChannel.create({
      data: {
        id: tempChannel.id,
        guildId: guild.id,
        ownerId: member.id,
        textChannelId: textChannel.id,
      },
    });

    // ユーザー移動
    await member.voice.setChannel(tempChannel);
    console.log(`✅ Created temp channel for ${member.displayName}: ${tempChannel.id}`);

    // ウェルカムメッセージ送信
    await textChannel.send({
      content: `<@${member.id}> 聞き専チャンネルを作成しました！`,
    });

  } catch (error) {
    console.error('Failed to create temp channel:', error);
  }
}
