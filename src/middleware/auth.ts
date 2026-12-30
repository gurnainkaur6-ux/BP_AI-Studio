import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { isSessionRevokedInDb } from '../db/revoked-sessions.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySignedSessionToken } from '../lib/session-cookie.ts';

export const SESSION_COOKIE_NAME = 'bp_session';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  authMethod?: 'bearer' | 'cookie';
}

export function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Unauthorized: Empty token' });
      return;
    }
    try {
      req.user = await adminAuth.verifyIdToken(token);
      req.authMethod = 'bearer';
      next();
      return;
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      res.status(401).json({ error: 'Unauthorized: Invalid token' });
      return;
    }
  }

  const sessionCookie = readCookie(req.headers.cookie, SESSION_COOKIE_NAME);
  if (sessionCookie) {
    try {
      req.user = verifySignedSessionToken(sessionCookie, firebaseConfig.projectId);
      req.authMethod = 'cookie';
      next();
      return;
    } catch (error) {
      console.error('Error verifying session cookie:', error);
      res.status(401).json({ error: 'Unauthorized: Invalid session' });
      return;
    }
  }

  res.status(401).json({ error: 'Unauthorized: Missing token' });
};
