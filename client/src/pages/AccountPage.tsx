import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { formatDate, formatPrice, ORDER_STATUS_META, PAYMENT_METHOD_LABEL } from '../lib/format';
import type { Address, Order } from '../types';

const TRACK_STEPS = ['En attente', 'Payée', 'Préparée', 'En livraison', 'Livrée'];

export function AccountPage() {
  const { user, login, register, logout, refreshUser, toast } = useStore();
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultSize, setDefaultSize] = useState<string>('42');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<'orders' | 'profile' | 'addresses'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileSize, setProfileSize] = useState('');

  const [newAddrOpen, setNewAddrOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Domicile',
    recipientName: '',
    phone: '',
    city: 'Abidjan',
    district: '',
    details: '',
  });

  useEffect(() => {
    if (!user) return;
    setProfileName(user.name);
    setProfilePhone(user.phone || '');
    setProfileSize(user.defaultSize ? String(user.defaultSize) : '');
    setAddrForm((f) => ({ ...f, recipientName: user.name, phone: user.phone || '' }));

    apiRequest<{ orders: Order[] }>('/orders')
      .then((res) => setOrders(res.orders))
      .catch(() => {});
    apiRequest<{ addresses: Address[] }>('/addresses')
      .then((res) => setAddresses(res.addresses))
      .catch(() => {});
  }, [user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        await login(email, password);
      } else {
        await register({
          name,
          email,
          phone,
          password,
          defaultSize: defaultSize ? Number(defaultSize) : null,
        });
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur d’authentification', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const quickLogin = async (demoEmail: string, demoPwd: string) => {
    setAuthBusy(true);
    try {
      await login(demoEmail, demoPwd);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone || null,
          defaultSize: profileSize ? Number(profileSize) : null,
        }),
      });
      await refreshUser();
      toast('Profil mis à jour !');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'error');
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ address: Address }>('/addresses', {
        method: 'POST',
        body: JSON.stringify(addrForm),
      });
      setAddresses((prev) => [res.address, ...prev]);
      setNewAddrOpen(false);
      setAddrForm({
        label: 'Domicile',
        recipientName: user?.name || '',
        phone: user?.phone || '',
        city: 'Abidjan',
        district: '',
        details: '',
      });
      toast('Adresse enregistrée !');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'error');
    }
  };

  const deleteAddress = async (id: number) => {
    try {
      await apiRequest(`/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      toast('Adresse supprimée', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-[#E5E2DB] p-7 sm:p-8 shadow-sm space-y-6">
          <div className="text-center">
            <span className="w-11 h-11 rounded-2xl bg-[#111110] text-white font-display font-bold text-base inline-flex items-center justify-center mb-3">
              SF
            </span>
            <h1 className="font-display font-bold text-2xl">
              {authMode === 'login' ? 'Bon retour sur SoleFlow' : 'Créer un compte'}
            </h1>
            <p className="text-xs text-[#62605A] mt-1">
              Suivez vos commandes, gérez vos adresses et enregistrez votre pointure.
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 bg-[#F1EFEA] rounded-full text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`py-2 rounded-full transition-colors cursor-pointer ${
                authMode === 'login' ? 'bg-white text-[#111110] shadow-xs' : 'text-[#62605A]'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`py-2 rounded-full transition-colors cursor-pointer ${
                authMode === 'register' ? 'bg-white text-[#111110] shadow-xs' : 'text-[#62605A]'
              }`}
            >
              Inscription
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === 'register' && (
              <>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nom complet"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Téléphone"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                  />
                  <select
                    value={defaultSize}
                    onChange={(e) => setDefaultSize(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
                  >
                    <option value="">Pointure</option>
                    {[36, 37, 38, 39, 40, 41, 42, 43, 44, 45].map((s) => (
                      <option key={s} value={s}>
                        EU {s}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Adresse email"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
            />
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mot de passe"
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
            />

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 rounded-full bg-[#111110] text-white font-semibold text-sm hover:bg-[#E14D2A] transition-colors cursor-pointer disabled:opacity-50"
            >
              {authBusy
                ? 'Chargement...'
                : authMode === 'login'
                  ? 'Se connecter'
                  : 'Créer mon compte'}
            </button>
          </form>

          {/* One-click Demo Logins */}
          <div className="pt-4 border-t border-[#EFECE6] space-y-2">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#78756E] text-center">
              Comptes de démonstration
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => quickLogin('client@soleflow.com', 'Client123!')}
                className="py-2 px-3 rounded-xl border border-[#E5E2DB] text-xs font-semibold hover:bg-[#F8F7F4] cursor-pointer"
              >
                Démo Client
              </button>
              <button
                type="button"
                onClick={() => quickLogin('admin@soleflow.com', 'Admin123!')}
                className="py-2 px-3 rounded-xl border border-[#111110] bg-[#111110] text-white text-xs font-semibold hover:bg-[#E14D2A] hover:border-[#E14D2A] transition-colors cursor-pointer"
              >
                Démo Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E5E2DB]">
        <div>
          <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
            Espace personnel
          </p>
          <h1 className="font-display font-bold text-3xl tracking-tight">
            Bonjour, {user.name}
          </h1>
          <p className="text-sm text-[#62605A] mt-0.5">
            {user.email}
            {user.defaultSize && ` · Pointure favorite : EU ${user.defaultSize}`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {user.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E14D2A] text-white text-xs font-semibold hover:bg-[#C83E1E] transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              Back-Office Admin
            </Link>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E5E2DB] text-xs font-semibold hover:border-[#111110] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Déconnexion
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mt-6 mb-8 overflow-x-auto">
        {[
          { id: 'orders', label: `Mes commandes (${orders.length})`, icon: Package },
          { id: 'addresses', label: `Adresses (${addresses.length})`, icon: MapPin },
          { id: 'profile', label: 'Profil & pointure', icon: UserIcon },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as 'orders' | 'addresses' | 'profile')}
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

      {/* Orders Tab */}
      {tab === 'orders' && (
        <div className="space-y-5">
          {orders.length === 0 ? (
            <div className="bg-white rounded-3xl border border-[#E5E2DB] p-12 text-center">
              <p className="font-display font-bold text-xl mb-2">Aucune commande pour l’instant</p>
              <Link
                to="/catalogue"
                className="inline-flex mt-3 px-6 py-2.5 rounded-full bg-[#111110] text-white text-sm font-semibold"
              >
                Découvrir nos paires
              </Link>
            </div>
          ) : (
            orders.map((order) => {
              const meta = ORDER_STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  className="bg-white rounded-3xl border border-[#E5E2DB] p-5 sm:p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFECE6]">
                    <div>
                      <p className="font-mono font-bold text-sm">{order.orderNumber}</p>
                      <p className="text-xs text-[#62605A]">
                        Commandée le {formatDate(order.createdAt)} ·{' '}
                        {PAYMENT_METHOD_LABEL[order.paymentProvider || order.paymentMethod] ||
                          order.paymentMethod}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      <span className="font-display font-bold text-lg tabular-nums">
                        {formatPrice(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Tracking timeline */}
                  {order.status !== 'cancelled' && (
                    <div className="grid grid-cols-5 gap-1.5">
                      {TRACK_STEPS.map((label, idx) => {
                        const reached = idx <= meta.stepIndex;
                        return (
                          <div key={label} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                reached ? 'bg-[#E14D2A]' : 'bg-[#ECEAE4]'
                              }`}
                            />
                            <p
                              className={`text-[10px] sm:text-xs font-medium truncate ${
                                reached ? 'text-[#111110]' : 'text-[#9C988F]'
                              }`}
                            >
                              {label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Items */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {order.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#F8F7F4] border border-[#EFECE6]"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="w-14 h-14 rounded-xl object-cover bg-white shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display font-semibold text-sm truncate">
                            {item.brand} {item.productName}
                          </p>
                          <p className="text-xs text-[#62605A]">
                            EU {item.size} · {item.color} · Qté {item.quantity}
                          </p>
                        </div>
                        <span className="font-display font-semibold text-xs tabular-nums whitespace-nowrap">
                          {formatPrice(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Addresses Tab */}
      {tab === 'addresses' && (
        <div className="space-y-5">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setNewAddrOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111110] text-white text-xs font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter une adresse
            </button>
          </div>

          {newAddrOpen && (
            <form
              onSubmit={addAddress}
              className="bg-white rounded-3xl border border-[#E5E2DB] p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5"
            >
              <input
                required
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                placeholder="Libellé (ex. Domicile, Bureau)"
                className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
              />
              <input
                required
                value={addrForm.recipientName}
                onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })}
                placeholder="Nom du destinataire"
                className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
              />
              <input
                required
                value={addrForm.phone}
                onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                placeholder="Téléphone"
                className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
              />
              <input
                required
                value={addrForm.city}
                onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                placeholder="Ville"
                className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
              />
              <input
                required
                value={addrForm.district}
                onChange={(e) => setAddrForm({ ...addrForm, district: e.target.value })}
                placeholder="Quartier"
                className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
              />
              <input
                required
                value={addrForm.details}
                onChange={(e) => setAddrForm({ ...addrForm, details: e.target.value })}
                placeholder="Détails (rue, immeuble...)"
                className="px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewAddrOpen(false)}
                  className="px-4 py-2 rounded-full border border-[#E5E2DB] text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#111110] text-white text-xs font-semibold cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div
                key={addr.id}
                className="bg-white rounded-3xl border border-[#E5E2DB] p-5 flex justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-base">{addr.label}</span>
                    {addr.isDefault && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#E14D2A]/10 text-[#E14D2A]">
                        Par défaut
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium">{addr.recipientName}</p>
                  <p className="text-xs text-[#62605A]">
                    {addr.district}, {addr.city}
                  </p>
                  <p className="text-xs text-[#62605A]">{addr.details}</p>
                  <p className="text-xs text-[#62605A]">{addr.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteAddress(addr.id)}
                  className="p-2 h-fit rounded-full text-[#8E8B84] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Profile Tab */}
      {tab === 'profile' && (
        <form
          onSubmit={saveProfile}
          className="max-w-lg bg-white rounded-3xl border border-[#E5E2DB] p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold mb-1">Nom complet</label>
            <input
              required
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Téléphone</label>
            <input
              value={profilePhone}
              onChange={(e) => setProfilePhone(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Pointure par défaut (EU)</label>
            <select
              value={profileSize}
              onChange={(e) => setProfileSize(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm"
            >
              <option value="">Non définie</option>
              {[36, 37, 38, 39, 40, 41, 42, 43, 44, 45].map((s) => (
                <option key={s} value={s}>
                  EU {s}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#78756E] mt-1">
              Utilisée pour présélectionner votre taille sur les fiches produits et l’accueil.
            </p>
          </div>
          <button
            type="submit"
            className="px-6 py-3 rounded-full bg-[#111110] text-white text-sm font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
          >
            Enregistrer les modifications
          </button>
        </form>
      )}
    </div>
  );
}
