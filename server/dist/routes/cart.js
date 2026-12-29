import { Router } from 'express';
import { getDb } from '../db/database.js';
import { AppError } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { cartItemSchema, updateCartItemSchema } from '../schemas/validation.js';
import { config } from '../config.js';
export const cartRouter = Router();
cartRouter.use(requireAuth);
export function buildUserCart(userId) {
    const db = getDb();
    const rows = db
        .prepare(`SELECT ci.id, ci.variant_id, ci.quantity,
              pv.size, pv.color, pv.color_hex, pv.sku, pv.stock_quantity, pv.price_override,
              p.id as product_id, p.slug, p.name, p.brand, p.base_price, p.original_price,
              (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) as image_url
       FROM cart_items ci
       JOIN product_variants pv ON pv.id = ci.variant_id
       JOIN products p ON p.id = pv.product_id
       WHERE ci.user_id = ?
       ORDER BY ci.created_at DESC, ci.id DESC`)
        .all(userId);
    const items = rows.map((r) => {
        const unitPrice = r.price_override !== null && r.price_override !== undefined
            ? Number(r.price_override)
            : Number(r.base_price);
        const quantity = Number(r.quantity);
        return {
            id: Number(r.id),
            variantId: Number(r.variant_id),
            productId: Number(r.product_id),
            slug: String(r.slug),
            name: String(r.name),
            brand: String(r.brand),
            size: Number(r.size),
            color: String(r.color),
            colorHex: String(r.color_hex),
            sku: String(r.sku),
            stockQuantity: Number(r.stock_quantity),
            unitPrice,
            originalPrice: r.original_price !== null && r.original_price !== undefined ? Number(r.original_price) : null,
            quantity,
            lineTotal: unitPrice * quantity,
            imageUrl: r.image_url ? String(r.image_url) : '/images/shoe-runner-orange.jpg',
        };
    });
    const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const freeShippingRemaining = Math.max(0, config.freeShippingThreshold - subtotal);
    return {
        items,
        subtotal,
        itemCount,
        freeShippingThreshold: config.freeShippingThreshold,
        freeShippingRemaining,
    };
}
cartRouter.get('/', (req, res) => {
    res.json(buildUserCart(req.user.id));
});
cartRouter.post('/items', (req, res, next) => {
    try {
        const input = cartItemSchema.parse(req.body);
        const db = getDb();
        const variant = db
            .prepare(`SELECT pv.id, pv.stock_quantity, p.is_active
         FROM product_variants pv
         JOIN products p ON p.id = pv.product_id
         WHERE pv.id = ?`)
            .get(input.variantId);
        if (!variant || !variant.is_active) {
            throw new AppError(404, 'Variante produit introuvable');
        }
        const existing = db
            .prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND variant_id = ?')
            .get(req.user.id, input.variantId);
        const newQuantity = (existing ? existing.quantity : 0) + input.quantity;
        if (newQuantity > variant.stock_quantity) {
            throw new AppError(409, `Stock insuffisant : seulement ${variant.stock_quantity} paire(s) disponible(s)`, 'OUT_OF_STOCK');
        }
        if (existing) {
            db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(newQuantity, existing.id);
        }
        else {
            db.prepare('INSERT INTO cart_items (user_id, variant_id, quantity) VALUES (?, ?, ?)').run(req.user.id, input.variantId, newQuantity);
        }
        res.status(201).json(buildUserCart(req.user.id));
    }
    catch (err) {
        next(err);
    }
});
cartRouter.patch('/items/:itemId', (req, res, next) => {
    try {
        const itemId = Number(req.params.itemId);
        const input = updateCartItemSchema.parse(req.body);
        const db = getDb();
        const item = db
            .prepare(`SELECT ci.id, pv.stock_quantity
         FROM cart_items ci
         JOIN product_variants pv ON pv.id = ci.variant_id
         WHERE ci.id = ? AND ci.user_id = ?`)
            .get(itemId, req.user.id);
        if (!item) {
            throw new AppError(404, 'Article introuvable dans le panier');
        }
        if (input.quantity > item.stock_quantity) {
            throw new AppError(409, `Stock insuffisant : seulement ${item.stock_quantity} paire(s) disponible(s)`, 'OUT_OF_STOCK');
        }
        db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(input.quantity, item.id);
        res.json(buildUserCart(req.user.id));
    }
    catch (err) {
        next(err);
    }
});
cartRouter.delete('/items/:itemId', (req, res, next) => {
    try {
        const itemId = Number(req.params.itemId);
        const result = getDb()
            .prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?')
            .run(itemId, req.user.id);
        if (result.changes === 0) {
            throw new AppError(404, 'Article introuvable dans le panier');
        }
        res.json(buildUserCart(req.user.id));
    }
    catch (err) {
        next(err);
    }
});
cartRouter.delete('/', (req, res) => {
    getDb().prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    res.json(buildUserCart(req.user.id));
});
//# sourceMappingURL=cart.js.map