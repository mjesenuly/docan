function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Missing required env ${name}`);
  return v;
}

export type ExternalMode = 'mock' | 'live';

export interface Config {
  env: string;
  port: number;
  publicWebUrl: string;
  databaseUrl: string;
  redisUrl: string;
  sessionSecret: string;
  externalMode: ExternalMode;
  telegramToken: string;
  telegramBotUsername: string;
  telegramWebhookSecret: string;
  stripeSecretKey: string;
  stripeWebhookSecret: string;
  geminiApiKey: string;
  geminiModel: string;
  /** Telegram chats allowed to send /dev requests (the team); everything else is ignored. */
  devChatIds: number[];
  githubRepo: string;
  githubToken: string;
  oncallJoinCode: string;
  loadtestToken: string;
}

const opt = (name: string, fallback = ''): string => process.env[name] ?? fallback;

export function loadConfig(): Config {
  const mode = opt('EXTERNAL_MODE', 'mock') as ExternalMode;
  const sessionSecret = req('SESSION_SECRET', process.env.NODE_ENV === 'test' ? 'test-secret-test-secret-test-secret!' : undefined);
  if (sessionSecret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return {
    env: opt('NODE_ENV', 'development'),
    port: Number(opt('PORT', '8080')),
    publicWebUrl: opt('PUBLIC_WEB_URL', 'http://localhost:5173'),
    databaseUrl: req('DATABASE_URL', 'postgres://docan:docan@localhost:5432/docan'),
    redisUrl: req('REDIS_URL', 'redis://localhost:6379'),
    sessionSecret,
    externalMode: mode === 'live' ? 'live' : 'mock',
    telegramToken: opt('TELEGRAM_BOT_TOKEN', ''),
    telegramBotUsername: opt('TELEGRAM_BOT_USERNAME', 'docan_kz_bot'),
    telegramWebhookSecret: opt('TELEGRAM_WEBHOOK_SECRET', ''),
    stripeSecretKey: opt('STRIPE_SECRET_KEY', ''),
    stripeWebhookSecret: opt('STRIPE_WEBHOOK_SECRET', ''),
    geminiApiKey: opt('GEMINI_API_KEY', ''),
    geminiModel: opt('GEMINI_MODEL', 'gemini-3.5-flash-lite'),
    devChatIds: opt('DEV_CHAT_IDS').split(',').map((x) => Number(x.trim())).filter((x) => Number.isInteger(x) && x !== 0),
    githubRepo: opt('GITHUB_REPO', 'mjesenuly/docan'),
    githubToken: opt('GITHUB_DISPATCH_TOKEN'),
    oncallJoinCode: opt('ONCALL_JOIN_CODE', ''),
    loadtestToken: opt('LOADTEST_TOKEN', ''),
  };
}
