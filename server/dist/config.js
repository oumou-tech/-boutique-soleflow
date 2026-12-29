import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
export const config = {
    port: Number(process.env.PORT || 4000),
    nodeEnv: process.env.NODE_ENV || 'development',
    dbPath: process.env.DATABASE_PATH
        ? path.resolve(process.env.DATABASE_PATH)
        : path.join(rootDir, 'data', 'soleflow.sqlite'),
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'soleflow-dev-access-secret-change-in-prod',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'soleflow-dev-refresh-secret-change-in-prod',
    jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '2h',
    jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '14d',
    webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || 'soleflow-webhook-hmac-secret-dev',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    freeShippingThreshold: 60000, // 60 000 FCFA
    standardShippingFee: 2500,
    expressShippingFee: 5000,
};
//# sourceMappingURL=config.js.map