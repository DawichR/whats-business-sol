import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

// One .env for the whole repo: the bot and the back-office read the same file.
const rootEnv = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const config: NextConfig = {
  // Workspace packages ship TypeScript sources.
  transpilePackages: ['@wbs/core', '@wbs/db'],
  poweredByHeader: false,
};

export default config;
