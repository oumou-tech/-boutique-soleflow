import crypto from 'node:crypto';
import { Router } from 'express';
import { config } from '../config.js';
import { getDb, withTransaction } from '../db/database.js';
import { cache } from '../lib/cache.js';
import { AppError } from '../lib/errors.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { createOrderSchema, paymentInitiateSchema, paymentWebhookSchema, validatePromoSchema, } from '../schemas/validation.js';
import { createNotification } from './notifications.js';
export const promosRouter = Router();
export const ordersRouter = Router();
export const paymentsRouter = Router();
function computePromoDiscount(code, subtotal, shippingAmount) {
    const normalized = code.trim().toUpperCase();
    const row = getDb()
        .prepare('SELECT * FROM promo_codes WHERE UPPER(code) = ? AND is_active = 1')
        .get(normalized);
    if (!row) {
        throw new AppError(404, 'Code promo invalide ou expiré', 'INVALID_PROMO');
    }
    if (row.expires_at && new Date(String(row.expires_at)).getTime() < Date.now()) {
        throw new AppError(400, 'Ce code promo a expiré', 'PROMO_EXPIRED');
    }
    const minAmount = Number(row.min_order_amount);
    if (subtotal < minAmount) {
        throw new AppError(400, `Commande minimum requise : ${minAmount.toLocaleString('fr-FR')} FCFA pour ce code`, 'PROMO_MIN_AMOUNT');
    }
    const type = String(row.type);
    const value = Number(row.value);
    let discount = 0;
    let freeShipping = false;
    if (type === 'percent') {
        discount = Math.round((subtotal * value) / 100);
    }
    else if (type === 'fixed') {
        discount = Math.min(subtotal, value);
    }
    else if (type === 'freeship') {
        freeShipping = true;
        discount = shippingAmount;
    }
    return {
        valid: true,
        code: String(row.code),
        discount,
        freeShipping,
        description: row.description ? String(row.description) : '',
    };
}
export function formatOrder(row, db = getDb()) {
    const orderId = Number(row.id);
    const items = db
        .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
        .all(orderId);
    let shippingAddress = null;
    try {
        shippingAddress = JSON.parse(String(row.shipping_snapshot_json));
    }
    catch {
        shippingAddress = null;
    }
    return {
        id: orderId,
        orderNumber: String(row.order_number),
        userId: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
        guestEmail: row.guest_email ? String(row.guest_email) : null,
        subtotalAmount: Number(row.subtotal_amount),
        discountAmount: Number(row.discount_amount),
        shippingAmount: Number(row.shipping_amount),
        totalAmount: Number(row.total_amount),
        promoCode: row.promo_code ? String(row.promo_code) : null,
        shippingMethod: String(row.shipping_method),
        status: String(row.status),
        paymentMethod: String(row.payment_method),
        paymentProvider: row.payment_provider ? String(row.payment_provider) : null,
        paymentStatus: String(row.payment_status),
        paymentReference: row.payment_reference ? String(row.payment_reference) : null,
        shippingAddress,
        notes: row.notes ? String(row.notes) : null,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        items: items.map((item) => ({
            id: Number(item.id),
            productId: item.product_id !== null && item.product_id !== undefined ? Number(item.product_id) : null,
            variantId: item.variant_id !== null && item.variant_id !== undefined ? Number(item.variant_id) : null,
            productName: String(item.product_name),
            brand: String(item.brand),
            size: Number(item.size),
            color: String(item.color),
            sku: String(item.sku),
            imageUrl: item.image_url ? String(item.image_url) : '/images/shoe-runner-orange.jpg',
            quantity: Number(item.quantity),
            unitPrice: Number(item.unit_price),
            lineTotal: Number(item.unit_price) * Number(item.quantity),
        })),
    };
}
promosRouter.post('/validate', (req, res, next) => {
    try {
        const input = validatePromoSchema.parse(req.body);
        const baseShipping = input.subtotal >= config.freeShippingThreshold ? 0 : config.standardShippingFee;
        const result = computePromoDiscount(input.code, input.subtotal, baseShipping);
        res.json(result);
    }
    catch (err) {
        next(err);
    }
});
ordersRouter.post('/', optionalAuth, (req, res, next) => {
    try {
        const input = createOrderSchema.parse(req.body);
        const createdOrder = withTransaction((db) => {
            // Determine shipping snapshot
            let shippingSnapshot;
            let shippingAddressId = null;
            if (input.shippingAddressId && req.user) {
                const addr = db
                    .prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?')
                    .get(input.shippingAddressId, req.user.id);
                if (!addr) {
                    throw new AppError(404, 'Adresse de livraison introuvable');
                }
                shippingAddressId = Number(addr.id);
                shippingSnapshot = {
                    label: addr.label,
                    recipientName: addr.recipient_name,
                    phone: addr.phone,
                    city: addr.city,
                    district: addr.district,
                    details: addr.details,
                };
            }
            else if (input.shippingAddress) {
                shippingSnapshot = { ...input.shippingAddress };
            }
            else {
                throw new AppError(400, 'Veuillez renseigner une adresse de livraison');
            }
            // Resolve order items from payload or authenticated cart
            let requestedItems = [];
            if (input.items && input.items.length > 0) {
                requestedItems = input.items;
            }
            else if (req.user) {
                const cartRows = db
                    .prepare('SELECT variant_id, quantity FROM cart_items WHERE user_id = ?')
                    .all(req.user.id);
                requestedItems = cartRows.map((c) => ({
                    variantId: Number(c.variant_id),
                    quantity: Number(c.quantity),
                }));
            }
            if (requestedItems.length === 0) {
                throw new AppError(400, 'Votre panier est vide', 'EMPTY_CART');
            }
            // Merge duplicate variantIds defensively
            const merged = new Map();
            for (const item of requestedItems) {
                merged.set(item.variantId, (merged.get(item.variantId) || 0) + item.quantity);
            }
            let subtotal = 0;
            const lineItems = [];
            for (const [variantId, quantity] of merged.entries()) {
                const variant = db
                    .prepare(`SELECT pv.id, pv.product_id, pv.size, pv.color, pv.sku, pv.stock_quantity, pv.price_override,
                    p.name as product_name, p.brand, p.base_price, p.is_active,
                    (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) as image_url
             FROM product_variants pv
             JOIN products p ON p.id = pv.product_id
             WHERE pv.id = ?`)
                    .get(variantId);
                if (!variant || !variant.is_active) {
                    throw new AppError(404, `Produit introuvable (variante #${variantId})`);
                }
                const currentStock = Number(variant.stock_quantity);
                if (currentStock < quantity) {
                    throw new AppError(409, `Stock insuffisant pour ${variant.product_name} (taille ${variant.size}) — ${currentStock} disponible(s)`, 'INSUFFICIENT_STOCK');
                }
                // Atomic decrement with stock guard against overselling
                const upd = db
                    .prepare('UPDATE product_variants SET stock_quantity = stock_quantity - ? WHERE id = ? AND stock_quantity >= ?')
                    .run(quantity, variantId, quantity);
                if (upd.changes === 0) {
                    throw new AppError(409, 'La dernière paire vient d’être achetée', 'OVERSELL_PREVENTED');
                }
                const unitPrice = variant.price_override !== null && variant.price_override !== undefined
                    ? Number(variant.price_override)
                    : Number(variant.base_price);
                subtotal += unitPrice * quantity;
                lineItems.push({
                    productId: Number(variant.product_id),
                    variantId,
                    productName: String(variant.product_name),
                    brand: String(variant.brand),
                    size: Number(variant.size),
                    color: String(variant.color),
                    sku: String(variant.sku),
                    imageUrl: variant.image_url ? String(variant.image_url) : null,
                    quantity,
                    unitPrice,
                });
            }
            // Compute shipping fee
            let shippingAmount = input.shippingMethod === 'express'
                ? config.expressShippingFee
                : subtotal >= config.freeShippingThreshold
                    ? 0
                    : config.standardShippingFee;
            // Apply promo code if supplied
            let discountAmount = 0;
            let appliedPromo = null;
            if (input.promoCode && input.promoCode.trim().length > 0) {
                const promo = computePromoDiscount(input.promoCode, subtotal, shippingAmount);
                appliedPromo = promo.code;
                if (promo.freeShipping) {
                    shippingAmount = 0;
                    discountAmount = 0;
                }
                else {
                    discountAmount = promo.discount;
                }
            }
            const totalAmount = Math.max(0, subtotal - discountAmount + shippingAmount);
            const orderNumber = `SF-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
            const paymentReference = `PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
            const orderRes = db
                .prepare(`INSERT INTO orders (
             order_number, user_id, guest_email, subtotal_amount, discount_amount,
             shipping_amount, total_amount, promo_code, shipping_method, status,
             payment_method, payment_provider, payment_status, payment_reference,
             shipping_address_id, shipping_snapshot_json, notes
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, 'pending', ?, ?, ?, ?)`)
                .run(orderNumber, req.user ? req.user.id : null, req.user ? req.user.email : input.guestEmail || null, subtotal, discountAmount, shippingAmount, totalAmount, appliedPromo, input.shippingMethod, input.paymentMethod, input.paymentProvider || (input.paymentMethod === 'cod' ? 'cod' : input.paymentMethod), paymentReference, shippingAddressId, JSON.stringify(shippingSnapshot), input.notes || null);
            const orderId = Number(orderRes.lastInsertRowid);
            const insertItem = db.prepare(`INSERT INTO order_items (
           order_id, product_id, variant_id, product_name, brand, size, color, sku, image_url, quantity, unit_price
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            for (const li of lineItems) {
                insertItem.run(orderId, li.productId, li.variantId, li.productName, li.brand, li.size, li.color, li.sku, li.imageUrl, li.quantity, li.unitPrice);
            }
            // Clear user cart if authenticated
            if (req.user) {
                db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
            }
            const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
            return formatOrder(row, db);
        });
        cache.invalidatePrefix('products:');
        if (req.user) {
            createNotification({
                userId: req.user.id,
                type: 'order',
                title: `Commande ${createdOrder.orderNumber} reçue`,
                message: `Votre commande de ${createdOrder.totalAmount.toLocaleString('fr-FR')} FCFA est bien enregistrée.`,
                link: '/compte',
            });
        }
        res.status(201).json({ order: createdOrder });
    }
    catch (err) {
        next(err);
    }
});
ordersRouter.get('/', requireAuth, (req, res) => {
    const db = getDb();
    const rows = db
        .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC')
        .all(req.user.id);
    res.json({ orders: rows.map((r) => formatOrder(r, db)) });
});
ordersRouter.get('/:id', requireAuth, (req, res, next) => {
    try {
        const db = getDb();
        const id = Number(req.params.id);
        const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
        if (!row) {
            throw new AppError(404, 'Commande introuvable');
        }
        if (req.user.role !== 'admin' && Number(row.user_id) !== req.user.id) {
            throw new AppError(403, 'Accès refusé à cette commande');
        }
        res.json({ order: formatOrder(row, db) });
    }
    catch (err) {
        next(err);
    }
});
// Payments initiation & webhook
paymentsRouter.post('/initiate', optionalAuth, (req, res, next) => {
    try {
        const input = paymentInitiateSchema.parse(req.body);
        const db = getDb();
        const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(input.orderId);
        if (!order) {
            throw new AppError(404, 'Commande introuvable');
        }
        const provider = input.provider || String(order.payment_provider || order.payment_method);
        const reference = String(order.payment_reference || `PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`);
        db.prepare('UPDATE orders SET payment_provider = ?, payment_reference = ?, updated_at = datetime(\'now\') WHERE id = ?').run(provider, reference, Number(order.id));
        const isCod = provider === 'cod' || order.payment_method === 'cod';
        const webhookPayload = JSON.stringify({ reference, status: 'paid', provider });
        const signature = crypto
            .createHmac('sha256', config.webhookSecret)
            .update(webhookPayload)
            .digest('hex');
        res.json({
            payment: {
                orderId: Number(order.id),
                orderNumber: String(order.order_number),
                reference,
                provider,
                amount: Number(order.total_amount),
                currency: 'XOF',
                status: isCod ? 'pending_cod' : 'awaiting_confirmation',
                checkoutUrl: isCod ? null : `/checkout?payment_ref=${reference}`,
                message: isCod
                    ? 'Commande enregistrée. Paiement en espèces ou Mobile Money à la livraison.'
                    : `Demande de paiement initialisée via ${provider.toUpperCase()}.`,
                // Provided solely for sandbox/demo webhook testing in dev mode
                ...(config.nodeEnv !== 'production' ? { demoWebhookSignature: signature } : {}),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
paymentsRouter.post('/webhook', (req, res, next) => {
    try {
        const rawSig = req.headers['x-soleflow-signature'];
        const input = paymentWebhookSchema.parse(req.body);
        const expectedSig = crypto
            .createHmac('sha256', config.webhookSecret)
            .update(JSON.stringify({ reference: input.reference, status: input.status, provider: input.provider }))
            .digest('hex');
        if (rawSig && typeof rawSig === 'string') {
            const a = Buffer.from(rawSig);
            const b = Buffer.from(expectedSig);
            if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
                throw new AppError(401, 'Signature webhook invalide', 'INVALID_SIGNATURE');
            }
        }
        else if (config.nodeEnv === 'production') {
            throw new AppError(401, 'Signature webhook manquante', 'MISSING_SIGNATURE');
        }
        const db = getDb();
        const order = db
            .prepare('SELECT * FROM orders WHERE payment_reference = ?')
            .get(input.reference);
        if (!order) {
            throw new AppError(404, 'Transaction introuvable');
        }
        if (input.status === 'paid') {
            db.prepare(`UPDATE orders SET payment_status = 'paid', status = CASE WHEN status = 'pending' THEN 'paid' ELSE status END, updated_at = datetime('now') WHERE id = ?`).run(Number(order.id));
        }
        else {
            db.prepare(`UPDATE orders SET payment_status = 'failed', updated_at = datetime('now') WHERE id = ?`).run(Number(order.id));
        }
        const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(order.id));
        const formatted = formatOrder(updated, db);
        if (formatted.userId && input.status === 'paid') {
            createNotification({
                userId: formatted.userId,
                type: 'payment',
                title: `Paiement confirmé (${formatted.orderNumber})`,
                message: `Votre paiement de ${formatted.totalAmount.toLocaleString('fr-FR')} FCFA a été validé. Préparation en cours.`,
                link: '/compte',
            });
        }
        res.json({ ok: true, order: formatted });
    }
    catch (err) {
        next(err);
    }
});
//# sourceMappingURL=orders.js.map