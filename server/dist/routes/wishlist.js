import { Router } from 'express';
import { getDb } from '../db/database.js';
import { AppError } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { mapProductSummary } from './products.js';
export const wishlistRouter = Router();
wishlistRouter.use(requireAuth);
wishlistRouter.get('/', (req, res) => {
    const db = getDb();
    const rows = db
        .prepare(`SELECT p.*, c.slug as category_slug, c.name as category_name
       FROM wishlists w
       JOIN products p ON p.id = w.product_id
       JOIN categories c ON c.id = p.category_id
       WHERE w.user_id = ?
       ORDER BY w.created_at DESC`)
        .all(req.user.id);
    res.json({ products: rows.map((r) => mapProductSummary(r, db)) });
});
wishlistRouter.post('/:productId', (req, res, next) => {
    try {
        const productId = Number(req.params.productId);
        const db = getDb();
        const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
        if (!product) {
            throw new AppError(404, 'Produit introuvable');
        }
        db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)').run(req.user.id, productId);
        res.status(201).json({ ok: true, productId });
    }
    catch (err) {
        next(err);
    }
});
wishlistRouter.delete('/:productId', (req, res) => {
    const productId = Number(req.params.productId);
    getDb()
        .prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?')
        .run(req.user.id, productId);
    res.json({ ok: true, productId });
});
//# sourceMappingURL=wishlist.js.map