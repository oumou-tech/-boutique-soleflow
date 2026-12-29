import bcrypt from 'bcryptjs';
import { getDb } from './database.js';
export function seedDatabase() {
    const db = getDb();
    const existing = db.prepare('SELECT COUNT(*) as cnt FROM products').get();
    if (existing.cnt > 0) {
        return;
    }
    // 1. Seed Users (Admin + Demo Client)
    const adminHash = bcrypt.hashSync('Admin123!', 10);
    const clientHash = bcrypt.hashSync('Client123!', 10);
    db.prepare(`INSERT OR IGNORE INTO users (name, email, phone, password_hash, role, default_size)
     VALUES (?, ?, ?, ?, 'admin', 42)`).run('Amadou Diallo', 'admin@soleflow.com', '+225 07 00 11 22 33', adminHash);
    const clientRes = db
        .prepare(`INSERT OR IGNORE INTO users (name, email, phone, password_hash, role, default_size)
       VALUES (?, ?, ?, ?, 'client', 42)`)
        .run('Koffi Mensah', 'client@soleflow.com', '+225 05 44 55 66 77', clientHash);
    const clientId = Number(clientRes.lastInsertRowid) ||
        Number(db.prepare('SELECT id FROM users WHERE email = ?').get('client@soleflow.com').id);
    // Second client for richer analytics
    const client2Res = db
        .prepare(`INSERT OR IGNORE INTO users (name, email, phone, password_hash, role, default_size)
       VALUES (?, ?, ?, ?, 'client', 39)`)
        .run('Aïcha Touré', 'aicha@soleflow.com', '+225 01 23 45 67 89', clientHash);
    const client2Id = Number(client2Res.lastInsertRowid) ||
        Number(db.prepare('SELECT id FROM users WHERE email = ?').get('aicha@soleflow.com').id);
    // Default Address for demo client
    const addrRes = db
        .prepare(`INSERT INTO addresses (user_id, label, recipient_name, phone, city, district, details, is_default)
       VALUES (?, 'Domicile', 'Koffi Mensah', '+225 05 44 55 66 77', 'Abidjan', 'Cocody Riviera', 'Résidence Les Acacias, Appartement B4', 1)`)
        .run(clientId);
    const defaultAddrId = Number(addrRes.lastInsertRowid);
    db.prepare(`INSERT INTO addresses (user_id, label, recipient_name, phone, city, district, details, is_default)
     VALUES (?, 'Bureau', 'Koffi Mensah', '+225 05 44 55 66 77', 'Abidjan', 'Plateau', 'Tour Horizon, 5e étage, Avenue Chardy', 0)`).run(clientId);
    // 2. Seed Categories
    const categoriesData = [
        {
            slug: 'homme',
            name: 'Homme',
            description: 'Sneakers urbaines, running technique et classiques du quotidien.',
            image_url: '/images/shoe-retro-navy.jpg',
        },
        {
            slug: 'femme',
            name: 'Femme',
            description: 'Silhouettes épurées, confort aérien et finitions premium.',
            image_url: '/images/shoe-court-white.jpg',
        },
        {
            slug: 'enfant',
            name: 'Enfant',
            description: 'Modèles robustes, légers et faciles à enfiler pour tous les jours.',
            image_url: '/images/shoe-runner-orange.jpg',
        },
        {
            slug: 'sport',
            name: 'Sport & Running',
            description: 'Performance maximale sur route, piste et sentiers.',
            image_url: '/images/shoe-trail-olive.jpg',
        },
        {
            slug: 'limite',
            name: 'Éditions Limitées',
            description: 'Pièces rares, collaborations et cuirs travaillés.',
            image_url: '/images/hero-sneaker.jpg',
        },
    ];
    const categoryIds = new Map();
    const insertCat = db.prepare('INSERT INTO categories (slug, name, description, image_url) VALUES (?, ?, ?, ?)');
    for (const cat of categoriesData) {
        const res = insertCat.run(cat.slug, cat.name, cat.description, cat.image_url);
        categoryIds.set(cat.slug, Number(res.lastInsertRowid));
    }
    // 3. Seed Promo Codes
    db.prepare(`INSERT OR IGNORE INTO promo_codes (code, type, value, min_order_amount, description, is_active)
     VALUES
       ('SOLE10', 'percent', 10, 25000, '10% de réduction sur votre commande', 1),
       ('BIENVENUE15', 'percent', 15, 45000, '15% de bienvenue dès 45 000 FCFA', 1),
       ('LIVRAISON', 'freeship', 0, 0, 'Livraison standard offerte sans minimum', 1),
       ('VIP5000', 'fixed', 5000, 40000, '5 000 FCFA offerts dès 40 000 FCFA', 1)`).run();
    // 4. Seed Products with variants, images, and reviews
    const productsData = [
        {
            slug: 'soleflow-aero-pulse-v1',
            name: 'Aero Pulse V1',
            brand: 'SoleFlow',
            category: 'limite',
            basePrice: 89000,
            originalPrice: 105000,
            material: 'Maille technique & suède premium',
            isFeatured: 1,
            isNew: 1,
            description: 'Notre silhouette signature. Empeigne en maille respirante crème associée à des empiècements en suède noir mat et une semelle intermédiaire sculptée à rebond dynamique avec accent terracotta.',
            image: '/images/hero-sneaker.jpg',
            gallery: ['/images/hero-sneaker.jpg', '/images/shoe-runner-orange.jpg', '/images/shoe-knit-black.jpg'],
            colors: [
                { name: 'Terracotta / Crème', hex: '#E14D2A' },
                { name: 'Noir Absolu', hex: '#141413' },
            ],
            sizes: [39, 40, 41, 42, 43, 44, 45],
            lowStockSizes: [42, 44],
            soldOutSizes: [45],
        },
        {
            slug: 'nike-velocity-runner-orange',
            name: 'Velocity Runner Pro',
            brand: 'Nike',
            category: 'sport',
            basePrice: 74500,
            originalPrice: null,
            material: 'Mesh technique double couche',
            isFeatured: 1,
            isNew: 1,
            description: 'Conçue pour les sorties rythmées comme pour les longues distances. Amorti réactif à retour d’énergie, maintien léger au médio-pied et semelle extérieure adhérente sur bitume sec ou humide.',
            image: '/images/shoe-runner-orange.jpg',
            gallery: ['/images/shoe-runner-orange.jpg', '/images/hero-sneaker.jpg'],
            colors: [
                { name: 'Blanc / Orange', hex: '#E14D2A' },
                { name: 'Noir / Anthracite', hex: '#232322' },
            ],
            sizes: [38, 39, 40, 41, 42, 43, 44],
            lowStockSizes: [41],
            soldOutSizes: [],
        },
        {
            slug: 'adidas-court-classic-white',
            name: 'Court Classic Heritage',
            brand: 'Adidas',
            category: 'femme',
            basePrice: 52000,
            originalPrice: 64000,
            material: 'Cuir pleine fleur & semelle gomme',
            isFeatured: 1,
            isNew: 0,
            description: 'L’intemporelle basket basse en cuir souple blanc cassé, rehaussée d’un contrefort vert forêt et d’une semelle gomme naturelle vulcanisée. Confort immédiat dès le premier port.',
            image: '/images/shoe-court-white.jpg',
            gallery: ['/images/shoe-court-white.jpg', '/images/shoe-retro-navy.jpg'],
            colors: [
                { name: 'Blanc / Vert Forêt', hex: '#176A4D' },
                { name: 'Blanc / Marine', hex: '#1E3557' },
            ],
            sizes: [36, 37, 38, 39, 40, 41, 42],
            lowStockSizes: [38],
            soldOutSizes: [36],
        },
        {
            slug: 'salomon-ridge-trail-olive',
            name: 'Ridge Trail XT',
            brand: 'Salomon',
            category: 'sport',
            basePrice: 92000,
            originalPrice: null,
            material: 'Ripstop déperlant & crampons 5mm',
            isFeatured: 1,
            isNew: 1,
            description: 'Taillée pour les terrains exigeants. Tissu ripstop résistant à l’abrasion, pare-pierres renforcé noir mat, semelle mouchetée stable et crampons multidirectionnels pour une accroche irréprochable.',
            image: '/images/shoe-trail-olive.jpg',
            gallery: ['/images/shoe-trail-olive.jpg', '/images/shoe-boot-camel.jpg'],
            colors: [
                { name: 'Olive / Sable', hex: '#5E684B' },
                { name: 'Noir / Carbone', hex: '#1A1A19' },
            ],
            sizes: [40, 41, 42, 43, 44, 45],
            lowStockSizes: [43],
            soldOutSizes: [],
        },
        {
            slug: 'new-balance-990-retro-navy',
            name: 'Retro Runner 90s',
            brand: 'New Balance',
            category: 'homme',
            basePrice: 82000,
            originalPrice: 95000,
            material: 'Suède brossé & mesh argenté',
            isFeatured: 1,
            isNew: 0,
            description: 'Hommage direct aux silhouettes running des années 90. Mélange équilibré de suède bleu marine profond, mesh respirant argenté et semelle épaisse crème offrant un maintien remarquable toute la journée.',
            image: '/images/shoe-retro-navy.jpg',
            gallery: ['/images/shoe-retro-navy.jpg', '/images/shoe-court-white.jpg'],
            colors: [
                { name: 'Marine / Crème', hex: '#223A5E' },
                { name: 'Gris Ardoise', hex: '#6D7175' },
            ],
            sizes: [39, 40, 41, 42, 43, 44],
            lowStockSizes: [40, 42],
            soldOutSizes: [],
        },
        {
            slug: 'asics-stealth-knit-black',
            name: 'Stealth Knit Fly',
            brand: 'Asics',
            category: 'homme',
            basePrice: 58000,
            originalPrice: null,
            material: 'Tricot 3D sans couture',
            isFeatured: 0,
            isNew: 1,
            description: 'Minimaliste, ultralégère et ultra-respirante. Sa tige en tricot 3D épouse parfaitement le pied comme une chaussette tandis que sa semelle en mousse sculptée absorbe chaque impact en ville.',
            image: '/images/shoe-knit-black.jpg',
            gallery: ['/images/shoe-knit-black.jpg', '/images/shoe-runner-orange.jpg'],
            colors: [
                { name: 'Noir Onyx', hex: '#111110' },
                { name: 'Charbon', hex: '#3A3A38' },
            ],
            sizes: [38, 39, 40, 41, 42, 43, 44, 45],
            lowStockSizes: [39],
            soldOutSizes: [],
        },
        {
            slug: 'timberland-atlas-nubuck-camel',
            name: 'Atlas Nubuck Boot',
            brand: 'Timberland',
            category: 'homme',
            basePrice: 112000,
            originalPrice: 129000,
            material: 'Cuir nubuck imperméable',
            isFeatured: 1,
            isNew: 0,
            description: 'Robustesse iconique et finitions soignées. Cuir nubuck camel de première qualité, col rembourré en cuir chocolat pour un maintien confortable de la cheville et semelle crantée longue durée.',
            image: '/images/shoe-boot-camel.jpg',
            gallery: ['/images/shoe-boot-camel.jpg', '/images/shoe-trail-olive.jpg'],
            colors: [
                { name: 'Camel Blé', hex: '#B98043' },
                { name: 'Noir Mat', hex: '#1C1C1B' },
            ],
            sizes: [40, 41, 42, 43, 44, 45],
            lowStockSizes: [42, 44],
            soldOutSizes: [45],
        },
        {
            slug: 'puma-junior-sprint-orange',
            name: 'Junior Sprint Air',
            brand: 'Puma',
            category: 'enfant',
            basePrice: 32500,
            originalPrice: 39000,
            material: 'Mesh renforcé & semelle EVA',
            isFeatured: 0,
            isNew: 1,
            description: 'Pensée pour suivre le rythme des plus jeunes. Légère, facile à chausser, dotée d’une semelle EVA amortissante et d’un bout renforcé pour résister aux récréations comme au sport.',
            image: '/images/shoe-runner-orange.jpg',
            gallery: ['/images/shoe-runner-orange.jpg', '/images/shoe-court-white.jpg'],
            colors: [
                { name: 'Blanc / Orange', hex: '#E14D2A' },
                { name: 'Marine / Blanc', hex: '#223A5E' },
            ],
            sizes: [30, 31, 32, 33, 34, 35, 36],
            lowStockSizes: [33],
            soldOutSizes: [],
        },
        {
            slug: 'nike-atelier-court-femme',
            name: 'Atelier Court Soft',
            brand: 'Nike',
            category: 'femme',
            basePrice: 61000,
            originalPrice: null,
            material: 'Cuir grainé doux & doublure satin',
            isFeatured: 0,
            isNew: 1,
            description: 'Une allure épurée qui passe du bureau au week-end sans effort. Cuir blanc lumineux, détails contrastés verts et semelle intérieure à mémoire de forme.',
            image: '/images/shoe-court-white.jpg',
            gallery: ['/images/shoe-court-white.jpg', '/images/hero-sneaker.jpg'],
            colors: [
                { name: 'Blanc / Sauge', hex: '#176A4D' },
                { name: 'Crème / Sable', hex: '#C7B8A1' },
            ],
            sizes: [36, 37, 38, 39, 40, 41],
            lowStockSizes: [37],
            soldOutSizes: [],
        },
        {
            slug: 'soleflow-edition-04-obsidian',
            name: 'Edition 04 Obsidian',
            brand: 'SoleFlow',
            category: 'limite',
            basePrice: 98000,
            originalPrice: null,
            material: 'Knit respirant & semelle double densité',
            isFeatured: 0,
            isNew: 1,
            description: 'Série numérotée à 250 exemplaires. Ligne furtive monochrome, structure ultralégère respirante et finition carbone au talon pour une silhouette affirmée.',
            image: '/images/shoe-knit-black.jpg',
            gallery: ['/images/shoe-knit-black.jpg', '/images/hero-sneaker.jpg'],
            colors: [{ name: 'Obsidienne', hex: '#111110' }],
            sizes: [40, 41, 42, 43, 44],
            lowStockSizes: [40, 41, 42],
            soldOutSizes: [44],
        },
    ];
    const insertProduct = db.prepare(`INSERT INTO products (slug, name, brand, description, category_id, base_price, original_price, material, is_featured, is_new, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`);
    const insertImage = db.prepare('INSERT INTO product_images (product_id, url, alt, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
    const insertVariant = db.prepare(`INSERT INTO product_variants (product_id, size, color, color_hex, sku, stock_quantity, price_override)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`);
    const insertReview = db.prepare(`INSERT INTO reviews (product_id, user_id, author_name, rating, title, comment, verified_purchase)
     VALUES (?, ?, ?, ?, ?, ?, ?)`);
    const createdProductVariants = [];
    for (let idx = 0; idx < productsData.length; idx++) {
        const p = productsData[idx];
        const catId = categoryIds.get(p.category);
        const pRes = insertProduct.run(p.slug, p.name, p.brand, p.description, catId, p.basePrice, p.originalPrice, p.material, p.isFeatured, p.isNew);
        const productId = Number(pRes.lastInsertRowid);
        p.gallery.forEach((url, imgIdx) => {
            insertImage.run(productId, url, `${p.brand} ${p.name}`, imgIdx === 0 ? 1 : 0, imgIdx);
        });
        p.colors.forEach((colorObj, cIdx) => {
            const colorCode = colorObj.name
                .replace(/[^A-Za-z]/g, '')
                .slice(0, 3)
                .toUpperCase();
            p.sizes.forEach((size) => {
                let stock = 9 + ((idx + size + cIdx * 3) % 10);
                if (cIdx === 0 && p.soldOutSizes.includes(size))
                    stock = 0;
                else if (cIdx === 0 && p.lowStockSizes.includes(size))
                    stock = 2 + (size % 3);
                const sku = `${p.brand.slice(0, 3).toUpperCase()}-${productId}-C${cIdx + 1}-${colorCode}-${size}`;
                const vRes = insertVariant.run(productId, size, colorObj.name, colorObj.hex, sku, stock);
                if (cIdx === 0) {
                    createdProductVariants.push({
                        productId,
                        variantId: Number(vRes.lastInsertRowid),
                        name: p.name,
                        brand: p.brand,
                        size,
                        color: colorObj.name,
                        sku,
                        price: p.basePrice,
                        image: p.image,
                    });
                }
            });
        });
        // Seed authentic French reviews
        insertReview.run(productId, clientId, 'Koffi Mensah', 5, 'Confort exceptionnel', `Vraiment satisfait de ma paire de ${p.name}. La pointure taille parfaitement bien et la finition est digne d'un produit haut de gamme.`, 1);
        if (idx % 2 === 0) {
            insertReview.run(productId, client2Id, 'Aïcha Touré', 4, 'Très beau rendu', 'Livraison rapide en moins de 24h à Cocody. Les matériaux sont solides et encore plus beaux en vrai.', 1);
        }
    }
    // 5. Seed Wishlist for Demo Client
    const firstProd = db.prepare('SELECT id FROM products LIMIT 2').all();
    for (const fp of firstProd) {
        db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)').run(clientId, fp.id);
    }
    // 6. Seed Sample Orders for rich Client History & Admin Analytics
    const sampleOrders = [
        {
            orderNumber: 'SF-2026-A104F2',
            userId: clientId,
            status: 'delivered',
            paymentMethod: 'mobile_money',
            paymentProvider: 'orange_money',
            paymentStatus: 'paid',
            shippingMethod: 'standard',
            variantIndices: [2, 16],
            daysAgo: 12,
        },
        {
            orderNumber: 'SF-2026-B209C1',
            userId: clientId,
            status: 'shipped',
            paymentMethod: 'card',
            paymentProvider: 'stripe',
            paymentStatus: 'paid',
            shippingMethod: 'express',
            variantIndices: [8],
            daysAgo: 3,
        },
        {
            orderNumber: 'SF-2026-C312D8',
            userId: client2Id,
            status: 'preparing',
            paymentMethod: 'mobile_money',
            paymentProvider: 'wave',
            paymentStatus: 'paid',
            shippingMethod: 'standard',
            variantIndices: [12],
            daysAgo: 1,
        },
        {
            orderNumber: 'SF-2026-D418E5',
            userId: client2Id,
            status: 'pending',
            paymentMethod: 'cod',
            paymentProvider: 'cod',
            paymentStatus: 'pending',
            shippingMethod: 'standard',
            variantIndices: [24],
            daysAgo: 0,
        },
    ];
    const snapshot = JSON.stringify({
        label: 'Domicile',
        recipientName: 'Koffi Mensah',
        phone: '+225 05 44 55 66 77',
        city: 'Abidjan',
        district: 'Cocody Riviera',
        details: 'Résidence Les Acacias, Appartement B4',
    });
    const snapshot2 = JSON.stringify({
        label: 'Domicile',
        recipientName: 'Aïcha Touré',
        phone: '+225 01 23 45 67 89',
        city: 'Abidjan',
        district: 'Marcory Zone 4',
        details: 'Rue Paul Langevin, Immeuble K, Porte 2',
    });
    for (const ord of sampleOrders) {
        const picked = ord.variantIndices
            .map((i) => createdProductVariants[i % createdProductVariants.length])
            .filter(Boolean);
        const subtotal = picked.reduce((s, v) => s + v.price, 0);
        const shipping = ord.shippingMethod === 'express' ? 5000 : subtotal >= 60000 ? 0 : 2500;
        const total = subtotal + shipping;
        const dateExpr = ord.daysAgo === 0 ? "datetime('now')" : `datetime('now', '-${ord.daysAgo} days')`;
        const oRes = db
            .prepare(`INSERT INTO orders (
           order_number, user_id, guest_email, subtotal_amount, discount_amount,
           shipping_amount, total_amount, shipping_method, status,
           payment_method, payment_provider, payment_status, payment_reference,
           shipping_address_id, shipping_snapshot_json, created_at, updated_at
         ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${dateExpr}, ${dateExpr})`)
            .run(ord.orderNumber, ord.userId, ord.userId === clientId ? 'client@soleflow.com' : 'aicha@soleflow.com', subtotal, shipping, total, ord.shippingMethod, ord.status, ord.paymentMethod, ord.paymentProvider, ord.paymentStatus, `PAY-${ord.orderNumber.slice(-6)}`, ord.userId === clientId ? defaultAddrId : null, ord.userId === clientId ? snapshot : snapshot2);
        const orderId = Number(oRes.lastInsertRowid);
        const insItem = db.prepare(`INSERT INTO order_items (
         order_id, product_id, variant_id, product_name, brand, size, color, sku, image_url, quantity, unit_price
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`);
        for (const v of picked) {
            insItem.run(orderId, v.productId, v.variantId, v.name, v.brand, v.size, v.color, v.sku, v.image, v.price);
        }
    }
    // 7. Seed initial notifications
    const adminRow = db.prepare("SELECT id FROM users WHERE email = 'admin@soleflow.com'").get();
    db.prepare(`INSERT INTO notifications (user_id, type, title, message, link, is_read)
     VALUES (?, 'order', 'Commande SF-2026-B209C1 expédiée', 'Votre colis est en cours de livraison express vers Cocody Riviera.', '/compte', 0)`).run(clientId);
    db.prepare(`INSERT INTO notifications (user_id, type, title, message, link, is_read)
     VALUES (?, 'promo', 'Offre VIP disponible', 'Profitez de -15% avec le code BIENVENUE15 dès 45 000 FCFA.', '/catalogue?onSale=true', 0)`).run(clientId);
    if (adminRow) {
        db.prepare(`INSERT INTO notifications (user_id, type, title, message, link, is_read)
       VALUES (?, 'system', 'Alertes de stock actives', 'Certaines pointures populaires sont à 5 unités ou moins. Vérifiez le back-office.', '/admin', 0)`).run(adminRow.id);
    }
}
//# sourceMappingURL=seed.js.map