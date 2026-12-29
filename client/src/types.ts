export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'client' | 'admin';
  defaultSize: number | null;
  createdAt: string;
}

export interface Address {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  city: string;
  district: string;
  details: string;
  isDefault: boolean;
  createdAt?: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  productCount: number;
}

export interface ProductVariant {
  id: number;
  size: number;
  color: string;
  colorHex: string;
  sku: string;
  stockQuantity: number;
  priceOverride: number | null;
  effectivePrice: number;
}

export interface ProductImage {
  id: number;
  url: string;
  alt: string;
  isPrimary: boolean;
  variantId: number | null;
}

export interface Review {
  id: number;
  authorName: string;
  rating: number;
  title: string | null;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  brand: string;
  description: string;
  categoryId: number;
  categorySlug?: string;
  categoryName?: string;
  basePrice: number;
  originalPrice: number | null;
  material: string | null;
  isFeatured: boolean;
  isNew: boolean;
  isActive: boolean;
  createdAt: string;
  primaryImage: string;
  images: ProductImage[];
  variants: ProductVariant[];
  totalStock: number;
  availableSizes: number[];
  colors: Array<{ name: string; hex: string }>;
  rating: number;
  reviewCount: number;
  inWishlist?: boolean;
  reviews?: Review[];
}

export interface CartItem {
  id: number;
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  brand: string;
  size: number;
  color: string;
  colorHex: string;
  sku: string;
  stockQuantity: number;
  unitPrice: number;
  originalPrice: number | null;
  quantity: number;
  lineTotal: number;
  imageUrl: string;
}

export interface CartState {
  items: CartItem[];
  subtotal: number;
  itemCount: number;
  freeShippingThreshold: number;
  freeShippingRemaining: number;
}

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  id: number;
  productId: number | null;
  variantId: number | null;
  productName: string;
  brand: string;
  size: number;
  color: string;
  sku: string;
  imageUrl: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  guestEmail: string | null;
  subtotalAmount: number;
  discountAmount: number;
  shippingAmount: number;
  totalAmount: number;
  promoCode: string | null;
  shippingMethod: 'standard' | 'express';
  status: OrderStatus;
  paymentMethod: 'card' | 'mobile_money' | 'cod';
  paymentProvider: string | null;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  paymentReference: string | null;
  shippingAddress: {
    label?: string;
    recipientName: string;
    phone: string;
    city: string;
    district: string;
    details: string;
  } | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface AdminAnalytics {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    averageOrderValue: number;
    pendingOrders: number;
    deliveredOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
  };
  lowStockAlerts: Array<{
    variantId: number;
    productId: number;
    productName: string;
    brand: string;
    sku: string;
    size: number;
    color: string;
    stockQuantity: number;
  }>;
  topProducts: Array<{
    productId: number;
    productName: string;
    brand: string;
    unitsSold: number;
    revenue: number;
    imageUrl: string;
  }>;
  salesByCategory: Array<{
    categoryName: string;
    revenue: number;
    units: number;
  }>;
  ordersByStatus: Array<{
    status: OrderStatus;
    count: number;
  }>;
  recentOrders: Order[];
}

export interface PromoCode {
  id: number;
  code: string;
  type: 'percent' | 'fixed' | 'freeship';
  value: number;
  minOrderAmount: number;
  description: string;
  isActive: boolean;
  expiresAt: string | null;
}

export interface AppNotification {
  id: number;
  type: 'order' | 'payment' | 'promo' | 'system';
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}
