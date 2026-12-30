import { z } from 'zod';

export type AppEnvironment = 'development' | 'staging' | 'production';
export type StorageDriver = 'local' | 's3';

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === 'string' && value.trim().length === 0) {
    return undefined;
  }
  return value;
}

const optionalNonEmpty = z.preprocess(emptyToUndefined, z.string().optional());

const EnvSchema = z.object({
  APP_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'staging', 'production']).default('development'),
  ),
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(['development', 'test', 'production']).default('development'),
  ),
  PORT: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(65535).default(3000)),
  APP_URL: z.preprocess(emptyToUndefined, z.string().default('http://localhost:3000')),
  ALLOWED_ORIGINS: z.preprocess(emptyToUndefined, z.string().default('http://localhost:3000')),
  SECRET_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(['env', 'gcp-secret-manager']).default('env'),
  ),
  GCP_PROJECT_ID: optionalNonEmpty,

  // Structured Cloud SQL / PostgreSQL credentials (never DATABASE_URL)
  SQL_HOST: optionalNonEmpty,
  SQL_USER: optionalNonEmpty,
  SQL_PASSWORD: optionalNonEmpty,
  SQL_DB_NAME: optionalNonEmpty,

  // Optional S3-compatible storage (Cloudflare R2 / AWS S3 / MinIO).
  // When omitted, the app automatically uses free built-in private signed storage.
  STORAGE_DRIVER: z.preprocess(emptyToUndefined, z.enum(['local', 's3']).optional()),
  S3_ENDPOINT: optionalNonEmpty,
  S3_REGION: z.preprocess(emptyToUndefined, z.string().default('auto')),
  S3_BUCKET: optionalNonEmpty,
  S3_ACCESS_KEY_ID: optionalNonEmpty,
  S3_SECRET_ACCESS_KEY: optionalNonEmpty,
  S3_SIGNED_URL_TTL_SECONDS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(60).max(3600).default(900),
  ),
});

export interface AppConfig {
  appEnv: AppEnvironment;
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  appUrl: string;
  requireHttps: boolean;
  allowedOrigins: string[];
  secretProvider: 'env' | 'gcp-secret-manager';
  gcpProjectId?: string;
  database: {
    configured: boolean;
    host?: string;
    user?: string;
    password?: string;
    dbName?: string;
  };
  storage: {
    driver: StorageDriver;
    configured: boolean;
    endpoint?: string;
    region: string;
    bucket?: string;
    accessKeyId?: string;
    secretAccessKey?: string;
    signedUrlTtlSeconds: number;
  };
  quotas: {
    defaultMonthlyRenderSeconds: number;
    defaultMonthlyAiUsdCap: number;
    maxUploadBytes: number;
  };
}

const ENVIRONMENT_QUOTAS: Record<AppEnvironment, AppConfig['quotas']> = {
  development: {
    defaultMonthlyRenderSeconds: 1800,
    defaultMonthlyAiUsdCap: 10,
    maxUploadBytes: 50 * 1024 * 1024,
  },
  staging: {
    defaultMonthlyRenderSeconds: 3600,
    defaultMonthlyAiUsdCap: 20,
    maxUploadBytes: 100 * 1024 * 1024,
  },
  production: {
    defaultMonthlyRenderSeconds: 1800,
    defaultMonthlyAiUsdCap: 25,
    maxUploadBytes: 250 * 1024 * 1024,
  },
};

export function loadAppConfig(rawEnv: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = EnvSchema.parse(rawEnv);
  const appEnv = parsed.APP_ENV;
  const requireHttps = appEnv === 'staging' || appEnv === 'production';

  if (requireHttps && parsed.APP_URL && !parsed.APP_URL.startsWith('https://')) {
    throw new Error(`APP_URL must use https:// when APP_ENV=${appEnv}`);
  }

  const allowedOrigins = parsed.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');

  if (
    parsed.APP_URL &&
    !parsed.APP_URL.includes('MY_APP_URL') &&
    !allowedOrigins.includes(parsed.APP_URL)
  ) {
    allowedOrigins.push(parsed.APP_URL);
  }

  const dbConfigured = Boolean(
    parsed.SQL_HOST && parsed.SQL_USER && parsed.SQL_PASSWORD && parsed.SQL_DB_NAME,
  );
  const s3Configured = Boolean(
    parsed.S3_BUCKET && parsed.S3_ACCESS_KEY_ID && parsed.S3_SECRET_ACCESS_KEY,
  );

  // Automatically fall back to free built-in private signed storage when no S3/R2 keys are set.
  const driver: StorageDriver =
    parsed.STORAGE_DRIVER === 's3' || (parsed.STORAGE_DRIVER === undefined && s3Configured)
      ? 's3'
      : 'local';

  return {
    appEnv,
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    appUrl: parsed.APP_URL,
    requireHttps,
    allowedOrigins,
    secretProvider: parsed.SECRET_PROVIDER,
    gcpProjectId: parsed.GCP_PROJECT_ID || undefined,
    database: {
      configured: dbConfigured,
      host: parsed.SQL_HOST || undefined,
      user: parsed.SQL_USER || undefined,
      password: parsed.SQL_PASSWORD || undefined,
      dbName: parsed.SQL_DB_NAME || undefined,
    },
    storage: {
      driver,
      configured: driver === 'local' ? true : s3Configured,
      endpoint: parsed.S3_ENDPOINT || undefined,
      region: parsed.S3_REGION,
      bucket: parsed.S3_BUCKET || undefined,
      accessKeyId: parsed.S3_ACCESS_KEY_ID || undefined,
      secretAccessKey: parsed.S3_SECRET_ACCESS_KEY || undefined,
      signedUrlTtlSeconds: parsed.S3_SIGNED_URL_TTL_SECONDS,
    },
    quotas: ENVIRONMENT_QUOTAS[appEnv],
  };
}
