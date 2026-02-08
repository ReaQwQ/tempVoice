import { ActivityType, Client, REST, Routes, SlashCommandBuilder } from 'discord.js';
import { config } from '../config.js';

export async function handleReady(client: Client) {
  console.log(`✅ Logged in as ${client.user?.tag}`);

  // ボットのステータス設定
  client.user?.setPresence({
    activities: [{
      name: 'TempVoice - Powered By @r1_xly',
      type: ActivityType.Competing,
    }],
    status: 'dnd',
  });

  // スラッシュコマンド登録
  const commands = [
    new SlashCommandBuilder()
      .setName('setup')
      .setDescription('TempVoiceシステムをセットアップします')
      .addChannelOption(option =>
        option
          .setName('category')
          .setDescription('一時VCを作成するカテゴリ')
          .setRequired(true)
      )
      .addChannelOption(option =>
        option
          .setName('panel-channel')
          .setDescription('操作パネルを送信するテキストチャンネル')
          .setRequired(true)
      )
      .addStringOption(option =>
        option
          .setName('generator-name')
          .setDescription('ジェネレーターVCの名前（省略可）')
          .setRequired(false)
      )
      .addRoleOption(option =>
        option
          .setName('viewable-role')
          .setDescription('VCを表示するロール（設定すると他者からは非表示になります）')
          .setRequired(false)
      ),
  ].map(command => command.toJSON());

  const rest = new REST({ version: '10' }).setToken(config.token);

  try {
    console.log('🔄 スラッシュコマンドを登録中...');
    await rest.put(Routes.applicationCommands(config.applicationId), {
      body: commands,
    });
    console.log('✅ スラッシュコマンドをグローバルに登録しました');
  } catch (error) {
    console.error('❌ コマンド登録に失敗しました:', error);
  }
}
