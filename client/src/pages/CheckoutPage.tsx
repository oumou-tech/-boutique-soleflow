import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Smartphone,
  Tag,
  Truck,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../lib/format';
import type { Address, Order } from '../types';

export function CheckoutPage() {
  const { user, cart, clearCart, refreshCart, toast } = useStore();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new');
  const [shippingMethod, setShippingMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<'mobile_money' | 'card' | 'cod'>(
    'mobile_money'
  );
  const [mobileProvider, setMobileProvider] = useState<'orange_money' | 'mtn_momo' | 'wave'>(
    'orange_money'
  );
  const [paymentPhone, setPaymentPhone] = useState(user?.phone || '+225 07 00 00 00 00');
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');

  // New address form
  const [addrForm, setAddrForm] = useState({
    label: 'Domicile',
    recipientName: user?.name || '',
    phone: user?.phone || '',
    city: 'Abidjan',
    district: '',
    details: '',
  });

  // Promo code
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discount: number;
    freeShipping: boolean;
    description: string;
  } | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  // Submission & confirmation
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [webhookSig, setWebhookSig] = useState<string | null>(null);
  const [confirmingPay, setConfirmingPay] = useState(false);

  useEffect(() => {
    if (!user) return;
    setAddrForm((f) => ({
      ...f,
      recipientName: f.recipientName || user.name,
      phone: f.phone || user.phone || '',
    }));
    apiRequest<{ addresses: Address[] }>('/addresses')
      .then((res) => {
        setAddresses(res.addresses);
        const def = res.addresses.find((a) => a.isDefault) || res.addresses[0];
        if (def) setSelectedAddressId(def.id);
      })
      .catch(() => {});
  }, [user]);

  const rawShipping =
    shippingMethod === 'express'
      ? 5000
      : cart.subtotal >= cart.freeShippingThreshold
        ? 0
        : 2500;
  const effectiveShipping = appliedPromo?.freeShipping ? 0 : rawShipping;
  const discountAmount = appliedPromo?.freeShipping ? 0 : appliedPromo?.discount || 0;
  const totalAmount = Math.max(0, cart.subtotal - discountAmount + effectiveShipping);

  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    setPromoLoading(true);
    try {
      const res = await apiRequest<{
        code: string;
        discount: number;
        freeShipping: boolean;
        description: string;
      }>('/promos/validate', {
        method: 'POST',
        body: JSON.stringify({ code: promoInput.trim(), subtotal: cart.subtotal }),
      });
      setAppliedPromo(res);
      toast(`Code ${res.code} appliqué !`);
    } catch (err) {
      setAppliedPromo(null);
      toast(err instanceof Error ? err.message : 'Code promo invalide', 'error');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.items.length === 0) return;

    setSubmitting(true);
    try {
      const provider =
        paymentMethod === 'mobile_money'
          ? mobileProvider
          : paymentMethod === 'card'
            ? 'stripe'
            : 'cod';

      const payload: Record<string, unknown> = {
        shippingMethod,
        paymentMethod,
        paymentProvider: provider,
        promoCode: appliedPromo?.code || null,
        notes: notes.trim() || undefined,
      };

      if (user && selectedAddressId !== 'new') {
        payload.shippingAddressId = selectedAddressId;
      } else {
        payload.shippingAddress = addrForm;
      }
      if (!user) {
        payload.guestEmail = guestEmail.trim() || undefined;
        payload.items = cart.items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        }));
      }

      const orderRes = await apiRequest<{ order: Order }>('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const payRes = await apiRequest<{
        payment: {
          reference: string;
          message: string;
          demoWebhookSignature?: string;
        };
      }>('/payments/initiate', {
        method: 'POST',
        body: JSON.stringify({
          orderId: orderRes.order.id,
          provider,
          phone: paymentPhone,
        }),
      });

      setConfirmedOrder(orderRes.order);
      setWebhookSig(payRes.payment.demoWebhookSignature || null);
      if (!user) await clearCart();
      else await refreshCart();
      toast('Commande créée avec succès !');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Impossible de valider la commande', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const simulatePaymentConfirmation = async () => {
    if (!confirmedOrder || !confirmedOrder.paymentReference) return;
    setConfirmingPay(true);
    try {
      const res = await apiRequest<{ order: Order }>('/payments/webhook', {
        method: 'POST',
        headers: webhookSig ? { 'x-soleflow-signature': webhookSig } : {},
        body: JSON.stringify({
          reference: confirmedOrder.paymentReference,
          status: 'paid',
          provider: confirmedOrder.paymentProvider || undefined,
        }),
      });
      setConfirmedOrder(res.order);
      toast('Paiement confirmé via webhook sécurisé !');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur confirmation', 'error');
    } finally {
      setConfirmingPay(false);
    }
  };

  if (confirmedOrder) {
    const isPaid = confirmedOrder.paymentStatus === 'paid';
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-[#E5E2DB] p-8 sm:p-10 text-center space-y-5 shadow-sm">
          <div
            className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
              isPaid ? 'bg-emerald-100 text-[#176A4D]' : 'bg-orange-100 text-[#E14D2A]'
            }`}
          >
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest font-bold text-[#E14D2A] mb-1">
              Commande enregistrée
            </p>
            <h1 className="font-display font-bold text-3xl">
              Merci pour votre commande !
            </h1>
            <p className="text-sm text-[#62605A] mt-2">
              Référence :{' '}
              <strong className="font-mono text-[#111110]">{confirmedOrder.orderNumber}</strong>
            </p>
          </div>

          <div className="rounded-2xl bg-[#F8F7F4] border border-[#E5E2DB] p-4 text-left space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#62605A]">Statut paiement</span>
              <span
                className={`font-semibold ${
                  isPaid ? 'text-[#176A4D]' : 'text-amber-700'
                }`}
              >
                {isPaid
                  ? 'Payé ✓'
                  : confirmedOrder.paymentMethod === 'cod'
                    ? 'À régler à la livraison'
                    : 'En attente de confirmation'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#62605A]">Montant total</span>
              <span className="font-display font-bold tabular-nums">
                {formatPrice(confirmedOrder.totalAmount)}
              </span>
            </div>
            {confirmedOrder.shippingAddress && (
              <div className="flex justify-between gap-4 pt-2 border-t border-[#E5E2DB]">
                <span className="text-[#62605A] shrink-0">Livraison</span>
                <span className="text-right font-medium">
                  {confirmedOrder.shippingAddress.recipientName} —{' '}
                  {confirmedOrder.shippingAddress.district}, {confirmedOrder.shippingAddress.city}
                </span>
              </div>
            )}
          </div>

          {!isPaid && confirmedOrder.paymentMethod !== 'cod' && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-left space-y-3">
              <p className="text-xs text-amber-900 leading-relaxed">
                <strong>Mode démonstration :</strong> cliquez ci-dessous pour simuler la
                confirmation asynchrone (webhook signé HMAC) de votre paiement{' '}
                <strong>{(confirmedOrder.paymentProvider || '').toUpperCase()}</strong>.
              </p>
              <button
                type="button"
                disabled={confirmingPay}
                onClick={simulatePaymentConfirmation}
                className="w-full py-2.5 px-4 rounded-full bg-[#176A4D] text-white text-sm font-semibold hover:bg-[#12553E] transition-colors cursor-pointer disabled:opacity-50"
              >
                {confirmingPay ? 'Confirmation...' : 'Simuler la confirmation du paiement'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            {user && (
              <Link
                to="/compte"
                className="px-6 py-3 rounded-full bg-[#111110] text-white text-sm font-semibold hover:bg-[#E14D2A] transition-colors"
              >
                Suivre ma commande
              </Link>
            )}
            <Link
              to="/catalogue"
              className="px-6 py-3 rounded-full bg-white border border-[#E5E2DB] text-[#111110] text-sm font-semibold hover:border-[#111110] transition-colors"
            >
              Continuer mes achats
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display font-bold text-3xl mb-3">Votre panier est vide</h1>
        <p className="text-sm text-[#62605A] mb-6">
          Ajoutez une paire avant de passer à la commande.
        </p>
        <Link
          to="/catalogue"
          className="inline-flex px-6 py-3 rounded-full bg-[#111110] text-white font-semibold text-sm hover:bg-[#E14D2A] transition-colors"
        >
          Parcourir le catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
          Tunnel de commande sécurisé
        </p>
        <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
          Finaliser ma commande
        </h1>
      </div>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Steps */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Delivery Address */}
          <section className="bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-[#111110] text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#E14D2A]" />
                Adresse de livraison
              </h2>
            </div>

            {user && addresses.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      selectedAddressId === addr.id
                        ? 'border-[#E14D2A] bg-[#E14D2A]/5 ring-1 ring-[#E14D2A]'
                        : 'border-[#E5E2DB] hover:border-[#111110]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-display font-bold text-sm">{addr.label}</span>
                      {addr.isDefault && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F1EFEA] text-[#62605A]">
                          Défaut
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#111110]">{addr.recipientName}</p>
                    <p className="text-xs text-[#62605A] mt-0.5">
                      {addr.district}, {addr.city}
                    </p>
                    <p className="text-xs text-[#62605A]">{addr.details}</p>
                    <p className="text-xs text-[#62605A] mt-1">{addr.phone}</p>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedAddressId('new')}
                  className={`p-4 rounded-2xl border border-dashed text-sm font-semibold flex items-center justify-center transition-colors cursor-pointer ${
                    selectedAddressId === 'new'
                      ? 'border-[#E14D2A] bg-[#E14D2A]/5 text-[#E14D2A]'
                      : 'border-[#CFCBC2] text-[#62605A] hover:border-[#111110]'
                  }`}
                >
                  + Nouvelle adresse
                </button>
              </div>
            )}

            {(!user || selectedAddressId === 'new') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                {!user && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold mb-1">Email de confirmation</label>
                    <input
                      required
                      type="email"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      placeholder="vous@exemple.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1">Nom complet</label>
                  <input
                    required
                    value={addrForm.recipientName}
                    onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })}
                    placeholder="Koffi Mensah"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Téléphone</label>
                  <input
                    required
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                    placeholder="+225 07 00 00 00 00"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Ville</label>
                  <input
                    required
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    placeholder="Abidjan"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Quartier / Commune</label>
                  <input
                    required
                    value={addrForm.district}
                    onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })}
                    placeholder="Cocody Riviera"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    Adresse précise / Repère
                  </label>
                  <input
                    required
                    value={addrForm.details}
                    onChange={(e) => setAddrForm({ ...addrForm, details: e.target.value })}
                    placeholder="Rue, immeuble, appartement, point de repère..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Step 2: Shipping Method */}
          <section className="bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-[#111110] text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#E14D2A]" />
                Mode de livraison
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShippingMethod('standard')}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  shippingMethod === 'standard'
                    ? 'border-[#E14D2A] bg-[#E14D2A]/5 ring-1 ring-[#E14D2A]'
                    : 'border-[#E5E2DB] hover:border-[#111110]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">Standard (24–48h)</span>
                  <span className="font-display font-bold text-sm tabular-nums text-[#176A4D]">
                    {cart.subtotal >= cart.freeShippingThreshold ? 'Offerte' : formatPrice(2500)}
                  </span>
                </div>
                <p className="text-xs text-[#62605A] mt-1">
                  Livraison à domicile avec suivi par SMS.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setShippingMethod('express')}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  shippingMethod === 'express'
                    ? 'border-[#E14D2A] bg-[#E14D2A]/5 ring-1 ring-[#E14D2A]'
                    : 'border-[#E5E2DB] hover:border-[#111110]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-sm">Express (même jour)</span>
                  <span className="font-display font-bold text-sm tabular-nums">
                    {formatPrice(5000)}
                  </span>
                </div>
                <p className="text-xs text-[#62605A] mt-1">
                  Coursier prioritaire en moins de 4 heures.
                </p>
              </button>
            </div>
          </section>

          {/* Step 3: Payment */}
          <section className="bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-[#111110] text-white text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h2 className="font-display font-bold text-lg flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#E14D2A]" />
                Paiement sécurisé
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: 'mobile_money', label: 'Mobile Money', icon: Smartphone },
                { id: 'card', label: 'Carte bancaire', icon: CreditCard },
                { id: 'cod', label: 'À la livraison', icon: Wallet },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id as 'mobile_money' | 'card' | 'cod')}
                    className={`p-3.5 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? 'border-[#111110] bg-[#111110] text-white'
                        : 'border-[#E5E2DB] bg-[#F8F7F4] text-[#111110] hover:border-[#111110]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'mobile_money' && (
              <div className="rounded-2xl bg-[#F8F7F4] border border-[#E5E2DB] p-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'orange_money', label: 'Orange Money' },
                    { id: 'mtn_momo', label: 'MTN MoMo' },
                    { id: 'wave', label: 'Wave' },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() =>
                        setMobileProvider(op.id as 'orange_money' | 'mtn_momo' | 'wave')
                      }
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                        mobileProvider === op.id
                          ? 'bg-[#E14D2A] text-white border-[#E14D2A]'
                          : 'bg-white border-[#E5E2DB] text-[#111110]'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>
                <input
                  type="tel"
                  value={paymentPhone}
                  onChange={(e) => setPaymentPhone(e.target.value)}
                  placeholder="Numéro Mobile Money"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                />
              </div>
            )}

            {paymentMethod === 'card' && (
              <p className="text-xs text-[#62605A] bg-[#F8F7F4] border border-[#E5E2DB] rounded-2xl p-4">
                Vous serez redirigé vers la passerelle sécurisée (Stripe / Visa / Mastercard) après
                validation de la commande.
              </p>
            )}

            {paymentMethod === 'cod' && (
              <p className="text-xs text-[#62605A] bg-[#F8F7F4] border border-[#E5E2DB] rounded-2xl p-4">
                Réglez en espèces ou par Mobile Money directement au livreur après vérification de
                votre paire.
              </p>
            )}

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instructions pour le livreur (optionnel)..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
            />
          </section>
        </div>

        {/* Right Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-5">
            <h2 className="font-display font-bold text-lg">
              Récapitulatif ({cart.itemCount} article{cart.itemCount > 1 ? 's' : ''})
            </h2>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <div key={item.variantId} className="flex items-center gap-3">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-14 h-14 rounded-xl object-cover bg-[#F1EFEA] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-semibold text-sm truncate">{item.name}</p>
                    <p className="text-xs text-[#62605A]">
                      EU {item.size} · {item.color} · Qté {item.quantity}
                    </p>
                  </div>
                  <span className="font-display font-semibold text-sm tabular-nums whitespace-nowrap">
                    {formatPrice(item.lineTotal)}
                  </span>
                </div>
              ))}
            </div>

            {/* Promo Code */}
            <div className="pt-3 border-t border-[#EFECE6] space-y-2">
              <label className="text-xs font-semibold flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#E14D2A]" />
                Code promo
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="SOLE10, BIENVENUE15..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm uppercase focus:outline-none focus:border-[#111110]"
                />
                <button
                  type="button"
                  disabled={promoLoading}
                  onClick={handleApplyPromo}
                  className="px-4 py-2 rounded-xl bg-[#111110] text-white text-xs font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
                >
                  Appliquer
                </button>
              </div>
              {appliedPromo && (
                <p className="text-xs text-[#176A4D] font-medium">
                  ✓ {appliedPromo.code} — {appliedPromo.description}
                </p>
              )}
            </div>

            {/* Totals */}
            <div className="pt-4 border-t border-[#EFECE6] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#62605A]">Sous-total</span>
                <span className="tabular-nums font-medium">{formatPrice(cart.subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#176A4D]">
                  <span>Réduction ({appliedPromo?.code})</span>
                  <span className="tabular-nums font-medium">-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#62605A]">Livraison</span>
                <span className="tabular-nums font-medium">
                  {effectiveShipping === 0 ? (
                    <span className="text-[#176A4D]">Offerte</span>
                  ) : (
                    formatPrice(effectiveShipping)
                  )}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#E5E2DB] items-baseline">
                <span className="font-display font-bold text-base">Total TTC</span>
                <span className="font-display font-bold text-2xl tabular-nums">
                  {formatPrice(totalAmount)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-full bg-[#E14D2A] text-white font-semibold text-sm hover:bg-[#C83E1E] transition-colors cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {submitting ? 'Validation en cours...' : `Valider la commande · ${formatPrice(totalAmount)}`}
            </button>

            <p className="text-[11px] text-[#78756E] flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#176A4D]" />
              Stock vérifié atomiquement pour éviter toute survente
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
