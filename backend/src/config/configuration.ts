export interface NombaConfig {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  accountId: string;
  signatureKey: string;
  nombankMfbBankCode: string;
}

export interface SmsConfig {
  username: string;
  apiKey: string;
  senderId: string;
  mock: boolean;
}

export interface AuthConfig {
  jwtSecret: string;
  jwtExpires: string;
}

export interface AppConfig {
  port: number;
  nodeEnv: string;
  enableDevRoutes: boolean;
  // url takes precedence (managed Redis on Render/Railway); host/port for local.
  redis: { url?: string; host: string; port: number };
  nomba: NombaConfig;
  sms: SmsConfig;
  auth: AuthConfig;
}

export default (): AppConfig => ({
  port: parseInt(process.env.PORT ?? '3001', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  enableDevRoutes: process.env.ENABLE_DEV_ROUTES === 'true',
  redis: {
    url: process.env.REDIS_URL,
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
  nomba: {
    baseUrl: process.env.NOMBA_BASE_URL ?? 'https://sandbox.nomba.com',
    clientId: process.env.NOMBA_CLIENT_ID ?? '',
    clientSecret: process.env.NOMBA_CLIENT_SECRET ?? '',
    accountId: process.env.NOMBA_ACCOUNT_ID ?? '',
    signatureKey: process.env.NOMBA_SIGNATURE_KEY ?? '',
    nombankMfbBankCode: process.env.NOMBANK_MFB_BANK_CODE ?? '',
  },
  sms: {
    username: process.env.AT_USERNAME ?? 'sandbox',
    apiKey: process.env.AT_API_KEY ?? '',
    senderId: process.env.AT_SENDER_ID ?? '',
    mock: process.env.SMS_MOCK !== 'false',
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? 'dev-insecure-secret-change-me',
    jwtExpires: process.env.JWT_EXPIRES ?? '7d',
  },
});
