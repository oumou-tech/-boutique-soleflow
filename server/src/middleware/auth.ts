import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getDb } from '../db/database.js';
import { AppError } from '../lib/errors.js';

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: 'client' | 'admin';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name, role: user.role },
    config.jwtAccessSecret,
    { expiresIn: config.jwtAccessExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

export function signRefreshToken(user: AuthUser): string {
  const jti = crypto.randomBytes(16).toString('hex');
  return jwt.sign(
    { sub: user.id, jti, type: 'refresh' },
    config.jwtRefreshSecret,
    { expiresIn: config.jwtRefreshExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function issueAuthTokens(user: AuthUser): { accessToken: string; refreshToken: string } {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  getDb()
    .prepare('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)')
    .run(user.id, hashToken(refreshToken), expiresAt);

  return { accessToken, refreshToken };
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    next(new AppError(401, 'Authentification requise', 'AUTH_REQUIRED'));
    return;
  }

  try {
    const payload = jwt.verify(token, config.jwtAccessSecret) as unknown as {
      sub: number;
      email: string;
      name: string;
      role: 'client' | 'admin';
    };
    req.user = {
      id: Number(payload.sub),
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
    next();
  } catch {
    next(new AppError(401, 'Session expirée ou jeton invalide', 'INVALID_TOKEN'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    next();
    return;
  }

  try {
    const payload = jwt.verify(token, config.jwtAccessSecret) as unknown as {
      sub: number;
      email: string;
      name: string;
      role: 'client' | 'admin';
    };
    req.user = {
      id: Number(payload.sub),
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  } catch {
    // ignore invalid optional token
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  requireAuth(req, _res, (err) => {
    if (err) {
      next(err);
      return;
    }
    if (!req.user || req.user.role !== 'admin') {
      next(new AppError(403, 'Accès réservé aux administrateurs', 'FORBIDDEN'));
      return;
    }
    next();
  });
}
