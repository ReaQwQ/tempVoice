import {
  ButtonInteraction,
  ModalSubmitInteraction,
  AnySelectMenuInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
  UserSelectMenuBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from 'discord.js';
import { prisma } from '../index.js';

// オーナー確認
async function isChannelOwner(interaction: ButtonInteraction | ModalSubmitInteraction | AnySelectMenuInteraction): Promise<boolean> {
  const member = interaction.member as any;
  if (!member.voice?.channelId) return false;

  const tempChannel = await prisma.tempChannel.findUnique({
    where: { id: member.voice.channelId },
  });

  return tempChannel?.ownerId === member.id;
}

// ボタンクリック処理
export async function handlePanelButton(interaction: ButtonInteraction) {
  const customId = interaction.customId;

  // オーナー確認
  if (!await isChannelOwner(interaction)) {
    return interaction.reply({
      content: '❌ 自分の一時ボイスチャンネルにいる必要があります。',
      ephemeral: true,
    });
  }

  const member = interaction.member as any;
  const channel = member.voice.channel;

  switch (customId) {
    case 'vc_rename':
      await handleRename(interaction);
      break;
    case 'vc_limit':
      await handleLimit(interaction);
      break;
    case 'vc_lock':
      await handleLock(interaction, channel);
      break;
    case 'vc_unlock':
      await handleUnlock(interaction, channel);
      break;
    case 'vc_hide':
      await handleHide(interaction, channel);
      break;
    case 'vc_show':
      await handleShow(interaction, channel);
      break;
    case 'vc_bitrate':
      await handleBitrate(interaction, channel);
      break;
    case 'vc_region':
      await handleRegion(interaction, channel);
      break;
    case 'vc_status':
      await handleStatus(interaction);
      break;
    case 'vc_slowmode':
      await handleSlowmode(interaction);
      break;
    case 'vc_nsfw':
      await handleNSFW(interaction, channel);
      break;
    case 'vc_block':
      await handleBlock(interaction);
      break;
    case 'vc_allow':
      await handleAllow(interaction);
      break;
    case 'vc_transfer':
      await handleTransfer(interaction);
      break;
    case 'vc_kickall':
      await handleKickAll(interaction, channel);
      break;
    case 'vc_save':
      await handleSaveDefault(interaction, channel);
      break;
    case 'vc_info':
      await handleInfo(interaction, channel);
      break;
    case 'vc_delete':
      await handleDelete(interaction, channel);
      break;
    default:
      await interaction.reply({ content: '❌ 不明なボタン操作です。', ephemeral: true });
  }
}

// モーダル送信処理
export async function handlePanelModal(interaction: ModalSubmitInteraction) {
  if (!await isChannelOwner(interaction)) {
    return interaction.reply({
      content: '❌ ボイスチャンネルから退出しています。',
      ephemeral: true,
    });
  }

  const member = interaction.member as any;
  const channel = member.voice.channel;
  const customId = interaction.customId;

  try {
    switch (customId) {
      case 'vc_rename_modal':
        const newName = interaction.fields.getTextInputValue('channel_name');
        await channel.setName(newName);
        await interaction.reply({ content: `✅ チャンネル名を **${newName}** に変更しました`, ephemeral: true });
        break;

      case 'vc_limit_modal':
        const limitStr = interaction.fields.getTextInputValue('user_limit');
        const limit = parseInt(limitStr);
        if (isNaN(limit) || limit < 0 || limit > 99) {
          return interaction.reply({ content: '❌ 0〜99の数字を入力してください（0 = 無制限）', ephemeral: true });
        }
        await channel.setUserLimit(limit);
        await interaction.reply({ content: `✅ 人数制限を **${limit || '無制限'}** に設定しました`, ephemeral: true });
        break;

      case 'vc_status_modal':
        const status = interaction.fields.getTextInputValue('status_text');
        await interaction.client.rest.put(`/channels/${channel.id}/voice-status`, {
          body: {
            status: status || null,
          }
        });
        await interaction.reply({ content: status ? `✅ ステータスを設定しました: **${status}**` : '✅ ステータスをクリアしました', ephemeral: true });
        break;

      case 'vc_slowmode_modal':
        const slowmodeStr = interaction.fields.getTextInputValue('slowmode_seconds');
        const slowmode = parseInt(slowmodeStr);
        if (isNaN(slowmode) || slowmode < 0 || slowmode > 21600) {
          return interaction.reply({ content: '❌ 0〜21600の数字を入力してください（秒）', ephemeral: true });
        }
        await channel.setRateLimitPerUser(slowmode);
        await interaction.reply({ content: `✅ 低速モードを **${slowmode}秒** に設定しました`, ephemeral: true });
        break;

      default:
        await interaction.reply({ content: '❌ 不明なモーダルです。', ephemeral: true });
    }
  } catch (error) {
    console.error('Modal error:', error);
    await interaction.reply({ content: '❌ チャンネル設定の更新に失敗しました。', ephemeral: true });
  }
}

// セレクトメニュー処理
export async function handlePanelSelectMenu(interaction: AnySelectMenuInteraction) {
  if (!await isChannelOwner(interaction)) {
    return interaction.reply({
      content: '❌ ボイスチャンネルから退出しています。',
      ephemeral: true,
    });
  }

  const member = interaction.member as any;
  const channel = member.voice.channel;
  const customId = interaction.customId;

  try {
    if (customId === 'vc_bitrate_select') {
      const bitrate = parseInt((interaction as any).values[0]);
      await channel.setBitrate(bitrate * 1000);
      await interaction.reply({
        content: `✅ ビットレートを **${bitrate} kbps** に設定しました`,
        ephemeral: true,
      });
    } else if (customId === 'vc_region_select') {
      const region = (interaction as any).values[0];
      await channel.setRTCRegion(region === 'auto' ? null : region);
      await interaction.reply({
        content: `✅ 地域を **${region === 'auto' ? '自動' : region}** に変更しました`,
        ephemeral: true,
      });
    } else if (customId === 'vc_block_user') {
      const userId = (interaction as any).values[0];
      const targetUser = await interaction.guild!.members.fetch(userId);

      await channel.permissionOverwrites.create(userId, {
        Connect: false,
        ViewChannel: false,
      });

      // チャンネル内ならキック
      if (targetUser.voice.channelId === channel.id) {
        await targetUser.voice.disconnect('チャンネルオーナーによりブロックされました');
      }

      await interaction.reply({
        content: `✅ **${targetUser.displayName}** をこのチャンネルからブロックしました`,
        ephemeral: true,
      });
    } else if (customId === 'vc_allow_user') {
      const userId = (interaction as any).values[0];
      const targetUser = await interaction.guild!.members.fetch(userId);

      await channel.permissionOverwrites.delete(userId);

      await interaction.reply({
        content: `✅ **${targetUser.displayName}** の制限を解除しました`,
        ephemeral: true,
      });
    } else if (customId === 'vc_transfer_user') {
      const userId = (interaction as any).values[0];
      const targetUser = await interaction.guild!.members.fetch(userId);

      if (!targetUser.voice.channelId || targetUser.voice.channelId !== channel.id) {
        return interaction.reply({
          content: '❌ 選択したユーザーはこのボイスチャンネルにいません。',
          ephemeral: true,
        });
      }

      // DB更新
      await prisma.tempChannel.update({
        where: { id: channel.id },
        data: { ownerId: userId },
      });

      // 権限譲渡
      await channel.permissionOverwrites.delete(member.id);
      await channel.permissionOverwrites.create(userId, {
        ManageChannels: true,
        MoveMembers: true,
        Connect: true,
      });

      await interaction.reply({
        content: `✅ **${targetUser.displayName}** に所有権を譲渡しました`,
        ephemeral: true,
      });
    }
  } catch (error) {
    console.error('Select menu error:', error);
    await interaction.reply({ content: '❌ チャンネルの更新に失敗しました。', ephemeral: true });
  }
}

// 各ボタンハンドラ
async function handleRename(interaction: ButtonInteraction) {
  const modal = new ModalBuilder()
    .setCustomId('vc_rename_modal')
    .setTitle('チャンネル名変更');

  const nameInput = new TextInputBuilder()
    .setCustomId('channel_name')
    .setLabel('新しいチャンネル名')
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(nameInput));
  await interaction.showModal(modal);
}

