import {
  ChatInputCommandInteraction,
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
} from 'discord.js';
import { prisma } from '../index.js';

export async function handleSetupCommand(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ ephemeral: true });

  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.editReply('❌ このコマンドを使用するには管理者権限が必要です。');
  }

  const category = interaction.options.getChannel('category', true);
  const panelChannel = interaction.options.getChannel('panel-channel', true);
  const generatorName = interaction.options.getString('generator-name') || '➕ 参加して作成';

  if (category.type !== ChannelType.GuildCategory) {
    return interaction.editReply('❌ 有効なカテゴリを選択してください。');
  }

  if (panelChannel.type !== ChannelType.GuildText) {
    return interaction.editReply('❌ パネル送信先のテキストチャンネルを選択してください。');
  }

  try {
    const viewableRole = interaction.options.getRole('viewable-role');

    // ジェネレータ権限準備
    const generatorPermissions: any[] = [
      {
        id: interaction.guild!.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect],
      },
    ];

    // ViewableRole設定時の処理
    if (viewableRole) {
      // @everyoneを非表示
      generatorPermissions[0] = {
        id: interaction.guild!.id,
        deny: [PermissionFlagsBits.ViewChannel],
      };

      // ロール表示許可
      generatorPermissions.push({
        id: viewableRole.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect],
      });
    }

    // ジェネレータVC作成
    const generatorChannel = await interaction.guild!.channels.create({
      name: generatorName,
      type: ChannelType.GuildVoice,
      parent: category.id,
      permissionOverwrites: generatorPermissions,
    });

    // 操作パネル埋め込み作成
    const panelEmbed = new EmbedBuilder()
      .setTitle('🎙️ ボイスチャンネル操作パネル')
      .setDescription(
        '**TempVoiceへようこそ！**\\n\\n' +
        `<#${generatorChannel.id}> に参加すると、自動であなた専用の一時VCが作成されます。\\n\\n` +
        '以下のボタンでチャンネルを自由にカスタマイズできます：'
      )
      .setColor(0x5865F2)
      .addFields(
        { name: '🔧 基本操作', value: '`名前変更` `人数制限` `ロック` `解除` `非表示` `表示`', inline: false },
        { name: '⚙️ 詳細設定', value: '`音質` `地域` `ステータス` `低速モード` `NSFW`', inline: false },
        { name: '👥 ユーザー管理', value: '`ブロック` `許可` `譲渡` `全員キック`', inline: false },
        { name: '💾 その他', value: '`保存` `情報` `削除`', inline: false }
      )
      .setFooter({ text: 'これらのボタンはチャンネルのオーナーのみ使用できます' });

    // ボタン作成（1行5個）
    const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('vc_rename').setLabel('名前変更').setEmoji('🔧').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('vc_limit').setLabel('人数制限').setEmoji('👥').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('vc_lock').setLabel('ロック').setEmoji('🔒').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('vc_unlock').setLabel('解除').setEmoji('🔓').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('vc_hide').setLabel('非表示').setEmoji('👻').setStyle(ButtonStyle.Secondary)
    );

    const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('vc_show').setLabel('表示').setEmoji('👁').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('vc_bitrate').setLabel('音質').setEmoji('🎙').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('vc_region').setLabel('地域').setEmoji('🔊').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('vc_status').setLabel('ステータス').setEmoji('📝').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('vc_slowmode').setLabel('低速モード').setEmoji('🐌').setStyle(ButtonStyle.Secondary)
    );

    const row3 = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('vc_nsfw').setLabel('NSFW').setEmoji('🔞').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('vc_block').setLabel('ブロック').setEmoji('🚫').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('vc_allow').setLabel('許可').setEmoji('✅').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('vc_transfer').setLabel('譲渡').setEmoji('👑').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('vc_kickall').setLabel('全員キック').setEmoji('⏏').setStyle(ButtonStyle.Danger)
    );

    const row4 = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId('vc_save').setLabel('保存').setEmoji('💾').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('vc_info').setLabel('情報').setEmoji('📋').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('vc_delete').setLabel('削除').setEmoji('🗑').setStyle(ButtonStyle.Danger)
    );

    // パネルメッセージ送信
    const panelMessage = await (panelChannel as any).send({
      embeds: [panelEmbed],
      components: [row1, row2, row3, row4],
    });

    // DB保存
    await prisma.guild.upsert({
      where: { id: interaction.guildId! },
      create: {
        id: interaction.guildId!,
        generatorChannelId: generatorChannel.id,
        panelChannelId: panelChannel.id,
        panelMessageId: panelMessage.id,
        categoryId: category.id,
        viewableRoleId: viewableRole?.id,
      },
      update: {
        generatorChannelId: generatorChannel.id,
        panelChannelId: panelChannel.id,
        panelMessageId: panelMessage.id,
        categoryId: category.id,
        viewableRoleId: viewableRole?.id,
      },
    });

    await interaction.editReply(
      `✅ セットアップ完了！\\n\\n` +
      `ジェネレーターVC: <#${generatorChannel.id}>\\n` +
      `パネルチャンネル: <#${panelChannel.id}>\\n` +
      `カテゴリ: <#${category.id}>`
    );
  } catch (error) {
    console.error('Setup error:', error);
    await interaction.editReply('❌ セットアップに失敗しました。Botの権限を確認してください。');
  }
}
