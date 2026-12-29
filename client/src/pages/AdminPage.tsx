import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Box,
  ClipboardList,
  DollarSign,
  Download,
  Edit3,
  Plus,
  Printer,
  ShoppingBag,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, getAccessToken } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatDate, formatPrice, ORDER_STATUS_META } from '../lib/format';
import type { AdminAnalytics, Category, Order, OrderStatus, Product, PromoCode } from '../types';

const IMAGE_CHOICES = [
  { label: 'Aero Terracotta', url: '/images/hero-sneaker.jpg' },
  { label: 'Runner Orange', url: '/images/shoe-runner-orange.jpg' },
  { label: 'Court Blanc', url: '/images/shoe-court-white.jpg' },
  { label: 'Trail Olive', url: '/images/shoe-trail-olive.jpg' },
  { label: 'Retro Marine', url: '/images/shoe-retro-navy.jpg' },
  { label: 'Knit Noir', url: '/images/shoe-knit-black.jpg' },
  { label: 'Boot Camel', url: '/images/shoe-boot-camel.jpg' },
];

type ProductFormState = {
  name: string;
  brand: string;
  description: string;
  categoryId: number;
  basePrice: number;
  originalPrice: string;
  material: string;
  imageUrl: string;
  isNew: boolean;
  isFeatured: boolean;
  isActive: boolean;
};

const emptyProductForm = (categoryId = 1): ProductFormState => ({
  name: '',
  brand: 'Nike',
  description: '',
  categoryId,
  basePrice: 65000,
  originalPrice: '',
  material: 'Mesh & cuir synthétique',
  imageUrl: '/images/shoe-runner-orange.jpg',
  isNew: true,
  isFeatured: false,
  isActive: true,
});