async function handleLimit(interaction: ButtonInteraction) {
  const modal = new ModalBuilder()
    .setCustomId('vc_limit_modal')
    .setTitle('人数制限設定');

  const limitInput = new TextInputBuilder()
    .setCustomId('user_limit')
    .setLabel('人数制限（0 = 無制限）')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('0-99')
    .setMaxLength(2)
    .setRequired(true);

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(limitInput));
  await interaction.showModal(modal);
}

async function handleLock(interaction: ButtonInteraction, channel: any) {
  const guildSettings = await prisma.guild.findUnique({ where: { id: interaction.guildId! } });
  const targetId = guildSettings?.viewableRoleId || interaction.guildId!;

  await channel.permissionOverwrites.edit(targetId, {
    Connect: false,
  });
  await interaction.reply({ content: '🔒 チャンネルをロックしました。許可されたユーザーのみ参加できます。', ephemeral: true });
}

async function handleUnlock(interaction: ButtonInteraction, channel: any) {
  const guildSettings = await prisma.guild.findUnique({ where: { id: interaction.guildId! } });
  const targetId = guildSettings?.viewableRoleId || interaction.guildId!;

  await channel.permissionOverwrites.edit(targetId, {
    Connect: null,
  });
  await interaction.reply({ content: '🔓 チャンネルのロックを解除しました。誰でも参加できます。', ephemeral: true });
}

