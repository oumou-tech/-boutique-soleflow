import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getDb } from '../db/database.js';
import { AppError } from '../lib/errors.js';
export function signAccessToken(user) {
    return jwt.sign({ sub: user.id, email: user.email, name: user.name, role: user.role }, config.jwtAccessSecret, { expiresIn: config.jwtAccessExpiresIn });
}
export function signRefreshToken(user) {
    const jti = crypto.randomBytes(16).toString('hex');
    return jwt.sign({ sub: user.id, jti, type: 'refresh' }, config.jwtRefreshSecret, { expiresIn: config.jwtRefreshExpiresIn });
}
export function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}
export function issueAuthTokens(user) {
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    getDb()
        .prepare('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)')
        .run(user.id, hashToken(refreshToken), expiresAt);
    return { accessToken, refreshToken };
}
function extractBearer(req) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer '))
        return null;
    return header.slice(7).trim();
}
export function requireAuth(req, _res, next) {
    const token = extractBearer(req);
    if (!token) {
        next(new AppError(401, 'Authentification requise', 'AUTH_REQUIRED'));
        return;
    }
    try {
        const payload = jwt.verify(token, config.jwtAccessSecret);
        req.user = {
            id: Number(payload.sub),
            email: payload.email,
            name: payload.name,
            role: payload.role,
        };
        next();
    }
    catch {
        next(new AppError(401, 'Session expirée ou jeton invalide', 'INVALID_TOKEN'));
    }
}
export function optionalAuth(req, _res, next) {
    const token = extractBearer(req);
    if (!token) {
        next();
        return;
    }
    try {
        const payload = jwt.verify(token, config.jwtAccessSecret);
        req.user = {
            id: Number(payload.sub),
            email: payload.email,
            name: payload.name,
            role: payload.role,
        };
    }
    catch {
        // ignore invalid optional token
    }
    next();
}
export function requireAdmin(req, _res, next) {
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
//# sourceMappingURL=auth.js.map