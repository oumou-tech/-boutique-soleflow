import { z } from 'zod';
export const registerSchema = z.object({
    name: z.string().trim().min(2, 'Nom trop court').max(100),
    email: z.string().trim().email('Adresse email invalide').toLowerCase(),
    phone: z.string().trim().min(6).max(30).optional().or(z.literal('')),
    password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères').max(128),
    defaultSize: z.number().min(25).max(50).optional().nullable(),
});
export const loginSchema = z.object({
    email: z.string().trim().email('Adresse email invalide').toLowerCase(),
    password: z.string().min(1, 'Mot de passe requis'),
});
export const refreshSchema = z.object({
    refreshToken: z.string().min(10),
});
export const updateProfileSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    defaultSize: z.number().min(25).max(50).optional().nullable(),
});
export const addressSchema = z.object({
    label: z.string().trim().min(1).max(40).default('Domicile'),
    recipientName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(6).max(30),
    city: z.string().trim().min(2).max(80),
    district: z.string().trim().min(2).max(80),
    details: z.string().trim().min(3).max(250),
    isDefault: z.boolean().optional(),
});
export const cartItemSchema = z.object({
    variantId: z.number().int().positive(),
    quantity: z.number().int().min(1).max(20),
});
export const updateCartItemSchema = z.object({
    quantity: z.number().int().min(1).max(20),
});
export const reviewSchema = z.object({
    rating: z.number().int().min(1).max(5),
    title: z.string().trim().max(120).optional(),
    comment: z.string().trim().min(5, 'Votre avis doit contenir au moins 5 caractères').max(1000),
});
export const validatePromoSchema = z.object({
    code: z.string().trim().min(2).max(40),
    subtotal: z.number().int().min(0),
});
export const createOrderSchema = z.object({
    shippingAddressId: z.number().int().positive().optional(),
    shippingAddress: addressSchema.optional(),
    guestEmail: z.string().trim().email().optional(),
    shippingMethod: z.enum(['standard', 'express']).default('standard'),
    paymentMethod: z.enum(['card', 'mobile_money', 'cod']),
    paymentProvider: z.string().trim().max(50).optional(),
    promoCode: z.string().trim().max(40).optional().nullable(),
    notes: z.string().trim().max(400).optional(),
    items: z
        .array(z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(20),
    }))
        .optional(),
});
export const paymentInitiateSchema = z.object({
    orderId: z.number().int().positive(),
    provider: z.enum(['stripe', 'orange_money', 'mtn_momo', 'wave', 'cinetpay', 'cod']).optional(),
    phone: z.string().trim().max(30).optional(),
});
export const paymentWebhookSchema = z.object({
    reference: z.string().min(4),
    status: z.enum(['paid', 'failed']),
    provider: z.string().optional(),
});
export const adminCreateProductSchema = z.object({
    name: z.string().trim().min(2).max(120),
    brand: z.string().trim().min(2).max(60),
    description: z.string().trim().min(10).max(2000),
    categoryId: z.number().int().positive(),
    basePrice: z.number().int().positive(),
    originalPrice: z.number().int().positive().nullable().optional(),
    material: z.string().trim().max(100).optional(),
    isFeatured: z.boolean().optional(),
    isNew: z.boolean().optional(),
    isActive: z.boolean().optional(),
    imageUrl: z.string().trim().min(1).max(400).optional(),
    variants: z
        .array(z.object({
        size: z.number().min(25).max(50),
        color: z.string().trim().min(1).max(40),
        colorHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default('#111110'),
        stockQuantity: z.number().int().min(0).max(10000),
        priceOverride: z.number().int().positive().nullable().optional(),
    }))
        .optional(),
});
export const adminUpdateProductSchema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    brand: z.string().trim().min(2).max(60).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    categoryId: z.number().int().positive().optional(),
    basePrice: z.number().int().positive().optional(),
    originalPrice: z.number().int().positive().nullable().optional(),
    material: z.string().trim().max(100).optional(),
    isFeatured: z.boolean().optional(),
    isNew: z.boolean().optional(),
    isActive: z.boolean().optional(),
    imageUrl: z.string().trim().min(1).max(400).optional(),
});
export const adminCreateVariantSchema = z.object({
    size: z.number().min(25).max(50),
    color: z.string().trim().min(1).max(40),
    colorHex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default('#111110'),
    stockQuantity: z.number().int().min(0).max(10000),
    priceOverride: z.number().int().positive().nullable().optional(),
});
export const adminUpdateStockSchema = z.object({
    stockQuantity: z.number().int().min(0).max(10000),
});
export const adminUpdateOrderStatusSchema = z.object({
    status: z.enum(['pending', 'paid', 'preparing', 'shipped', 'delivered', 'cancelled']),
});
export const adminPromoSchema = z.object({
    code: z
        .string()
        .trim()
        .min(3, 'Le code doit contenir au moins 3 caractères')
        .max(30)
        .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_-]/g, '')),
    type: z.enum(['percent', 'fixed', 'freeship']),
    value: z.number().int().min(0).max(500000).default(0),
    minOrderAmount: z.number().int().min(0).max(5000000).default(0),
    description: z.string().trim().max(200).optional().nullable(),
    isActive: z.boolean().default(true),
    expiresAt: z.string().trim().optional().nullable(),
});
export const adminUploadImageSchema = z.object({
    filename: z.string().trim().min(1).max(160),
    dataUrl: z
        .string()
        .regex(/^data:image\/(png|jpeg|jpg|webp);base64,/, 'Format image non supporté (PNG, JPEG ou WebP uniquement)'),
});
//# sourceMappingURL=validation.js.map