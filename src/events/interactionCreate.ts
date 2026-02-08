import { Interaction } from 'discord.js';
import { handleSetupCommand } from '../commands/setup.js';
import { handlePanelButton, handlePanelModal, handlePanelSelectMenu } from '../interactions/panel.js';

export async function handleInteractionCreate(interaction: Interaction) {
  try {
    // スラッシュコマンド
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'setup') {
        await handleSetupCommand(interaction);
      }
    }

    // ボタン操作
    if (interaction.isButton()) {
      await handlePanelButton(interaction);
    }

    // モーダル送信
    if (interaction.isModalSubmit()) {
      await handlePanelModal(interaction);
    }

    // セレクトメニュー
    if (interaction.isAnySelectMenu()) {
      await handlePanelSelectMenu(interaction);
    }
  } catch (error) {
    console.error('Error handling interaction:', error);

    if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: '❌ 処理中にエラーが発生しました。',
        ephemeral: true,
      }).catch(() => { });
    }
  }
}
