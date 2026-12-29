import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getDb } from '../db/database.js';
import { AppError } from '../lib/errors.js';
import { hashToken, issueAuthTokens, requireAuth, } from '../middleware/auth.js';
import { addressSchema, loginSchema, refreshSchema, registerSchema, updateProfileSchema, } from '../schemas/validation.js';
export const authRouter = Router();
function formatUserRow(row) {
    return {
        id: Number(row.id),
        name: String(row.name),
        email: String(row.email),
        phone: row.phone ? String(row.phone) : null,
        role: String(row.role),
        defaultSize: row.default_size !== null && row.default_size !== undefined ? Number(row.default_size) : null,
        createdAt: String(row.created_at),
    };
}
authRouter.post('/register', async (req, res, next) => {
    try {
        const input = registerSchema.parse(req.body);
        const db = getDb();
        const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(input.email);
        if (existing) {
            throw new AppError(409, 'Un compte existe déjà avec cette adresse email', 'EMAIL_EXISTS');
        }
        const passwordHash = await bcrypt.hash(input.password, 10);
        const result = db
            .prepare(`INSERT INTO users (name, email, phone, password_hash, role, default_size)
         VALUES (?, ?, ?, ?, 'client', ?)`)
            .run(input.name, input.email, input.phone || null, passwordHash, input.defaultSize ?? null);
        const userRow = db
            .prepare('SELECT id, name, email, phone, role, default_size, created_at FROM users WHERE id = ?')
            .get(Number(result.lastInsertRowid));
        const user = formatUserRow(userRow);
        const tokens = issueAuthTokens(user);
        res.status(201).json({ user, ...tokens });
    }
    catch (err) {
        next(err);
    }
});
authRouter.post('/login', async (req, res, next) => {
    try {
        const input = loginSchema.parse(req.body);
        const db = getDb();
        const row = db
            .prepare('SELECT id, name, email, phone, password_hash, role, default_size, created_at FROM users WHERE email = ?')
            .get(input.email);
        if (!row) {
            throw new AppError(401, 'Email ou mot de passe incorrect', 'INVALID_CREDENTIALS');
        }
        const valid = await bcrypt.compare(input.password, String(row.password_hash));
        if (!valid) {
            throw new AppError(401, 'Email ou mot de passe incorrect', 'INVALID_CREDENTIALS');
        }
        const user = formatUserRow(row);
        const tokens = issueAuthTokens(user);
        res.json({ user, ...tokens });
    }
    catch (err) {
        next(err);
    }
});
authRouter.post('/refresh', (req, res, next) => {
    try {
        const { refreshToken } = refreshSchema.parse(req.body);
        const db = getDb();
        let payload;
        try {
            payload = jwt.verify(refreshToken, config.jwtRefreshSecret);
        }
        catch {
            throw new AppError(401, 'Refresh token invalide ou expiré', 'INVALID_REFRESH');
        }
        const tokenHash = hashToken(refreshToken);
        const stored = db
            .prepare('SELECT id, user_id, expires_at FROM refresh_tokens WHERE token_hash = ?')
            .get(tokenHash);
        if (!stored || new Date(String(stored.expires_at)).getTime() < Date.now()) {
            throw new AppError(401, 'Session expirée, veuillez vous reconnecter', 'REFRESH_EXPIRED');
        }
        db.prepare('DELETE FROM refresh_tokens WHERE id = ?').run(Number(stored.id));
        const userRow = db
            .prepare('SELECT id, name, email, phone, role, default_size, created_at FROM users WHERE id = ?')
            .get(Number(payload.sub));
        if (!userRow) {
            throw new AppError(401, 'Utilisateur introuvable', 'USER_NOT_FOUND');
        }
        const user = formatUserRow(userRow);
        const tokens = issueAuthTokens(user);
        res.json({ user, ...tokens });
    }
    catch (err) {
        next(err);
    }
});
authRouter.post('/logout', (req, res) => {
    const token = req.body?.refreshToken;
    if (typeof token === 'string' && token.length > 0) {
        getDb().prepare('DELETE FROM refresh_tokens WHERE token_hash = ?').run(hashToken(token));
    }
    res.json({ ok: true });
});
authRouter.get('/me', requireAuth, (req, res, next) => {
    try {
        const userRow = getDb()
            .prepare('SELECT id, name, email, phone, role, default_size, created_at FROM users WHERE id = ?')
            .get(req.user.id);
        if (!userRow) {
            throw new AppError(404, 'Utilisateur introuvable');
        }
        res.json({ user: formatUserRow(userRow) });
    }
    catch (err) {
        next(err);
    }
});
authRouter.patch('/me', requireAuth, (req, res, next) => {
    try {
        const input = updateProfileSchema.parse(req.body);
        const db = getDb();
        const current = db
            .prepare('SELECT name, phone, default_size FROM users WHERE id = ?')
            .get(req.user.id);
        const nextName = input.name ?? String(current.name);
        const nextPhone = input.phone !== undefined
            ? input.phone
            : current.phone !== null && current.phone !== undefined
                ? String(current.phone)
                : null;
        const nextSize = input.defaultSize !== undefined
            ? input.defaultSize
            : current.default_size !== null && current.default_size !== undefined
                ? Number(current.default_size)
                : null;
        db.prepare('UPDATE users SET name = ?, phone = ?, default_size = ? WHERE id = ?').run(nextName, nextPhone ?? null, nextSize ?? null, req.user.id);
        const updated = db
            .prepare('SELECT id, name, email, phone, role, default_size, created_at FROM users WHERE id = ?')
            .get(req.user.id);
        res.json({ user: formatUserRow(updated) });
    }
    catch (err) {
        next(err);
    }
});
// Addresses CRUD mounted separately or under /api/v1/addresses
export const addressesRouter = Router();
addressesRouter.use(requireAuth);
addressesRouter.get('/', (req, res) => {
    const rows = getDb()
        .prepare(`SELECT id, label, recipient_name, phone, city, district, details, is_default, created_at
       FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC`)
        .all(req.user.id);
    res.json({
        addresses: rows.map((r) => ({
            id: Number(r.id),
            label: String(r.label),
            recipientName: String(r.recipient_name),
            phone: String(r.phone),
            city: String(r.city),
            district: String(r.district),
            details: String(r.details),
            isDefault: Boolean(r.is_default),
            createdAt: String(r.created_at),
        })),
    });
});
addressesRouter.post('/', (req, res, next) => {
    try {
        const input = addressSchema.parse(req.body);
        const db = getDb();
        const countRow = db
            .prepare('SELECT COUNT(*) as cnt FROM addresses WHERE user_id = ?')
            .get(req.user.id);
        const shouldDefault = input.isDefault || countRow.cnt === 0;
        if (shouldDefault) {
            db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
        }
        const result = db
            .prepare(`INSERT INTO addresses (user_id, label, recipient_name, phone, city, district, details, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(req.user.id, input.label, input.recipientName, input.phone, input.city, input.district, input.details, shouldDefault ? 1 : 0);
        const row = db
            .prepare('SELECT * FROM addresses WHERE id = ?')
            .get(Number(result.lastInsertRowid));
        res.status(201).json({
            address: {
                id: Number(row.id),
                label: String(row.label),
                recipientName: String(row.recipient_name),
                phone: String(row.phone),
                city: String(row.city),
                district: String(row.district),
                details: String(row.details),
                isDefault: Boolean(row.is_default),
                createdAt: String(row.created_at),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
addressesRouter.patch('/:id', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const input = addressSchema.partial().parse(req.body);
        const db = getDb();
        const existing = db
            .prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?')
            .get(id, req.user.id);
        if (!existing) {
            throw new AppError(404, 'Adresse introuvable');
        }
        if (input.isDefault) {
            db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
        }
        db.prepare(`UPDATE addresses
       SET label = ?, recipient_name = ?, phone = ?, city = ?, district = ?, details = ?, is_default = ?
       WHERE id = ? AND user_id = ?`).run(input.label ?? String(existing.label), input.recipientName ?? String(existing.recipient_name), input.phone ?? String(existing.phone), input.city ?? String(existing.city), input.district ?? String(existing.district), input.details ?? String(existing.details), input.isDefault !== undefined ? (input.isDefault ? 1 : 0) : Number(existing.is_default), id, req.user.id);
        const row = db.prepare('SELECT * FROM addresses WHERE id = ?').get(id);
        res.json({
            address: {
                id: Number(row.id),
                label: String(row.label),
                recipientName: String(row.recipient_name),
                phone: String(row.phone),
                city: String(row.city),
                district: String(row.district),
                details: String(row.details),
                isDefault: Boolean(row.is_default),
                createdAt: String(row.created_at),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
addressesRouter.delete('/:id', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const db = getDb();
        const resDel = db
            .prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?')
            .run(id, req.user.id);
        if (resDel.changes === 0) {
            throw new AppError(404, 'Adresse introuvable');
        }
        res.json({ ok: true });
    }
    catch (err) {
        next(err);
    }
});
//# sourceMappingURL=auth.js.map