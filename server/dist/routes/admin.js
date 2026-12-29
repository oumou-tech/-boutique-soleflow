import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { getDb } from '../db/database.js';
import { cache } from '../lib/cache.js';
import { AppError } from '../lib/errors.js';
import { requireAdmin } from '../middleware/auth.js';
import { adminCreateProductSchema, adminCreateVariantSchema, adminPromoSchema, adminUpdateOrderStatusSchema, adminUpdateProductSchema, adminUpdateStockSchema, adminUploadImageSchema, } from '../schemas/validation.js';
import { formatOrder } from './orders.js';
import { mapProductSummary } from './products.js';
import { createNotification } from './notifications.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const uploadsDir = path.resolve(__dirname, '..', '..', 'uploads');
const ORDER_STATUS_FR = {
    pending: 'En attente',
    paid: 'Payée',
    preparing: 'En préparation',
    shipped: 'En livraison',
    delivered: 'Livrée',
    cancelled: 'Annulée',
};
export const adminRouter = Router();
adminRouter.use(requireAdmin);
function slugify(value) {
    return value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
}
adminRouter.get('/analytics', (_req, res) => {
    const db = getDb();
    const summary = db
        .prepare(`SELECT
         COUNT(*) as total_orders,
         COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_amount ELSE 0 END), 0) as total_revenue,
         COALESCE(AVG(CASE WHEN status != 'cancelled' THEN total_amount ELSE NULL END), 0) as average_order_value,
         SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_orders,
         SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered_orders
       FROM orders`)
        .get();
    const totalCustomers = db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'client'").get().cnt;
    const totalProducts = db.prepare('SELECT COUNT(*) as cnt FROM products WHERE is_active = 1').get().cnt;
    const lowStockVariants = db
        .prepare(`SELECT pv.id, pv.sku, pv.size, pv.color, pv.stock_quantity,
              p.id as product_id, p.name as product_name, p.brand
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE p.is_active = 1 AND pv.stock_quantity <= 5
       ORDER BY pv.stock_quantity ASC, p.name ASC
       LIMIT 20`)
        .all();
    const topProducts = db
        .prepare(`SELECT oi.product_id, oi.product_name, oi.brand,
              SUM(oi.quantity) as units_sold,
              SUM(oi.quantity * oi.unit_price) as revenue,
              MAX(oi.image_url) as image_url
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.status != 'cancelled'
       GROUP BY oi.product_id, oi.product_name, oi.brand
       ORDER BY revenue DESC
       LIMIT 6`)
        .all();
    const salesByCategory = db
        .prepare(`SELECT c.name as category_name,
              COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN oi.quantity * oi.unit_price ELSE 0 END), 0) as revenue,
              COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN oi.quantity ELSE 0 END), 0) as units
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       LEFT JOIN order_items oi ON oi.product_id = p.id
       LEFT JOIN orders o ON o.id = oi.order_id
       GROUP BY c.id, c.name
       ORDER BY revenue DESC`)
        .all();
    const ordersByStatus = db
        .prepare(`SELECT status, COUNT(*) as count
       FROM orders
       GROUP BY status`)
        .all();
    const recentOrders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 6').all().map((r) => formatOrder(r, db));
    res.json({
        kpis: {
            totalRevenue: Number(summary.total_revenue || 0),
            totalOrders: Number(summary.total_orders || 0),
            averageOrderValue: Math.round(Number(summary.average_order_value || 0)),
            pendingOrders: Number(summary.pending_orders || 0),
            deliveredOrders: Number(summary.delivered_orders || 0),
            totalCustomers: Number(totalCustomers),
            totalProducts: Number(totalProducts),
            lowStockCount: lowStockVariants.length,
        },
        lowStockAlerts: lowStockVariants.map((v) => ({
            variantId: Number(v.id),
            productId: Number(v.product_id),
            productName: String(v.product_name),
            brand: String(v.brand),
            sku: String(v.sku),
            size: Number(v.size),
            color: String(v.color),
            stockQuantity: Number(v.stock_quantity),
        })),
        topProducts: topProducts.map((p) => ({
            productId: Number(p.product_id),
            productName: String(p.product_name),
            brand: String(p.brand),
            unitsSold: Number(p.units_sold),
            revenue: Number(p.revenue),
            imageUrl: p.image_url ? String(p.image_url) : '/images/shoe-runner-orange.jpg',
        })),
        salesByCategory: salesByCategory.map((c) => ({
            categoryName: String(c.category_name),
            revenue: Number(c.revenue),
            units: Number(c.units),
        })),
        ordersByStatus: ordersByStatus.map((s) => ({
            status: s.status,
            count: Number(s.count),
        })),
        recentOrders,
    });
});
adminRouter.get('/products', (_req, res) => {
    const db = getDb();
    const rows = db
        .prepare(`SELECT p.*, c.slug as category_slug, c.name as category_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC, p.id DESC`)
        .all();
    res.json({ products: rows.map((r) => mapProductSummary(r, db)) });
});
adminRouter.post('/products', (req, res, next) => {
    try {
        const input = adminCreateProductSchema.parse(req.body);
        const db = getDb();
        const slug = `${slugify(input.brand)}-${slugify(input.name)}-${crypto.randomBytes(2).toString('hex')}`;
        const result = db
            .prepare(`INSERT INTO products (slug, name, brand, description, category_id, base_price, original_price, material, is_featured, is_new, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
            .run(slug, input.name, input.brand, input.description, input.categoryId, input.basePrice, input.originalPrice ?? null, input.material ?? null, input.isFeatured ? 1 : 0, input.isNew !== undefined ? (input.isNew ? 1 : 0) : 1, input.isActive !== undefined ? (input.isActive ? 1 : 0) : 1);
        const productId = Number(result.lastInsertRowid);
        db.prepare('INSERT INTO product_images (product_id, url, alt, is_primary, sort_order) VALUES (?, ?, ?, 1, 0)').run(productId, input.imageUrl || '/images/shoe-runner-orange.jpg', input.name);
        const variantsToInsert = input.variants && input.variants.length > 0
            ? input.variants
            : [
                { size: 40, color: 'Noir', colorHex: '#111110', stockQuantity: 10 },
                { size: 41, color: 'Noir', colorHex: '#111110', stockQuantity: 12 },
                { size: 42, color: 'Noir', colorHex: '#111110', stockQuantity: 8 },
                { size: 43, color: 'Noir', colorHex: '#111110', stockQuantity: 6 },
            ];
        const insertVar = db.prepare(`INSERT INTO product_variants (product_id, size, color, color_hex, sku, stock_quantity, price_override)
       VALUES (?, ?, ?, ?, ?, ?, ?)`);
        for (const v of variantsToInsert) {
            const sku = `${input.brand.slice(0, 3).toUpperCase()}-${productId}-${v.size}-${slugify(v.color).slice(0, 3).toUpperCase()}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
            insertVar.run(productId, v.size, v.color, v.colorHex, sku, v.stockQuantity, v.priceOverride ?? null);
        }
        cache.invalidatePrefix('products:');
        cache.invalidatePrefix('categories:');
        const row = db
            .prepare(`SELECT p.*, c.slug as category_slug, c.name as category_name
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.id = ?`)
            .get(productId);
        res.status(201).json({ product: mapProductSummary(row, db) });
    }
    catch (err) {
        next(err);
    }
});
adminRouter.patch('/products/:id', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const input = adminUpdateProductSchema.parse(req.body);
        const db = getDb();
        const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
        if (!existing) {
            throw new AppError(404, 'Produit introuvable');
        }
        db.prepare(`UPDATE products SET
         name = ?, brand = ?, description = ?, category_id = ?,
         base_price = ?, original_price = ?, material = ?,
         is_featured = ?, is_new = ?, is_active = ?
       WHERE id = ?`).run(input.name ?? String(existing.name), input.brand ?? String(existing.brand), input.description ?? String(existing.description), input.categoryId ?? Number(existing.category_id), input.basePrice ?? Number(existing.base_price), input.originalPrice !== undefined
            ? input.originalPrice
            : existing.original_price !== null
                ? Number(existing.original_price)
                : null, input.material !== undefined
            ? input.material
            : existing.material !== null
                ? String(existing.material)
                : null, input.isFeatured !== undefined ? (input.isFeatured ? 1 : 0) : Number(existing.is_featured), input.isNew !== undefined ? (input.isNew ? 1 : 0) : Number(existing.is_new), input.isActive !== undefined ? (input.isActive ? 1 : 0) : Number(existing.is_active), id);
        if (input.imageUrl) {
            const prim = db
                .prepare('SELECT id FROM product_images WHERE product_id = ? AND is_primary = 1')
                .get(id);
            if (prim) {
                db.prepare('UPDATE product_images SET url = ? WHERE id = ?').run(input.imageUrl, prim.id);
            }
            else {
                db.prepare('INSERT INTO product_images (product_id, url, alt, is_primary, sort_order) VALUES (?, ?, ?, 1, 0)').run(id, input.imageUrl, input.name ?? String(existing.name));
            }
        }
        cache.invalidatePrefix('products:');
        cache.invalidatePrefix('categories:');
        const row = db
            .prepare(`SELECT p.*, c.slug as category_slug, c.name as category_name
         FROM products p JOIN categories c ON c.id = p.category_id
         WHERE p.id = ?`)
            .get(id);
        res.json({ product: mapProductSummary(row, db) });
    }
    catch (err) {
        next(err);
    }
});
adminRouter.delete('/products/:id', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const result = getDb().prepare('DELETE FROM products WHERE id = ?').run(id);
        if (result.changes === 0) {
            throw new AppError(404, 'Produit introuvable');
        }
        cache.invalidatePrefix('products:');
        cache.invalidatePrefix('categories:');
        res.json({ ok: true });
    }
    catch (err) {
        next(err);
    }
});
adminRouter.post('/products/:id/variants', (req, res, next) => {
    try {
        const productId = Number(req.params.id);
        const input = adminCreateVariantSchema.parse(req.body);
        const db = getDb();
        const prod = db.prepare('SELECT id, brand FROM products WHERE id = ?').get(productId);
        if (!prod) {
            throw new AppError(404, 'Produit introuvable');
        }
        const sku = `${prod.brand.slice(0, 3).toUpperCase()}-${productId}-${input.size}-${slugify(input.color).slice(0, 3).toUpperCase()}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
        const result = db
            .prepare(`INSERT INTO product_variants (product_id, size, color, color_hex, sku, stock_quantity, price_override)
         VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(productId, input.size, input.color, input.colorHex, sku, input.stockQuantity, input.priceOverride ?? null);
        cache.invalidatePrefix('products:');
        const variant = db
            .prepare('SELECT * FROM product_variants WHERE id = ?')
            .get(Number(result.lastInsertRowid));
        res.status(201).json({
            variant: {
                id: Number(variant.id),
                size: Number(variant.size),
                color: String(variant.color),
                colorHex: String(variant.color_hex),
                sku: String(variant.sku),
                stockQuantity: Number(variant.stock_quantity),
                priceOverride: variant.price_override !== null ? Number(variant.price_override) : null,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
adminRouter.patch('/variants/:id/stock', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const input = adminUpdateStockSchema.parse(req.body);
        const db = getDb();
        const result = db
            .prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ?')
            .run(input.stockQuantity, id);
        if (result.changes === 0) {
            throw new AppError(404, 'Variante introuvable');
        }
        cache.invalidatePrefix('products:');
        const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(id);
        res.json({
            variant: {
                id: Number(variant.id),
                sku: String(variant.sku),
                size: Number(variant.size),
                color: String(variant.color),
                stockQuantity: Number(variant.stock_quantity),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
adminRouter.get('/orders', (req, res) => {
    const db = getDb();
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const rows = (status && status !== 'all'
        ? db
            .prepare('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC, id DESC')
            .all(status)
        : db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all());
    res.json({ orders: rows.map((r) => formatOrder(r, db)) });
});
adminRouter.patch('/orders/:id/status', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const input = adminUpdateOrderStatusSchema.parse(req.body);
        const db = getDb();
        const existing = db.prepare('SELECT id, payment_status FROM orders WHERE id = ?').get(id);
        if (!existing) {
            throw new AppError(404, 'Commande introuvable');
        }
        const nextPaymentStatus = input.status === 'paid' || input.status === 'delivered'
            ? 'paid'
            : input.status === 'cancelled' && existing.payment_status === 'paid'
                ? 'refunded'
                : existing.payment_status;
        db.prepare(`UPDATE orders SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?`).run(input.status, nextPaymentStatus, id);
        const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        const formatted = formatOrder(row, db);
        if (formatted.userId) {
            createNotification({
                userId: formatted.userId,
                type: 'order',
                title: `Mise à jour commande ${formatted.orderNumber}`,
                message: `Le statut de votre commande est maintenant : ${ORDER_STATUS_FR[input.status] || input.status}.`,
                link: '/compte',
            });
        }
        res.json({ order: formatted });
    }
    catch (err) {
        next(err);
    }
});
// Delete variant
adminRouter.delete('/variants/:id', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const result = getDb().prepare('DELETE FROM product_variants WHERE id = ?').run(id);
        if (result.changes === 0) {
            throw new AppError(404, 'Variante introuvable');
        }
        cache.invalidatePrefix('products:');
        res.json({ ok: true });
    }
    catch (err) {
        next(err);
    }
});
// Local image upload (PNG/JPEG/WebP up to 4 MB)
adminRouter.post('/upload', (req, res, next) => {
    try {
        const input = adminUploadImageSchema.parse(req.body);
        const match = input.dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
        if (!match) {
            throw new AppError(400, 'Format image invalide');
        }
        const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length > 4 * 1024 * 1024) {
            throw new AppError(413, 'Image trop volumineuse (maximum 4 Mo)');
        }
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }
        const safeBase = slugify(path.parse(input.filename).name).slice(0, 40) || 'shoe';
        const fileName = `${safeBase}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
        fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
        res.status(201).json({
            url: `/uploads/${fileName}`,
            size: buffer.length,
        });
    }
    catch (err) {
        next(err);
    }
});
// Promo codes CRUD
adminRouter.get('/promos', (_req, res) => {
    const rows = getDb()
        .prepare('SELECT * FROM promo_codes ORDER BY id DESC')
        .all();
    res.json({
        promos: rows.map((r) => ({
            id: Number(r.id),
            code: String(r.code),
            type: String(r.type),
            value: Number(r.value),
            minOrderAmount: Number(r.min_order_amount),
            description: r.description ? String(r.description) : '',
            isActive: Boolean(r.is_active),
            expiresAt: r.expires_at ? String(r.expires_at) : null,
        })),
    });
});
adminRouter.post('/promos', (req, res, next) => {
    try {
        const input = adminPromoSchema.parse(req.body);
        const db = getDb();
        const exists = db
            .prepare('SELECT id FROM promo_codes WHERE UPPER(code) = ?')
            .get(input.code);
        if (exists) {
            throw new AppError(409, 'Ce code promo existe déjà');
        }
        const result = db
            .prepare(`INSERT INTO promo_codes (code, type, value, min_order_amount, description, is_active, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(input.code, input.type, input.type === 'freeship' ? 0 : input.value, input.minOrderAmount, input.description || null, input.isActive ? 1 : 0, input.expiresAt || null);
        const r = db
            .prepare('SELECT * FROM promo_codes WHERE id = ?')
            .get(Number(result.lastInsertRowid));
        res.status(201).json({
            promo: {
                id: Number(r.id),
                code: String(r.code),
                type: String(r.type),
                value: Number(r.value),
                minOrderAmount: Number(r.min_order_amount),
                description: r.description ? String(r.description) : '',
                isActive: Boolean(r.is_active),
                expiresAt: r.expires_at ? String(r.expires_at) : null,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
adminRouter.patch('/promos/:id', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const input = adminPromoSchema.partial().parse(req.body);
        const db = getDb();
        const existing = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(id);
        if (!existing) {
            throw new AppError(404, 'Code promo introuvable');
        }
        db.prepare(`UPDATE promo_codes
       SET code = ?, type = ?, value = ?, min_order_amount = ?, description = ?, is_active = ?, expires_at = ?
       WHERE id = ?`).run(input.code ?? String(existing.code), input.type ?? String(existing.type), input.value !== undefined ? input.value : Number(existing.value), input.minOrderAmount !== undefined ? input.minOrderAmount : Number(existing.min_order_amount), input.description !== undefined
            ? input.description
            : existing.description !== null
                ? String(existing.description)
                : null, input.isActive !== undefined ? (input.isActive ? 1 : 0) : Number(existing.is_active), input.expiresAt !== undefined
            ? input.expiresAt
            : existing.expires_at !== null
                ? String(existing.expires_at)
                : null, id);
        const r = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(id);
        res.json({
            promo: {
                id: Number(r.id),
                code: String(r.code),
                type: String(r.type),
                value: Number(r.value),
                minOrderAmount: Number(r.min_order_amount),
                description: r.description ? String(r.description) : '',
                isActive: Boolean(r.is_active),
                expiresAt: r.expires_at ? String(r.expires_at) : null,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
adminRouter.delete('/promos/:id', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const result = getDb().prepare('DELETE FROM promo_codes WHERE id = ?').run(id);
        if (result.changes === 0) {
            throw new AppError(404, 'Code promo introuvable');
        }
        res.json({ ok: true });
    }
    catch (err) {
        next(err);
    }
});
// CSV Export for orders
adminRouter.get('/orders/export/csv', (_req, res) => {
    const db = getDb();
    const rows = db
        .prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC')
        .all();
    const escapeCsv = (val) => {
        const str = String(val ?? '');
        if (str.includes(';') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
    };
    const lines = [
        ['Numero', 'Date', 'Client', 'Ville', 'Quartier', 'Paiement', 'Statut Paiement', 'Statut', 'Sous-total', 'Remise', 'Livraison', 'Total FCFA'].join(';'),
    ];
    for (const r of rows) {
        const ord = formatOrder(r, db);
        lines.push([
            ord.orderNumber,
            ord.createdAt,
            ord.shippingAddress?.recipientName || ord.guestEmail || 'Client',
            ord.shippingAddress?.city || '',
            ord.shippingAddress?.district || '',
            ord.paymentProvider || ord.paymentMethod,
            ord.paymentStatus,
            ORDER_STATUS_FR[ord.status] || ord.status,
            ord.subtotalAmount,
            ord.discountAmount,
            ord.shippingAmount,
            ord.totalAmount,
        ]
            .map(escapeCsv)
            .join(';'));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="soleflow-commandes.csv"');
    res.send('\uFEFF' + lines.join('\r\n'));
});
adminRouter.get('/orders/:id/invoice', (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const db = getDb();
        const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        if (!row) {
            throw new AppError(404, 'Commande introuvable');
        }
        const order = formatOrder(row, db);
        res.json({
            invoice: {
                invoiceNumber: `FAC-${order.orderNumber}`,
                issuedAt: new Date().toISOString(),
                seller: {
                    name: 'SoleFlow Commerce',
                    address: 'Avenue de la Mode, Plateau, Abidjan',
                    email: 'contact@soleflow.com',
                    phone: '+225 07 00 00 00 00',
                },
                order,
            },
        });
    }
    catch (err) {
        next(err);
    }
});
//# sourceMappingURL=admin.js.map