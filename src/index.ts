import { Client, GatewayIntentBits, Partials } from 'discord.js';
import { SimpleShardingStrategy } from '@discordjs/ws';
import { PrismaClient } from '@prisma/client';
import { config } from './config.js';
import { handleReady } from './events/ready.js';
import { handleVoiceStateUpdate } from './events/voiceStateUpdate.js';
import { handleInteractionCreate } from './events/interactionCreate.js';

export const prisma = new PrismaClient();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel],
  ws: {
    buildStrategy: (manager) =>
      new (class MobileSimpleShardingStrategy extends SimpleShardingStrategy {
        constructor(manager: any) {
          manager.options.identifyProperties = {
            os: 'ios',
            device: 'Discord iOS',
            browser: 'Discord iOS'
          };
          super(manager);
        }
      })(manager)
  }
});

client.once('ready', () => handleReady(client));
client.on('voiceStateUpdate', (oldState, newState) => handleVoiceStateUpdate(oldState, newState));
client.on('interactionCreate', (interaction) => handleInteractionCreate(interaction));

// 終了時DB切断
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down...');
  await prisma.$disconnect();
  client.destroy();
  process.exit(0);
});

client.login(config.token);
