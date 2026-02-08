import dotenv from 'dotenv';

dotenv.config();

export const config = {
  token: process.env.DISCORD_TOKEN!,
  applicationId: process.env.APPLICATION_ID!,
  databaseUrl: process.env.DATABASE_URL!,
};

// 必須環境変数チェック
if (!config.token) {
  throw new Error('DISCORD_TOKEN is required in .env file');
}

if (!config.applicationId) {
  throw new Error('APPLICATION_ID is required in .env file');
}

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is required in .env file');
}