async function handleHide(interaction: ButtonInteraction, channel: any) {
  const guildSettings = await prisma.guild.findUnique({ where: { id: interaction.guildId! } });
  const targetId = guildSettings?.viewableRoleId || interaction.guildId!;

  await channel.permissionOverwrites.edit(targetId, {
    ViewChannel: false,
  });
  await interaction.reply({ content: '👻 チャンネルを非表示にしました。', ephemeral: true });
}

async function handleShow(interaction: ButtonInteraction, channel: any) {
  const guildSettings = await prisma.guild.findUnique({ where: { id: interaction.guildId! } });
  const targetId = guildSettings?.viewableRoleId || interaction.guildId!;

  // everyoneならnull、ロールならtrue
  const permissionValue = targetId === interaction.guildId! ? null : true;

  await channel.permissionOverwrites.edit(targetId, {
    ViewChannel: permissionValue,
  });
  await interaction.reply({ content: '👁 チャンネルを表示しました。', ephemeral: true });
}

async function handleBitrate(interaction: ButtonInteraction, channel: any) {
  const currentBitrate = channel.bitrate / 1000;

  const bitrateMenu = new StringSelectMenuBuilder()
    .setCustomId('vc_bitrate_select')
    .setPlaceholder(`現在: ${currentBitrate}kbps`)
    .addOptions(
      new StringSelectMenuOptionBuilder().setLabel('8 kbps').setValue('8').setDescription('最低音質'),
      new StringSelectMenuOptionBuilder().setLabel('16 kbps').setValue('16').setDescription('低音質'),
      new StringSelectMenuOptionBuilder().setLabel('32 kbps').setValue('32').setDescription('普通'),
      new StringSelectMenuOptionBuilder().setLabel('64 kbps').setValue('64').setDescription('標準（デフォルト）'),
      new StringSelectMenuOptionBuilder().setLabel('96 kbps').setValue('96').setDescription('高音質'),
      new StringSelectMenuOptionBuilder().setLabel('128 kbps').setValue('128').setDescription('最高音質'),
      new StringSelectMenuOptionBuilder().setLabel('256 kbps').setValue('256').setDescription('ブースト1'),
      new StringSelectMenuOptionBuilder().setLabel('384 kbps').setValue('384').setDescription('ブースト2（最高）')
    );

  await interaction.reply({
    content: '🎙 ビットレートを選択してください：',
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(bitrateMenu)],
    ephemeral: true,
  });
}

