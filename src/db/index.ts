import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isTransientConnectionError(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth++) {
    const record = current as { code?: string; message?: string; cause?: unknown };
    const code = record.code ?? '';
    const msg = String(record.message ?? '').toLowerCase();
    if (
      code === 'ECONNRESET' ||
      code === 'EPIPE' ||
      code === 'ETIMEDOUT' ||
      code === 'ECONNREFUSED' ||
      code === '57P01' || // admin_shutdown
      code === '57P02' || // crash_shutdown
      code === '57P03' || // cannot_connect_now
      code === '08001' ||
      code === '08003' ||
      code === '08006' ||
      msg.includes('connection terminated unexpectedly') ||
      msg.includes('connection terminated due to connection timeout') ||
      msg.includes('client has encountered a connection error') ||
      msg.includes('socket hang up')
    ) {
      return true;
    }
    current = record.cause;
  }
  return false;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: 10,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 20000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err) => {
      // Cloud SQL / proxies routinely close idle connections during scale-to-zero or failover.
      // pg.Pool automatically removes the dead idle client and reconnects on the next query.
      if (isTransientConnectionError(err)) {
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      console.warn('Idle SQL pool client dropped:', message);
    });
  }
  return global._postgresPool;
};

export async function closePool(): Promise<void> {
  if (global._postgresPool) {
    const existing = global._postgresPool;
    global._postgresPool = undefined;
    await existing.end().catch(() => {});
  }
}

const pool = createPool();
export const db = drizzle(pool, { schema });
