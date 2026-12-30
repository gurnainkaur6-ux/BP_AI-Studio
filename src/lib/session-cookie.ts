import crypto from 'node:crypto';
import type { DecodedIdToken } from 'firebase-admin/auth';

interface SessionPayload {
  v: 1;
  jti: string;
  uid: string;
  email: string;
  name?: string;
  email_verified: boolean;
  iat: number;
  exp: number;
  auth_time: number;
}

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32);
const revokedJtis = new Map<string, number>();

function getSessionSigningKey(): Buffer {
  const configured =
    process.env['SESSION_SIGNING_SECRET'] || process.env['STORAGE_SIGNING_SECRET'];
  if (configured && configured.trim().length >= 16) {
    return crypto.createHash('sha256').update(configured.trim()).digest();
  }
  return EPHEMERAL_SESSION_SECRET;
}

function pruneExpiredRevocations(nowSeconds: number): void {
  if (revokedJtis.size < 100) return;
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= nowSeconds) {
      revokedJtis.delete(jti);
    }
  }
}

function signEncodedPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(encodedPayload)
    .digest('base64url');
}

export function createSignedSessionToken(
  decoded: DecodedIdToken,
  maxAgeMs: number,
  projectId: string,
): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const ttlSeconds = Math.max(60, Math.floor(maxAgeMs / 1000));
  const payload: SessionPayload = {
    v: 1,
    jti: crypto.randomUUID(),
    uid: decoded.uid,
    email: decoded.email ?? '',
    name: typeof decoded.name === 'string' ? decoded.name : undefined,
    email_verified: Boolean(decoded.email_verified),
    auth_time: typeof decoded.auth_time === 'number' ? decoded.auth_time : nowSeconds,
    iat: nowSeconds,
    exp: nowSeconds + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify({ ...payload, aud: projectId })).toString('base64url');
  const sig = signEncodedPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySignedSessionToken(token: string, expectedProjectId: string): DecodedIdToken {
  const parts = token.split('.');
  if (parts.length !== 2) {
    throw new Error('Malformed session cookie.');
  }
  const [encoded, signature] = parts;
  if (!encoded || !signature) {
    throw new Error('Malformed session cookie.');
  }

  const expectedSig = signEncodedPayload(encoded);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    throw new Error('Invalid session cookie signature.');
  }

  let parsed: SessionPayload & { aud?: string };
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload & {
      aud?: string;
    };
  } catch {
    throw new Error('Corrupt session cookie payload.');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (parsed.v !== 1 || !parsed.uid || !parsed.jti || parsed.aud !== expectedProjectId) {
    throw new Error('Invalid session cookie claims.');
  }
  if (typeof parsed.exp !== 'number' || parsed.exp <= nowSeconds) {
    throw new Error('Session cookie expired.');
  }
  if (revokedJtis.has(parsed.jti)) {
    throw new Error('Session cookie has been revoked.');
  }

  return {
    uid: parsed.uid,
    sub: parsed.uid,
    aud: expectedProjectId,
    iss: `https://session.firebase.google.com/${expectedProjectId}`,
    email: parsed.email,
    name: parsed.name,
    email_verified: parsed.email_verified,
    auth_time: parsed.auth_time,
    iat: parsed.iat,
    exp: parsed.exp,
    firebase: { identities: {}, sign_in_provider: 'session' },
  };
}

export function revokeSignedSessionToken(token: string, expectedProjectId: string): { jti: string; exp: number } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0]) return null;
    verifySignedSessionToken(token, expectedProjectId);
    const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as Partial<SessionPayload>;
    if (typeof parsed.jti === 'string' && typeof parsed.exp === 'number') {
      const nowSeconds = Math.floor(Date.now() / 1000);
      pruneExpiredRevocations(nowSeconds);
      revokedJtis.set(parsed.jti, parsed.exp);
      return { jti: parsed.jti, exp: parsed.exp };
    }
  } catch {
    // Already invalid or expired; nothing to revoke.
  }
  return null;
}

export function isJtiRevokedInMemory(jti: string): boolean {
  return revokedJtis.has(jti);
}

export function markJtiRevokedInMemory(jti: string, expSeconds: number): void {
  const nowSeconds = Math.floor(Date.now() / 1000);
  pruneExpiredRevocations(nowSeconds);
  revokedJtis.set(jti, expSeconds);
}