async function handleRegion(interaction: ButtonInteraction, channel: any) {
  const regionMenu = new StringSelectMenuBuilder()
    .setCustomId('vc_region_select')
    .setPlaceholder('地域を選択')
    .addOptions(
      new StringSelectMenuOptionBuilder().setLabel('自動').setValue('auto').setDescription('Discordが最適な地域を選択'),
      new StringSelectMenuOptionBuilder().setLabel('日本').setValue('japan'),
      new StringSelectMenuOptionBuilder().setLabel('シンガポール').setValue('singapore'),
      new StringSelectMenuOptionBuilder().setLabel('香港').setValue('hongkong'),
      new StringSelectMenuOptionBuilder().setLabel('韓国').setValue('south-korea'),
      new StringSelectMenuOptionBuilder().setLabel('シドニー').setValue('sydney'),
      new StringSelectMenuOptionBuilder().setLabel('インド').setValue('india'),
      new StringSelectMenuOptionBuilder().setLabel('US West').setValue('us-west'),
      new StringSelectMenuOptionBuilder().setLabel('US East').setValue('us-east'),
      new StringSelectMenuOptionBuilder().setLabel('US Central').setValue('us-central'),
      new StringSelectMenuOptionBuilder().setLabel('US South').setValue('us-south'),
      new StringSelectMenuOptionBuilder().setLabel('ヨーロッパ').setValue('europe'),
      new StringSelectMenuOptionBuilder().setLabel('ブラジル').setValue('brazil'),
      new StringSelectMenuOptionBuilder().setLabel('ロシア').setValue('russia'),
      new StringSelectMenuOptionBuilder().setLabel('南アフリカ').setValue('southafrica')
    );

  await interaction.reply({
    content: '🔊 地域を選択してください：',
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(regionMenu)],
    ephemeral: true,
  });
}

async function handleStatus(interaction: ButtonInteraction) {
  const modal = new ModalBuilder()
    .setCustomId('vc_status_modal')
    .setTitle('ステータス設定');

  const statusInput = new TextInputBuilder()
    .setCustomId('status_text')
    .setLabel('ステータステキスト（空欄でクリア）')
    .setStyle(TextInputStyle.Short)
    .setMaxLength(500)
    .setRequired(false);

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(statusInput));
  await interaction.showModal(modal);
}

async function handleSlowmode(interaction: ButtonInteraction) {
  const modal = new ModalBuilder()
    .setCustomId('vc_slowmode_modal')
    .setTitle('低速モード設定');

  const slowmodeInput = new TextInputBuilder()
    .setCustomId('slowmode_seconds')
    .setLabel('低速モード（秒、0 = オフ）')
    .setStyle(TextInputStyle.Short)
    .setPlaceholder('0-21600')
    .setMaxLength(5)
    .setRequired(true);

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(slowmodeInput));
  await interaction.showModal(modal);
}

async function handleNSFW(interaction: ButtonInteraction, channel: any) {
  const isNSFW = channel.nsfw;
  await channel.setNSFW(!isNSFW);
  await interaction.reply({
    content: isNSFW ? '✅ NSFWモードを無効にしました' : '🔞 NSFWモードを有効にしました',
    ephemeral: true,
  });
}

async function handleBlock(interaction: ButtonInteraction) {
  const userMenu = new UserSelectMenuBuilder()
    .setCustomId('vc_block_user')
    .setPlaceholder('ブロックするユーザーを選択')
    .setMaxValues(1);

  await interaction.reply({
    content: '🚫 ブロックするユーザーを選択してください：',
    components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(userMenu)],
    ephemeral: true,
  });
}

