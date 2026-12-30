import type { Request, Response, NextFunction } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getRequestHost(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-host'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.headers.host;
  if (!raw) return null;
  return raw.split(',')[0]?.trim().toLowerCase() ?? null;
}

function extractOriginHost(originOrReferer: string): string | null {
  try {
    return new URL(originOrReferer).host.toLowerCase();
  } catch {
    return null;
  }
}

export function isSameOriginRequest(req: Request, allowedOrigins: readonly string[] = []): boolean {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const referer = typeof req.headers.referer === 'string' ? req.headers.referer : '';
  const source = origin || referer;
  if (!source) {
    return false;
  }

  if (origin && allowedOrigins.includes(origin)) {
    return true;
  }

  const requestHost = getRequestHost(req);
  const sourceHost = extractOriginHost(source);
  return Boolean(requestHost && sourceHost && requestHost === sourceHost);
}

/**
 * Protects cookie-authenticated state-changing requests against CSRF by requiring
 * a matching Origin/Referer (or allowlisted origin) AND a custom header or non-cookie Bearer auth.
 */
export function csrfProtection(allowedOrigins: readonly string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      next();
      return;
    }

    // Requests explicitly authenticated via Authorization: Bearer are not ambient cookie auth.
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      next();
      return;
    }

    const cookieHeader = req.headers.cookie ?? '';
    const hasSessionCookie = cookieHeader.includes('bp_session=');
    if (!hasSessionCookie) {
      next();
      return;
    }

    const requestedWith = req.headers['x-requested-with'];
    if (!isSameOriginRequest(req, allowedOrigins) && requestedWith !== 'XMLHttpRequest') {
      res.status(403).json({ error: 'CSRF check failed: untrusted request origin.' });
      return;
    }

    if (req.headers.origin && !isSameOriginRequest(req, allowedOrigins)) {
      res.status(403).json({ error: 'CSRF check failed: origin mismatch.' });
      return;
    }

    next();
  };
}
