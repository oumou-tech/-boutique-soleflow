import { Router } from 'express';
import { getDb } from '../db/database.js';
import { cache } from '../lib/cache.js';
import { AppError } from '../lib/errors.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { reviewSchema } from '../schemas/validation.js';
export const productsRouter = Router();
export function mapProductSummary(row, db = getDb()) {
    const id = Number(row.id);
    const variants = db
        .prepare('SELECT id, size, color, color_hex, sku, stock_quantity, price_override FROM product_variants WHERE product_id = ? ORDER BY size ASC')
        .all(id);
    const images = db
        .prepare('SELECT id, url, alt, is_primary, variant_id, sort_order FROM product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC')
        .all(id);
    const reviewStats = db
        .prepare('SELECT COUNT(*) as count, COALESCE(AVG(rating), 0) as avg_rating FROM reviews WHERE product_id = ?')
        .get(id);
    const totalStock = variants.reduce((sum, v) => sum + Number(v.stock_quantity), 0);
    const availableSizes = [...new Set(variants.filter((v) => Number(v.stock_quantity) > 0).map((v) => Number(v.size)))].sort((a, b) => a - b);
    const colorsMap = new Map();
    for (const v of variants) {
        if (!colorsMap.has(String(v.color))) {
            colorsMap.set(String(v.color), String(v.color_hex));
        }
    }
    return {
        id,
        slug: String(row.slug),
        name: String(row.name),
        brand: String(row.brand),
        description: String(row.description),
        categoryId: Number(row.category_id),
        categorySlug: row.category_slug ? String(row.category_slug) : undefined,
        categoryName: row.category_name ? String(row.category_name) : undefined,
        basePrice: Number(row.base_price),
        originalPrice: row.original_price !== null && row.original_price !== undefined ? Number(row.original_price) : null,
        material: row.material ? String(row.material) : null,
        isFeatured: Boolean(row.is_featured),
        isNew: Boolean(row.is_new),
        isActive: Boolean(row.is_active),
        createdAt: String(row.created_at),
        primaryImage: images[0]?.url ? String(images[0].url) : '/images/shoe-runner-orange.jpg',
        images: images.map((img) => ({
            id: Number(img.id),
            url: String(img.url),
            alt: img.alt ? String(img.alt) : String(row.name),
            isPrimary: Boolean(img.is_primary),
            variantId: img.variant_id !== null && img.variant_id !== undefined ? Number(img.variant_id) : null,
        })),
        variants: variants.map((v) => ({
            id: Number(v.id),
            size: Number(v.size),
            color: String(v.color),
            colorHex: String(v.color_hex),
            sku: String(v.sku),
            stockQuantity: Number(v.stock_quantity),
            priceOverride: v.price_override !== null && v.price_override !== undefined ? Number(v.price_override) : null,
            effectivePrice: v.price_override !== null && v.price_override !== undefined ? Number(v.price_override) : Number(row.base_price),
        })),
        totalStock,
        availableSizes,
        colors: [...colorsMap.entries()].map(([name, hex]) => ({ name, hex })),
        rating: Math.round(Number(reviewStats.avg_rating) * 10) / 10,
        reviewCount: Number(reviewStats.count),
    };
}
export const categoriesRouter = Router();
categoriesRouter.get('/', (_req, res) => {
    const cached = cache.get('categories:all');
    if (cached) {
        res.json({ categories: cached });
        return;
    }
    const rows = getDb()
        .prepare(`SELECT c.id, c.slug, c.name, c.description, c.image_url,
              COUNT(CASE WHEN p.is_active = 1 THEN 1 END) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.id ASC`)
        .all();
    const categories = rows.map((r) => ({
        id: Number(r.id),
        slug: String(r.slug),
        name: String(r.name),
        description: r.description ? String(r.description) : null,
        imageUrl: r.image_url ? String(r.image_url) : null,
        productCount: Number(r.product_count),
    }));
    cache.set('categories:all', categories, 120);
    res.json({ categories });
});
productsRouter.get('/', (req, res) => {
    const db = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const brand = typeof req.query.brand === 'string' ? req.query.brand.trim() : '';
    const color = typeof req.query.color === 'string' ? req.query.color.trim() : '';
    const size = req.query.size ? Number(req.query.size) : undefined;
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
    const featured = req.query.featured === 'true' || req.query.featured === '1';
    const isNew = req.query.new === 'true' || req.query.new === '1';
    const onSale = req.query.onSale === 'true' || req.query.onSale === '1';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));
    const offset = (page - 1) * limit;
    const cacheKey = `products:${JSON.stringify({ q, category, brand, color, size, minPrice, maxPrice, featured, isNew, onSale, sort, page, limit })}`;
    const cached = cache.get(cacheKey);
    if (cached) {
        res.json(cached);
        return;
    }
    const conditions = ['p.is_active = 1'];
    const params = [];
    if (q) {
        conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(c.name) LIKE ?)');
        const like = `%${q.toLowerCase()}%`;
        params.push(like, like, like, like);
    }
    if (category && category !== 'all') {
        conditions.push('LOWER(c.slug) = ?');
        params.push(category.toLowerCase());
    }
    if (brand) {
        conditions.push('LOWER(p.brand) = ?');
        params.push(brand.toLowerCase());
    }
    if (Number.isFinite(minPrice) && minPrice > 0) {
        conditions.push('p.base_price >= ?');
        params.push(minPrice);
    }
    if (Number.isFinite(maxPrice) && maxPrice > 0) {
        conditions.push('p.base_price <= ?');
        params.push(maxPrice);
    }
    if (featured) {
        conditions.push('p.is_featured = 1');
    }
    if (isNew) {
        conditions.push('p.is_new = 1');
    }
    if (onSale) {
        conditions.push('p.original_price IS NOT NULL AND p.original_price > p.base_price');
    }
    if (Number.isFinite(size)) {
        conditions.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.size = ? AND pv.stock_quantity > 0)');
        params.push(size);
    }
    if (color) {
        conditions.push('EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND LOWER(pv.color) = ? AND pv.stock_quantity > 0)');
        params.push(color.toLowerCase());
    }
    const whereClause = conditions.join(' AND ');
    let orderBy = 'p.is_featured DESC, p.is_new DESC, p.id DESC';
    switch (sort) {
        case 'price_asc':
            orderBy = 'p.base_price ASC';
            break;
        case 'price_desc':
            orderBy = 'p.base_price DESC';
            break;
        case 'newest':
            orderBy = 'p.is_new DESC, p.created_at DESC, p.id DESC';
            break;
        case 'rating':
            orderBy = '(SELECT COALESCE(AVG(rating), 0) FROM reviews r WHERE r.product_id = p.id) DESC, p.id DESC';
            break;
    }
    const countRow = db
        .prepare(`SELECT COUNT(*) as total
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${whereClause}`)
        .get(...params);
    const rows = db
        .prepare(`SELECT p.*, c.slug as category_slug, c.name as category_name
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`)
        .all(...params, limit, offset);
    const items = rows.map((row) => mapProductSummary(row, db));
    // Filter facets for UI
    const brands = db.prepare('SELECT DISTINCT brand FROM products WHERE is_active = 1 ORDER BY brand ASC').all().map((b) => b.brand);
    const sizes = db
        .prepare(`SELECT DISTINCT pv.size FROM product_variants pv
         JOIN products p ON p.id = pv.product_id
         WHERE p.is_active = 1 ORDER BY pv.size ASC`)
        .all().map((s) => Number(s.size));
    const colors = db
        .prepare(`SELECT pv.color as name, MIN(pv.color_hex) as hex
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE p.is_active = 1
       GROUP BY pv.color
       ORDER BY pv.color ASC`)
        .all();
    const payload = {
        products: items,
        pagination: {
            total: Number(countRow.total),
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(Number(countRow.total) / limit)),
        },
        facets: {
            brands,
            sizes,
            colors,
        },
    };
    cache.set(cacheKey, payload, 30);
    res.json(payload);
});
productsRouter.get('/:id', optionalAuth, (req, res, next) => {
    try {
        const db = getDb();
        const idOrSlug = req.params.id;
        const isNumeric = /^\d+$/.test(String(idOrSlug));
        const row = db
            .prepare(`SELECT p.*, c.slug as category_slug, c.name as category_name
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE ${isNumeric ? 'p.id = ?' : 'p.slug = ?'}`)
            .get(isNumeric ? Number(idOrSlug) : String(idOrSlug));
        if (!row) {
            throw new AppError(404, 'Produit introuvable', 'PRODUCT_NOT_FOUND');
        }
        const product = mapProductSummary(row, db);
        const reviews = db
            .prepare(`SELECT id, user_id, author_name, rating, title, comment, verified_purchase, created_at
         FROM reviews WHERE product_id = ? ORDER BY created_at DESC, id DESC`)
            .all(product.id);
        const relatedRows = db
            .prepare(`SELECT p.*, c.slug as category_slug, c.name as category_name
         FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.is_active = 1 AND p.id != ? AND (p.category_id = ? OR p.brand = ?)
         ORDER BY p.is_featured DESC, p.id DESC
         LIMIT 4`)
            .all(product.id, product.categoryId, product.brand);
        let inWishlist = false;
        if (req.user) {
            const w = db
                .prepare('SELECT 1 FROM wishlists WHERE user_id = ? AND product_id = ?')
                .get(req.user.id, product.id);
            inWishlist = Boolean(w);
        }
        res.json({
            product: {
                ...product,
                inWishlist,
                reviews: reviews.map((r) => ({
                    id: Number(r.id),
                    authorName: String(r.author_name),
                    rating: Number(r.rating),
                    title: r.title ? String(r.title) : null,
                    comment: String(r.comment),
                    verifiedPurchase: Boolean(r.verified_purchase),
                    createdAt: String(r.created_at),
                })),
            },
            related: relatedRows.map((r) => mapProductSummary(r, db)),
        });
    }
    catch (err) {
        next(err);
    }
});
productsRouter.post('/:id/reviews', requireAuth, (req, res, next) => {
    try {
        const productId = Number(req.params.id);
        const input = reviewSchema.parse(req.body);
        const db = getDb();
        const prod = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
        if (!prod) {
            throw new AppError(404, 'Produit introuvable');
        }
        const purchased = db
            .prepare(`SELECT 1 FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'cancelled'
         LIMIT 1`)
            .get(req.user.id, productId);
        const result = db
            .prepare(`INSERT INTO reviews (product_id, user_id, author_name, rating, title, comment, verified_purchase)
         VALUES (?, ?, ?, ?, ?, ?, ?)`)
            .run(productId, req.user.id, req.user.name, input.rating, input.title || null, input.comment, purchased ? 1 : 0);
        cache.invalidatePrefix('products:');
        const review = db
            .prepare('SELECT * FROM reviews WHERE id = ?')
            .get(Number(result.lastInsertRowid));
        res.status(201).json({
            review: {
                id: Number(review.id),
                authorName: String(review.author_name),
                rating: Number(review.rating),
                title: review.title ? String(review.title) : null,
                comment: String(review.comment),
                verifiedPurchase: Boolean(review.verified_purchase),
                createdAt: String(review.created_at),
            },
        });
    }
    catch (err) {
        next(err);
    }
});
//# sourceMappingURL=products.js.map