export function AdminPage() {
  const { user, toast } = useStore();
  const [tab, setTab] = useState<'analytics' | 'catalog' | 'orders' | 'promos'>('analytics');
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});
  const [expandedProductId, setExpandedProductId] = useState<number | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Create / Edit Product Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [prodForm, setProdForm] = useState<ProductFormState>(emptyProductForm(1));
  const [uploadingImage, setUploadingImage] = useState(false);

  // Add Variant Form per product
  const [variantDraft, setVariantDraft] = useState<{
    size: string;
    color: string;
    colorHex: string;
    stockQuantity: string;
  }>({ size: '42', color: 'Noir', colorHex: '#111110', stockQuantity: '10' });

  // Promo Form
  const [promoForm, setPromoForm] = useState({
    code: '',
    type: 'percent' as 'percent' | 'fixed' | 'freeship',
    value: '10',
    minOrderAmount: '25000',
    description: '',
  });

  const loadData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [anRes, prRes, catRes, ordRes, promoRes] = await Promise.all([
        apiRequest<AdminAnalytics>('/admin/analytics'),
        apiRequest<{ products: Product[] }>('/admin/products'),
        apiRequest<{ categories: Category[] }>('/categories'),
        apiRequest<{ orders: Order[] }>(`/admin/orders?status=${statusFilter}`),
        apiRequest<{ promos: PromoCode[] }>('/admin/promos'),
      ]);
      setAnalytics(anRes);
      setProducts(prRes.products);
      setCategories(catRes.categories);
      setOrders(ordRes.orders);
      setPromos(promoRes.promos);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur chargement admin', 'error');
    }
  }, [user, statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingProductId(null);
    setProdForm(emptyProductForm(categories[0]?.id || 1));
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProductId(product.id);
    setProdForm({
      name: product.name,
      brand: product.brand,
      description: product.description,
      categoryId: product.categoryId,
      basePrice: product.basePrice,
      originalPrice: product.originalPrice ? String(product.originalPrice) : '',
      material: product.material || '',
      imageUrl: product.primaryImage,
      isNew: product.isNew,
      isFeatured: product.isFeatured,
      isActive: product.isActive,
    });
    setModalOpen(true);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast('Image trop lourde (max 4 Mo)', 'error');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Lecture fichier impossible'));
        reader.readAsDataURL(file);
      });
      const res = await apiRequest<{ url: string }>('/admin/upload', {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      setProdForm((p) => ({ ...p, imageUrl: res.url }));
      toast('Image téléversée avec succès !');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur upload image', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: prodForm.name,
      brand: prodForm.brand,
      description: prodForm.description,
      categoryId: Number(prodForm.categoryId),
      basePrice: Number(prodForm.basePrice),
      originalPrice: prodForm.originalPrice ? Number(prodForm.originalPrice) : null,
      material: prodForm.material || undefined,
      imageUrl: prodForm.imageUrl,
      isNew: prodForm.isNew,
      isFeatured: prodForm.isFeatured,
      isActive: prodForm.isActive,
    };

    try {
      if (editingProductId) {
        await apiRequest(`/admin/products/${editingProductId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast('Produit mis à jour !');
      } else {
        await apiRequest('/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast('Produit créé avec succès !');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur sauvegarde produit', 'error');
    }
  };

  const handleUpdateStock = async (variantId: number, value: string) => {
    const qty = Number(value);
    if (!Number.isFinite(qty) || qty < 0) return;
    try {
      await apiRequest(`/admin/variants/${variantId}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ stockQuantity: Math.round(qty) }),
      });
      toast('Stock mis à jour !');
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur stock', 'error');
    }
  };

  const handleAddVariant = async (productId: number) => {
    try {
      await apiRequest(`/admin/products/${productId}/variants`, {
        method: 'POST',
        body: JSON.stringify({
          size: Number(variantDraft.size),
          color: variantDraft.color.trim(),
          colorHex: variantDraft.colorHex,
          stockQuantity: Number(variantDraft.stockQuantity),
        }),
      });
      toast('Variante ajoutée !');
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur ajout variante', 'error');
    }
  };

  const handleDeleteVariant = async (variantId: number) => {
    try {
      await apiRequest(`/admin/variants/${variantId}`, { method: 'DELETE' });
      toast('Variante supprimée', 'info');
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur suppression variante', 'error');
    }
  };

  const handleOrderStatus = async (orderId: number, status: OrderStatus) => {
    try {
      const res = await apiRequest<{ order: Order }>(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      toast(`Statut mis à jour : ${ORDER_STATUS_META[status].label}`);
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur statut', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      const token = getAccessToken();
      const res = await fetch('/api/v1/admin/orders/export/csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Export impossible');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'soleflow-commandes.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast('Export CSV téléchargé !');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur export', 'error');
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    if (!window.confirm(`Supprimer définitivement « ${name} » ?`)) return;
    try {
      await apiRequest(`/admin/products/${id}`, { method: 'DELETE' });
      toast('Produit supprimé', 'info');
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur suppression', 'error');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/promos', {
        method: 'POST',
        body: JSON.stringify({
          code: promoForm.code,
          type: promoForm.type,
          value: promoForm.type === 'freeship' ? 0 : Number(promoForm.value),
          minOrderAmount: Number(promoForm.minOrderAmount || 0),
          description: promoForm.description || null,
          isActive: true,
        }),
      });
      toast('Code promo créé !');
      setPromoForm({
        code: '',
        type: 'percent',
        value: '10',
        minOrderAmount: '25000',
        description: '',
      });
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur création promo', 'error');
    }
  };

  const handleTogglePromo = async (promo: PromoCode) => {
    try {
      await apiRequest(`/admin/promos/${promo.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !promo.isActive }),
      });
      toast(promo.isActive ? `${promo.code} désactivé` : `${promo.code} activé`, 'info');
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur promo', 'error');
    }
  };

  const handleDeletePromo = async (promo: PromoCode) => {
    try {
      await apiRequest(`/admin/promos/${promo.id}`, { method: 'DELETE' });
      toast(`Code ${promo.code} supprimé`, 'info');
      loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur suppression', 'error');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#F2F0EB] flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7 text-[#E14D2A]" />
        </div>
        <h1 className="font-display font-bold text-2xl">Accès réservé aux administrateurs</h1>
        <p className="text-sm text-[#62605A]">
          Connectez-vous avec le compte administrateur (bouton « Démo Admin » sur la page Compte)
          pour accéder au back-office.
        </p>
        <Link
          to="/compte"
          className="inline-flex px-6 py-3 rounded-full bg-[#111110] text-white text-sm font-semibold hover:bg-[#E14D2A] transition-colors"
        >
          Aller à la connexion
        </Link>
      </div>
    );
  }

  const maxCatRevenue = Math.max(
    1,
    ...(analytics?.salesByCategory.map((c) => c.revenue) || [1])
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E2DB]">
        <div>
          <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
            Back-Office SoleFlow
          </p>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
            Administration
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111110] text-white text-sm font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nouveau produit
        </button>
      </div>

      {/* Tabs */}
      <div className="no-print flex gap-2 mt-6 mb-8 overflow-x-auto pb-1">
        {[
          { id: 'analytics', label: 'Tableau de bord', icon: BarChart3 },
          { id: 'catalog', label: `Catalogue (${products.length})`, icon: Box },
          { id: 'orders', label: `Commandes (${orders.length})`, icon: ClipboardList },
          { id: 'promos', label: `Codes promo (${promos.length})`, icon: Tag },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'analytics' | 'catalog' | 'orders' | 'promos')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#111110] text-white'
                  : 'bg-white border border-[#E5E2DB] text-[#3F3E3A] hover:border-[#111110]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ANALYTICS TAB */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-3xl border border-[#E5E2DB] p-5 space-y-2">
              <div className="flex items-center justify-between text-[#62605A]">
                <span className="text-xs font-semibold uppercase tracking-wider">CA Total</span>
                <DollarSign className="w-4 h-4 text-[#E14D2A]" />
              </div>
              <p className="font-display font-bold text-2xl tabular-nums">
                {formatPrice(analytics.kpis.totalRevenue)}
              </p>
              <p className="text-xs text-[#176A4D] font-medium">
                {analytics.kpis.deliveredOrders} livrée(s)
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-[#E5E2DB] p-5 space-y-2">
              <div className="flex items-center justify-between text-[#62605A]">
                <span className="text-xs font-semibold uppercase tracking-wider">Commandes</span>
                <ShoppingBag className="w-4 h-4 text-[#111110]" />
              </div>
              <p className="font-display font-bold text-2xl tabular-nums">
                {analytics.kpis.totalOrders}
              </p>
              <p className="text-xs text-amber-700 font-medium">
                {analytics.kpis.pendingOrders} en attente
              </p>
            </div>

            <div className="bg-white rounded-3xl border border-[#E5E2DB] p-5 space-y-2">
              <div className="flex items-center justify-between text-[#62605A]">
                <span className="text-xs font-semibold uppercase tracking-wider">Panier moyen</span>
                <TrendingUp className="w-4 h-4 text-[#176A4D]" />
              </div>
              <p className="font-display font-bold text-2xl tabular-nums">
                {formatPrice(analytics.kpis.averageOrderValue)}
              </p>
              <p className="text-xs text-[#62605A]">{analytics.kpis.totalCustomers} client(s)</p>
            </div>

            <div className="bg-white rounded-3xl border border-[#E5E2DB] p-5 space-y-2">
              <div className="flex items-center justify-between text-[#62605A]">
                <span className="text-xs font-semibold uppercase tracking-wider">Alertes stock</span>
                <AlertTriangle className="w-4 h-4 text-amber-600" />
              </div>
              <p className="font-display font-bold text-2xl tabular-nums text-[#E14D2A]">
                {analytics.kpis.lowStockCount}
              </p>
              <p className="text-xs text-[#62605A]">Variantes ≤ 5 unités</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-5">
              <h2 className="font-display font-bold text-lg">Ventes par catégorie</h2>
              <div className="space-y-4">
                {analytics.salesByCategory.map((cat) => {
                  const pct = Math.max(4, Math.round((cat.revenue / maxCatRevenue) * 100));
                  return (
                    <div key={cat.categoryName} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{cat.categoryName}</span>
                        <span className="tabular-nums font-semibold">
                          {formatPrice(cat.revenue)}{' '}
                          <span className="text-xs text-[#62605A] font-normal">
                            ({cat.units} u.)
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#F1EFEA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#E14D2A] transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-4">
              <h2 className="font-display font-bold text-lg">Top produits</h2>
              <div className="space-y-3">
                {analytics.topProducts.map((tp) => (
                  <div key={`${tp.productId}-${tp.productName}`} className="flex items-center gap-3">
                    <img
                      src={tp.imageUrl}
                      alt={tp.productName}
                      className="w-12 h-12 rounded-xl object-cover bg-[#F1EFEA]"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-display font-semibold text-sm truncate">
                        {tp.productName}
                      </p>
                      <p className="text-xs text-[#62605A]">
                        {tp.brand} · {tp.unitsSold} vendu(s)
                      </p>
                    </div>
                    <span className="font-display font-bold text-xs tabular-nums">
                      {formatPrice(tp.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-4">
            <h2 className="font-display font-bold text-lg flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              Alertes de stock faible / rupture
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase tracking-wider text-[#62605A] border-b border-[#E5E2DB]">
                  <tr>
                    <th className="py-2.5 pr-4">Produit</th>
                    <th className="py-2.5 pr-4">SKU</th>
                    <th className="py-2.5 pr-4">Pointure / Couleur</th>
                    <th className="py-2.5 pr-4">Stock</th>
                    <th className="py-2.5 text-right">Réapprovisionner</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {analytics.lowStockAlerts.slice(0, 8).map((v) => (
                    <tr key={v.variantId}>
                      <td className="py-2.5 pr-4 font-medium">
                        {v.brand} {v.productName}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#62605A]">{v.sku}</td>
                      <td className="py-2.5 pr-4">
                        EU {v.size} · {v.color}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                            v.stockQuantity === 0
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {v.stockQuantity}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleUpdateStock(v.variantId, '15')}
                          className="px-3 py-1 rounded-full bg-[#111110] text-white text-xs font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
                        >
                          Mettre à 15
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CATALOG TAB */}
      {tab === 'catalog' && (
        <div className="space-y-4">
          {products.map((product) => {
            const expanded = expandedProductId === product.id;
            return (
              <div
                key={product.id}
                className={`bg-white rounded-3xl border overflow-hidden ${
                  product.isActive ? 'border-[#E5E2DB]' : 'border-stone-300 opacity-75'
                }`}
              >
                <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={product.primaryImage}
                      alt={product.name}
                      className="w-16 h-16 rounded-2xl object-cover bg-[#F1EFEA] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-[#62605A]">
                          {product.brand} · {product.categoryName}
                        </p>
                        {!product.isActive && (
                          <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[10px] font-bold">
                            MASQUÉ
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-bold text-base truncate">{product.name}</h3>
                      <p className="text-xs text-[#62605A] tabular-nums">
                        {formatPrice(product.basePrice)} · Stock total :{' '}
                        <strong className="text-[#111110]">{product.totalStock}</strong> (
                        {product.variants.length} variantes)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E5E2DB] text-xs font-semibold hover:border-[#111110] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedProductId(expanded ? null : product.id)}
                      className="px-4 py-2 rounded-full border border-[#E5E2DB] text-xs font-semibold hover:border-[#111110] cursor-pointer"
                    >
                      {expanded ? 'Masquer variantes' : 'Variantes & stocks'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(product.id, product.name)}
                      className="p-2 rounded-full text-[#8E8B84] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      aria-label="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-[#EFECE6] bg-[#F8F7F4] p-4 sm:p-5 space-y-4">
                    {/* Add Variant Inline Form */}
                    <div className="flex flex-wrap items-end gap-2.5 pb-4 border-b border-[#E5E2DB]">
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-[#62605A] mb-1">
                          Pointure EU
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="25"
                          max="50"
                          value={variantDraft.size}
                          onChange={(e) => setVariantDraft({ ...variantDraft, size: e.target.value })}
                          className="w-20 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E2DB] text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-[#62605A] mb-1">
                          Couleur
                        </label>
                        <input
                          value={variantDraft.color}
                          onChange={(e) => setVariantDraft({ ...variantDraft, color: e.target.value })}
                          placeholder="Terracotta"
                          className="w-32 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E2DB] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-[#62605A] mb-1">
                          Teinte
                        </label>
                        <input
                          type="color"
                          value={variantDraft.colorHex}
                          onChange={(e) =>
                            setVariantDraft({ ...variantDraft, colorHex: e.target.value })
                          }
                          className="w-10 h-8 rounded-lg border border-[#E5E2DB] bg-white p-0.5 cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-[#62605A] mb-1">
                          Stock initial
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={variantDraft.stockQuantity}
                          onChange={(e) =>
                            setVariantDraft({ ...variantDraft, stockQuantity: e.target.value })
                          }
                          className="w-20 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5E2DB] text-xs tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddVariant(product.id)}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#E14D2A] text-white text-xs font-semibold hover:bg-[#C83E1E] cursor-pointer h-8"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Ajouter variante
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="uppercase tracking-wider text-[#62605A]">
                          <tr>
                            <th className="py-2 pr-3">SKU</th>
                            <th className="py-2 pr-3">Couleur</th>
                            <th className="py-2 pr-3">Pointure</th>
                            <th className="py-2 pr-3">Stock actuel</th>
                            <th className="py-2 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5E2DB]">
                          {product.variants.map((v) => (
                            <tr key={v.id}>
                              <td className="py-2 pr-3 font-mono text-[#62605A]">{v.sku}</td>
                              <td className="py-2 pr-3">
                                <span className="inline-flex items-center gap-1.5">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border border-black/15"
                                    style={{ backgroundColor: v.colorHex }}
                                  />
                                  {v.color}
                                </span>
                              </td>
                              <td className="py-2 pr-3 font-semibold tabular-nums">EU {v.size}</td>
                              <td className="py-2 pr-3 tabular-nums">
                                <span
                                  className={
                                    v.stockQuantity === 0
                                      ? 'text-red-600 font-bold'
                                      : v.stockQuantity <= 5
                                        ? 'text-amber-700 font-bold'
                                        : 'text-[#176A4D] font-semibold'
                                  }
                                >
                                  {v.stockQuantity}
                                </span>
                              </td>
                              <td className="py-2 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={stockDrafts[v.id] ?? String(v.stockQuantity)}
                                    onChange={(e) =>
                                      setStockDrafts((d) => ({ ...d, [v.id]: e.target.value }))
                                    }
                                    className="w-16 px-2 py-1 rounded-lg bg-white border border-[#E5E2DB] text-right tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateStock(
                                        v.id,
                                        stockDrafts[v.id] ?? String(v.stockQuantity)
                                      )
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-[#111110] text-white font-semibold hover:bg-[#E14D2A] cursor-pointer"
                                  >
                                    OK
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteVariant(v.id)}
                                    className="p-1 text-[#8E8B84] hover:text-red-600 cursor-pointer"
                                    title="Supprimer variante"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {['all', 'pending', 'paid', 'preparing', 'shipped', 'delivered', 'cancelled'].map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                      statusFilter === st
                        ? 'bg-[#111110] text-white border-[#111110]'
                        : 'bg-white border-[#E5E2DB] text-[#3F3E3A]'
                    }`}
                  >
                    {st === 'all' ? 'Toutes' : ORDER_STATUS_META[st as OrderStatus].label}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E5E2DB] text-xs font-semibold hover:border-[#111110] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-[#E5E2DB] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8F7F4] text-xs uppercase tracking-wider text-[#62605A] border-b border-[#E5E2DB]">
                  <tr>
                    <th className="px-5 py-3.5">Commande</th>
                    <th className="px-5 py-3.5">Client</th>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-5 py-3.5">Total</th>
                    <th className="px-5 py-3.5">Statut</th>
                    <th className="px-5 py-3.5 text-right">Facture</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FAF9F6]">
                      <td className="px-5 py-3.5 font-mono text-xs font-bold">
                        {order.orderNumber}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-sm">
                          {order.shippingAddress?.recipientName || order.guestEmail || 'Client'}
                        </p>
                        <p className="text-xs text-[#62605A]">
                          {order.shippingAddress?.district}, {order.shippingAddress?.city}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#62605A]">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 font-display font-bold tabular-nums">
                        {formatPrice(order.totalAmount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          className={`px-3 py-1 rounded-full text-xs font-semibold border focus:outline-none cursor-pointer ${
                            ORDER_STATUS_META[order.status].badgeClass
                          }`}
                        >
                          {Object.entries(ORDER_STATUS_META).map(([key, val]) => (
                            <option key={key} value={key} className="bg-white text-[#111110]">
                              {val.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E5E2DB] text-xs font-semibold hover:border-[#111110] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Voir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PROMOS TAB */}
      {tab === 'promos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreatePromo}
            className="lg:col-span-4 bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-4 h-fit"
          >
            <h2 className="font-display font-bold text-lg">Créer un code promo</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">Code</label>
              <input
                required
                value={promoForm.code}
                onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                placeholder="NOEL2026"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm uppercase font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <select
                  value={promoForm.type}
                  onChange={(e) =>
                    setPromoForm({
                      ...promoForm,
                      type: e.target.value as 'percent' | 'fixed' | 'freeship',
                    })
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                >
                  <option value="percent">Pourcentage (%)</option>
                  <option value="fixed">Montant fixe</option>
                  <option value="freeship">Livraison offerte</option>
                </select>
              </div>
              {promoForm.type !== 'freeship' && (
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {promoForm.type === 'percent' ? 'Remise (%)' : 'Remise (FCFA)'}
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={promoForm.value}
                    onChange={(e) => setPromoForm({ ...promoForm, value: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm tabular-nums"
                  />
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Commande minimum (FCFA)</label>
              <input
                type="number"
                min={0}
                value={promoForm.minOrderAmount}
                onChange={(e) => setPromoForm({ ...promoForm, minOrderAmount: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <input
                value={promoForm.description}
                onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
                placeholder="Ex. Offre spéciale fin d'année"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#111110] text-white text-sm font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
            >
              Ajouter le code promo
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {promos.map((promo) => (
              <div
                key={promo.id}
                className="bg-white rounded-3xl border border-[#E5E2DB] p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-base px-2.5 py-0.5 rounded-lg bg-[#F1EFEA]">
                      {promo.code}
                    </span>
                    <span className="text-xs font-semibold text-[#E14D2A]">
                      {promo.type === 'percent'
                        ? `-${promo.value}%`
                        : promo.type === 'fixed'
                          ? `-${formatPrice(promo.value)}`
                          : 'Livraison offerte'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        promo.isActive
                          ? 'bg-emerald-50 text-[#176A4D] border border-emerald-200'
                          : 'bg-stone-100 text-stone-500 border border-stone-200'
                      }`}
                    >
                      {promo.isActive ? 'Actif' : 'Inactif'}
                    </span>
                  </div>
                  <p className="text-xs text-[#62605A]">
                    {promo.description || 'Sans description'} · Minimum :{' '}
                    {formatPrice(promo.minOrderAmount)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePromo(promo)}
                    className="px-3.5 py-1.5 rounded-full border border-[#E5E2DB] text-xs font-semibold hover:border-[#111110] cursor-pointer"
                  >
                    {promo.isActive ? 'Désactiver' : 'Activer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePromo(promo)}
                    className="p-2 rounded-full text-[#8E8B84] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#111110]/55" onClick={() => setModalOpen(false)} />
          <form
            onSubmit={handleSaveProduct}
            className="animate-fade-up relative bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E2DB]">
              <h2 className="font-display font-bold text-xl">
                {editingProductId ? 'Modifier le produit' : 'Ajouter un produit'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-full hover:bg-[#F1EFEA]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">Nom du modèle</label>
                <input
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  placeholder="Air Stride Limited"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Marque</label>
                <input
                  required
                  value={prodForm.brand}
                  onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Catégorie</label>
                <select
                  value={prodForm.categoryId}
                  onChange={(e) => setProdForm({ ...prodForm, categoryId: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Prix (FCFA)</label>
                <input
                  required
                  type="number"
                  min={1000}
                  value={prodForm.basePrice}
                  onChange={(e) => setProdForm({ ...prodForm, basePrice: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Prix barré (optionnel)</label>
                <input
                  type="number"
                  value={prodForm.originalPrice}
                  onChange={(e) => setProdForm({ ...prodForm, originalPrice: e.target.value })}
                  placeholder="79000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">Matière</label>
                <input
                  value={prodForm.material}
                  onChange={(e) => setProdForm({ ...prodForm, material: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                />
              </div>

              {/* Image Preview + Studio Choice + File Upload */}
              <div className="col-span-2 space-y-2">
                <label className="block text-xs font-semibold">Image produit</label>
                <div className="flex items-center gap-3">
                  <img
                    src={prodForm.imageUrl}
                    alt="Aperçu"
                    className="w-16 h-16 rounded-2xl object-cover bg-[#F1EFEA] border border-[#E5E2DB] shrink-0"
                  />
                  <div className="flex-1 space-y-2">
                    <select
                      value={
                        IMAGE_CHOICES.some((i) => i.url === prodForm.imageUrl)
                          ? prodForm.imageUrl
                          : ''
                      }
                      onChange={(e) =>
                        e.target.value && setProdForm({ ...prodForm, imageUrl: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-xs"
                    >
                      <option value="">Image téléversée personnalisée</option>
                      {IMAGE_CHOICES.map((img) => (
                        <option key={img.url} value={img.url}>
                          Studio : {img.label}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-[#C7C2B7] text-xs font-semibold cursor-pointer hover:border-[#111110]">
                      <Upload className="w-3.5 h-3.5 text-[#E14D2A]" />
                      {uploadingImage ? 'Envoi...' : 'Téléverser PNG / JPEG / WebP'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleImageFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={prodForm.description}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  placeholder="Décrivez la matière, l’amorti et la coupe..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
                />
              </div>

              <div className="col-span-2 flex flex-wrap gap-4 text-xs font-medium pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isNew}
                    onChange={(e) => setProdForm({ ...prodForm, isNew: e.target.checked })}
                    className="accent-[#E14D2A]"
                  />
                  Nouveauté
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isFeatured}
                    onChange={(e) => setProdForm({ ...prodForm, isFeatured: e.target.checked })}
                    className="accent-[#E14D2A]"
                  />
                  Mis en avant
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.isActive}
                    onChange={(e) => setProdForm({ ...prodForm, isActive: e.target.checked })}
                    className="accent-[#176A4D]"
                  />
                  Visible en boutique
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-full border border-[#E5E2DB] text-xs font-semibold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full bg-[#111110] text-white text-xs font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
              >
                {editingProductId ? 'Enregistrer les modifications' : 'Créer le produit'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="no-print absolute inset-0 bg-[#111110]/55"
            onClick={() => setInvoiceOrder(null)}
          />
          <div className="relative bg-white rounded-3xl w-full max-w-xl p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E5E2DB] pb-4">
              <div>
                <h2 className="font-display font-bold text-2xl">
                  Sole<span className="text-[#E14D2A]">Flow</span>
                </h2>
                <p className="text-xs text-[#62605A]">Facture / Bon de livraison</p>
              </div>
              <div className="text-right">
                <p className="font-mono font-bold text-sm">FAC-{invoiceOrder.orderNumber}</p>
                <p className="text-xs text-[#62605A]">{formatDate(invoiceOrder.createdAt)}</p>
              </div>
            </div>

            <div className="text-sm space-y-1">
              <p className="font-semibold">Destinataire</p>
              <p>{invoiceOrder.shippingAddress?.recipientName || invoiceOrder.guestEmail}</p>
              <p className="text-xs text-[#62605A]">
                {invoiceOrder.shippingAddress?.details}, {invoiceOrder.shippingAddress?.district},{' '}
                {invoiceOrder.shippingAddress?.city}
              </p>
              <p className="text-xs text-[#62605A]">{invoiceOrder.shippingAddress?.phone}</p>
            </div>

            <table className="w-full text-sm">
              <thead className="border-b border-[#E5E2DB] text-xs text-[#62605A] text-left">
                <tr>
                  <th className="py-2">Article</th>
                  <th className="py-2 text-center">Qté</th>
                  <th className="py-2 text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {invoiceOrder.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5">
                      {item.brand} {item.productName} — EU {item.size} ({item.color})
                    </td>
                    <td className="py-2.5 text-center tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {formatPrice(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-[#E5E2DB] pt-3 flex justify-between font-display font-bold text-lg">
              <span>Total TTC</span>
              <span className="tabular-nums">{formatPrice(invoiceOrder.totalAmount)}</span>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="px-4 py-2 rounded-full border border-[#E5E2DB] text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#111110] text-white text-xs font-semibold hover:bg-[#E14D2A] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
