import type { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import type { AppConfig } from '../config/env.ts';

export function buildSecurityHeaders(config: AppConfig) {
  return helmet({
    // Disable X-Frame-Options because AI Studio preview renders inside an iframe.
    frameguard: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: config.appEnv === 'development' ? false : undefined,
    hsts: config.requireHttps
      ? {
          maxAge: 31536000,
          includeSubDomains: true,
          preload: true,
        }
      : false,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  });
}

export function enforceHttps(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!config.requireHttps) {
      next();
      return;
    }
    const forwardedProto = req.headers['x-forwarded-proto'];
    const proto = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
    if (proto && proto !== 'https') {
      const host = req.headers.host;
      if (!host || !/^[a-zA-Z0-9.:-]+$/.test(host)) {
        res.status(400).json({ error: 'Invalid host header' });
        return;
      }
      res.redirect(308, `https://${host}${req.originalUrl}`);
      return;
    }
    next();
  };
}

export function applyCors(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;
    if (origin && config.allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,X-Requested-With');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}
