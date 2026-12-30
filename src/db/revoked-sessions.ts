import { lt, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { revokedSessions } from './schema.ts';
import { isJtiRevokedInMemory, markJtiRevokedInMemory } from '../lib/session-cookie.ts';

let tableReadyPromise: Promise<void> | null = null;
let lastPruneAt = 0;
const PRUNE_INTERVAL_MS = 10 * 60_000;

export function ensureRevokedSessionsTable(): Promise<void> {
  if (!tableReadyPromise) {
    tableReadyPromise = db
      .execute(
        sql`CREATE TABLE IF NOT EXISTS revoked_sessions (
          jti text PRIMARY KEY,
          expires_at timestamptz NOT NULL,
          revoked_at timestamptz NOT NULL DEFAULT now()
        )`,
      )
      .then(() =>
        db.execute(
          sql`CREATE INDEX IF NOT EXISTS idx_revoked_sessions_expires ON revoked_sessions (expires_at)`,
        ),
      )
      .then(() => undefined)
      .catch((err) => {
        tableReadyPromise = null;
        throw err;
      });
  }
  return tableReadyPromise;
}

export async function persistRevokedSession(jti: string, expSeconds: number): Promise<void> {
  markJtiRevokedInMemory(jti, expSeconds);
  try {
    await ensureRevokedSessionsTable();
    await db
      .insert(revokedSessions)
      .values({ jti, expiresAt: new Date(expSeconds * 1000) })
      .onConflictDoNothing();

    if (Date.now() - lastPruneAt > PRUNE_INTERVAL_MS) {
      lastPruneAt = Date.now();
      await db.delete(revokedSessions).where(lt(revokedSessions.expiresAt, new Date()));
    }
  } catch (err) {
    console.warn('Could not persist revoked session to database; kept in memory:', err);
  }
}

export async function isSessionRevokedInDb(jti: string): Promise<boolean> {
  if (isJtiRevokedInMemory(jti)) {
    return true;
  }
  try {
    await ensureRevokedSessionsTable();
    const rows = await db
      .select({ jti: revokedSessions.jti, expiresAt: revokedSessions.expiresAt })
      .from(revokedSessions)
      .where(sql`${revokedSessions.jti} = ${jti}`)
      .limit(1);
    const match = rows[0];
    if (match) {
      markJtiRevokedInMemory(match.jti, Math.floor(match.expiresAt.getTime() / 1000));
      return true;
    }
  } catch {
    // Graceful fallback to in-memory check when DB is unavailable.
  }
  return false;
}
