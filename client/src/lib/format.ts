import type { OrderStatus } from '../types';

export function formatPrice(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

export function formatDate(iso: string): string {
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; stepIndex: number }
> = {
  pending: {
    label: 'En attente',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    stepIndex: 0,
  },
  paid: {
    label: 'Payée',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    stepIndex: 1,
  },
  preparing: {
    label: 'Préparée',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    stepIndex: 2,
  },
  shipped: {
    label: 'En livraison',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    stepIndex: 3,
  },
  delivered: {
    label: 'Livrée',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    stepIndex: 4,
  },
  cancelled: {
    label: 'Annulée',
    badgeClass: 'bg-stone-100 text-stone-600 border-stone-200',
    stepIndex: -1,
  },
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  card: 'Carte bancaire',
  mobile_money: 'Mobile Money',
  cod: 'Paiement à la livraison',
  stripe: 'Carte (Stripe)',
  orange_money: 'Orange Money',
  mtn_momo: 'MTN MoMo',
  wave: 'Wave',
  cinetpay: 'CinetPay',
};

export interface SizeRow {
  eu: number;
  uk: number;
  usMen: number;
  usWomen: number;
  cm: number;
}

export const SIZE_GUIDE_TABLE: SizeRow[] = [
  { eu: 36, uk: 3.5, usMen: 4, usWomen: 5.5, cm: 22.5 },
  { eu: 37, uk: 4, usMen: 4.5, usWomen: 6, cm: 23.0 },
  { eu: 38, uk: 5, usMen: 5.5, usWomen: 7, cm: 24.0 },
  { eu: 39, uk: 6, usMen: 6.5, usWomen: 8, cm: 24.5 },
  { eu: 40, uk: 6.5, usMen: 7, usWomen: 8.5, cm: 25.0 },
  { eu: 41, uk: 7.5, usMen: 8, usWomen: 9.5, cm: 26.0 },
  { eu: 42, uk: 8, usMen: 8.5, usWomen: 10, cm: 26.5 },
  { eu: 43, uk: 9, usMen: 9.5, usWomen: 11, cm: 27.5 },
  { eu: 44, uk: 9.5, usMen: 10, usWomen: 11.5, cm: 28.0 },
  { eu: 45, uk: 10.5, usMen: 11, usWomen: 12.5, cm: 29.0 },
];

export function discountPercent(basePrice: number, originalPrice: number | null): number {
  if (!originalPrice || originalPrice <= basePrice) return 0;
  return Math.round(((originalPrice - basePrice) / originalPrice) * 100);
}
