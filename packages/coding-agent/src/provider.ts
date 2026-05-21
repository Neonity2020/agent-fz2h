import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export type ProviderConfig = {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  maxRepairAttempts: number;
};

function loadEnvFile(path: string) {
  if (!existsSync(path)) return;

  const text = readFileSync(path, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const index = trimmed.indexOf('=');
    if (index === -1) continue;

    const key = trimmed.slice(0, index).trim();
    const rawValue = trimmed.slice(index + 1).trim();
    if (!key || process.env[key] !== undefined) continue;

    process.env[key] = rawValue.replace(/^['"]|['"]$/g, '');
  }
}

function loadEnvFromCwdAndParents() {
  let current = resolve(process.cwd());

  while (true) {
    loadEnvFile(join(current, '.env'));
    loadEnvFile(join(current, '.env.local'));

    const parent = dirname(current);
    if (parent === current) return;
    current = parent;
  }
}

function readIntEnv(name: string, fallback: number) {
  const value = process.env[name];
  if (!value) return fallback;

  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer`);
  }

  return parsed;
}

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function requiredAnyEnv(names: string[]) {
  for (const name of names) {
    const value = process.env[name];
    if (value) return value;
  }

  throw new Error(`Missing required environment variable: ${names.join(' or ')}`);
}

export function providerConfigFromEnv(): ProviderConfig {
  loadEnvFromCwdAndParents();

  const provider = process.env.MODEL_PROVIDER ?? 'openai-compatible';

  if (provider === 'gemini') {
    return {
      provider,
      baseUrl:
        process.env.MODEL_BASE_URL ??
        'https://generativelanguage.googleapis.com/v1beta/openai',
      apiKey: requiredAnyEnv(['GEMINI_API_KEY', 'MODEL_API_KEY']),
      model: process.env.MODEL_NAME ?? 'gemini-3-flash-preview',
      maxRepairAttempts: readIntEnv('MODEL_REPAIR_ATTEMPTS', 2),
    };
  }

  if (provider === 'openai-compatible') {
    return {
      provider,
      baseUrl: process.env.MODEL_BASE_URL ?? 'https://api.openai.com/v1',
      apiKey: requiredEnv('MODEL_API_KEY'),
      model: process.env.MODEL_NAME ?? 'gpt-4.1-mini',
      maxRepairAttempts: readIntEnv('MODEL_REPAIR_ATTEMPTS', 2),
    };
  }

  throw new Error(`Unsupported MODEL_PROVIDER: ${provider}`);
}
