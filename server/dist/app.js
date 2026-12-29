import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { errorHandler, notFoundHandler } from './lib/errors.js';
import { addressesRouter, authRouter } from './routes/auth.js';
import { categoriesRouter, productsRouter } from './routes/products.js';
import { cartRouter } from './routes/cart.js';
import { wishlistRouter } from './routes/wishlist.js';
import { ordersRouter, paymentsRouter, promosRouter } from './routes/orders.js';
import { adminRouter, uploadsDir } from './routes/admin.js';
import { notificationsRouter } from './routes/notifications.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export function createApp() {
    const app = express();
    app.use(helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
    }));
    app.use(cors({
        origin: config.corsOrigin === '*' ? true : [config.corsOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173'],
        credentials: true,
    }));
    app.use(express.json({ limit: '6mb' }));
    // Lightweight structured request logging outside tests
    if (config.nodeEnv !== 'test') {
        app.use((req, res, next) => {
            const start = Date.now();
            res.on('finish', () => {
                if (req.path.startsWith('/api/')) {
                    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
                }
            });
            next();
        });
    }
    // Rate limiting on auth endpoints
    const authLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 120,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Trop de requêtes, veuillez réessayer plus tard.' },
    });
    app.get('/api/v1/health', (_req, res) => {
        res.json({
            status: 'ok',
            service: 'soleflow-api',
            version: '1.0.0',
            timestamp: new Date().toISOString(),
        });
    });
    app.use('/api/v1/auth', authLimiter, authRouter);
    app.use('/api/v1/addresses', addressesRouter);
    app.use('/api/v1/categories', categoriesRouter);
    app.use('/api/v1/products', productsRouter);
    app.use('/api/v1/cart', cartRouter);
    app.use('/api/v1/wishlist', wishlistRouter);
    app.use('/api/v1/promos', promosRouter);
    app.use('/api/v1/orders', ordersRouter);
    app.use('/api/v1/payments', paymentsRouter);
    app.use('/api/v1/notifications', notificationsRouter);
    app.use('/api/v1/admin', adminRouter);
    if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
    }
    app.use('/uploads', express.static(uploadsDir));
    // Serve built frontend in production
    const clientDist = path.resolve(__dirname, '..', '..', 'client', 'dist');
    if (fs.existsSync(clientDist)) {
        app.use(express.static(clientDist));
        app.get('/{*splat}', (req, res, next) => {
            if (req.path.startsWith('/api/')) {
                next();
                return;
            }
            res.sendFile(path.join(clientDist, 'index.html'));
        });
    }
    app.use('/api', notFoundHandler);
    app.use(errorHandler);
    return app;
}
//# sourceMappingURL=app.js.map