async function handleAllow(interaction: ButtonInteraction) {
  const userMenu = new UserSelectMenuBuilder()
    .setCustomId('vc_allow_user')
    .setPlaceholder('ブロック解除するユーザーを選択')
    .setMaxValues(1);

  await interaction.reply({
    content: '✅ ブロックを解除するユーザーを選択してください：',
    components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(userMenu)],
    ephemeral: true,
  });
}

async function handleTransfer(interaction: ButtonInteraction) {
  const userMenu = new UserSelectMenuBuilder()
    .setCustomId('vc_transfer_user')
    .setPlaceholder('新しいオーナーを選択')
    .setMaxValues(1);

  await interaction.reply({
    content: '👑 所有権を譲渡するユーザーを選択してください（チャンネルにいる必要があります）：',
    components: [new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(userMenu)],
    ephemeral: true,
  });
}

async function handleKickAll(interaction: ButtonInteraction, channel: any) {
  const member = interaction.member as any;
  const membersToKick = channel.members.filter((m: any) => m.id !== member.id);

  for (const [id, memberToKick] of membersToKick) {
    await (memberToKick as any).voice.disconnect('チャンネルオーナーによりキックされました');
  }

  await interaction.reply({
    content: `⏏ ${membersToKick.size}人のメンバーをキックしました`,
    ephemeral: true,
  });
}

async function handleSaveDefault(interaction: ButtonInteraction, channel: any) {
  const member = interaction.member as any;
  const guildId = interaction.guildId!;

  await prisma.userDefault.upsert({
    where: {
      userId_guildId: {
        userId: member.id,
        guildId: guildId,
      },
    },
    create: {
      userId: member.id,
      guildId: guildId,
      name: channel.name,
      userLimit: channel.userLimit,
      bitrate: channel.bitrate,
    },
    update: {
      name: channel.name,
      userLimit: channel.userLimit,
      bitrate: channel.bitrate,
    },
  });

  await interaction.reply({
    content: '💾 現在の設定をデフォルトとして保存しました！',
    ephemeral: true,
  });
}

async function handleInfo(interaction: ButtonInteraction, channel: any) {
  const tempChannel = await prisma.tempChannel.findUnique({
    where: { id: channel.id },
  });

  const guildSettings = await prisma.guild.findUnique({ where: { id: interaction.guildId! } });
  const targetId = guildSettings?.viewableRoleId || interaction.guildId!;

  const owner = await interaction.guild!.members.fetch(tempChannel!.ownerId);
  const createdAt = Math.floor(tempChannel!.createdAt.getTime() / 1000);

  // 対象ロールの権限取得
  const permissions = channel.permissionOverwrites.cache.get(targetId);

  const isLocked = permissions?.deny.has(PermissionFlagsBits.Connect);
  const isHidden = permissions?.deny.has(PermissionFlagsBits.ViewChannel);

  const embed = new EmbedBuilder()
    .setTitle(`📋 ${channel.name}`)
    .setColor(0x5865F2)
    .addFields(
      { name: '👑 オーナー', value: `<@${owner.id}>`, inline: true },
      { name: '👥 人数制限', value: channel.userLimit ? `${channel.userLimit}人` : '無制限', inline: true },
      { name: '🎙 ビットレート', value: `${channel.bitrate / 1000} kbps`, inline: true },
      { name: '🔒 ロック', value: isLocked ? 'はい' : 'いいえ', inline: true },
      { name: '👻 非表示', value: isHidden ? 'はい' : 'いいえ', inline: true },
      { name: '🔞 NSFW', value: channel.nsfw ? 'はい' : 'いいえ', inline: true },
      { name: '📅 作成日時', value: `<t:${createdAt}:R>`, inline: false }
    );

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleDelete(interaction: ButtonInteraction, channel: any) {
  await interaction.reply({
    content: '⚠️ 本当にこのチャンネルを削除しますか？この操作は取り消せません。',
    ephemeral: true,
  });

  try {
    await prisma.tempChannel.delete({
      where: { id: channel.id },
    });
    await channel.delete();
  } catch (error) {
    console.error('Delete error:', error);
  }
}
