import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, clearTokens, getAccessToken, getRefreshToken, setTokens } from '../lib/api';
import type { CartItem, CartState, Product, ProductVariant, User } from '../types';

const FREE_SHIPPING_THRESHOLD = 60000;
const GUEST_CART_KEY = 'soleflow_guest_cart';

interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  user: User | null;
  authLoading: boolean;
  cart: CartState;
  wishlistIds: Set<number>;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  toast: (message: string, type?: 'success' | 'error' | 'info') => void;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    defaultSize?: number | null;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  addToCart: (product: Product, variant: ProductVariant, quantity?: number) => Promise<void>;
  updateCartQuantity: (item: CartItem, quantity: number) => Promise<void>;
  removeFromCart: (item: CartItem) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const emptyCart: CartState = {
  items: [],
  subtotal: 0,
  itemCount: 0,
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  freeShippingRemaining: FREE_SHIPPING_THRESHOLD,
};

function computeGuestCart(items: CartItem[]): CartState {
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  return {
    items: items.map((i) => ({ ...i, lineTotal: i.unitPrice * i.quantity })),
    subtotal,
    itemCount,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    freeShippingRemaining: Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal),
  };
}

function loadGuestCart(): CartState {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return emptyCart;
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed) ? computeGuestCart(parsed) : emptyCart;
  } catch {
    return emptyCart;
  }
}

function saveGuestCart(items: CartItem[]): void {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartState>(() => loadGuestCart());
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [isCartOpen, setCartOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshCart = useCallback(async () => {
    if (!getAccessToken()) {
      setCart(loadGuestCart());
      return;
    }
    try {
      const data = await apiRequest<CartState>('/cart');
      setCart(data);
    } catch {
      // ignore
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    if (!getAccessToken()) {
      setWishlistIds(new Set());
      return;
    }
    try {
      const data = await apiRequest<{ products: Product[] }>('/wishlist');
      setWishlistIds(new Set(data.products.map((p) => p.id)));
    } catch {
      // ignore
    }
  }, []);

  const syncGuestCartToServer = useCallback(async () => {
    const guest = loadGuestCart();
    if (guest.items.length === 0) return;
    for (const item of guest.items) {
      try {
        await apiRequest('/cart/items', {
          method: 'POST',
          body: JSON.stringify({ variantId: item.variantId, quantity: item.quantity }),
        });
      } catch {
        // skip out-of-stock item during merge
      }
    }
    localStorage.removeItem(GUEST_CART_KEY);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const data = await apiRequest<{ user: User }>('/auth/me');
      setUser(data.user);
      await Promise.all([refreshCart(), refreshWishlist()]);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, [refreshCart, refreshWishlist]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<User> => {
    const data = await apiRequest<{ user: User; accessToken: string; refreshToken: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    );
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    await syncGuestCartToServer();
    await Promise.all([refreshCart(), refreshWishlist()]);
    toast(`Bienvenue, ${data.user.name.split(' ')[0]} !`);
    return data.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    defaultSize?: number | null;
  }): Promise<User> => {
    const data = await apiRequest<{ user: User; accessToken: string; refreshToken: string }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    await syncGuestCartToServer();
    await Promise.all([refreshCart(), refreshWishlist()]);
    toast('Compte créé avec succès !');
    return data.user;
  };

  const logout = async () => {
    const refreshToken = getRefreshToken();
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // ignore
    }
    clearTokens();
    setUser(null);
    setCart(loadGuestCart());
    setWishlistIds(new Set());
    toast('Déconnexion effectuée', 'info');
  };

  const addToCart = async (product: Product, variant: ProductVariant, quantity = 1) => {
    if (variant.stockQuantity <= 0) {
      toast('Cette pointure est épuisée', 'error');
      return;
    }

    if (user) {
      try {
        const data = await apiRequest<CartState>('/cart/items', {
          method: 'POST',
          body: JSON.stringify({ variantId: variant.id, quantity }),
        });
        setCart(data);
        setCartOpen(true);
        toast(`${product.name} (EU ${variant.size}) ajouté au panier`);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Erreur panier', 'error');
      }
      return;
    }

    const current = loadGuestCart().items;
    const existing = current.find((i) => i.variantId === variant.id);
    const nextQty = (existing ? existing.quantity : 0) + quantity;
    if (nextQty > variant.stockQuantity) {
      toast(`Stock limité : ${variant.stockQuantity} disponible(s)`, 'error');
      return;
    }
    let nextItems: CartItem[];
    if (existing) {
      nextItems = current.map((i) =>
        i.variantId === variant.id ? { ...i, quantity: nextQty, lineTotal: i.unitPrice * nextQty } : i
      );
    } else {
      nextItems = [
        {
          id: variant.id,
          variantId: variant.id,
          productId: product.id,
          slug: product.slug,
          name: product.name,
          brand: product.brand,
          size: variant.size,
          color: variant.color,
          colorHex: variant.colorHex,
          sku: variant.sku,
          stockQuantity: variant.stockQuantity,
          unitPrice: variant.effectivePrice,
          originalPrice: product.originalPrice,
          quantity,
          lineTotal: variant.effectivePrice * quantity,
          imageUrl: product.primaryImage,
        },
        ...current,
      ];
    }
    saveGuestCart(nextItems);
    setCart(computeGuestCart(nextItems));
    setCartOpen(true);
    toast(`${product.name} (EU ${variant.size}) ajouté au panier`);
  };

  const updateCartQuantity = async (item: CartItem, quantity: number) => {
    if (quantity < 1) {
      await removeFromCart(item);
      return;
    }
    if (user) {
      try {
        const data = await apiRequest<CartState>(`/cart/items/${item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setCart(data);
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Stock insuffisant', 'error');
      }
      return;
    }

    if (quantity > item.stockQuantity) {
      toast(`Stock limité : ${item.stockQuantity} disponible(s)`, 'error');
      return;
    }
    const next = loadGuestCart().items.map((i) =>
      i.variantId === item.variantId ? { ...i, quantity } : i
    );
    saveGuestCart(next);
    setCart(computeGuestCart(next));
  };

  const removeFromCart = async (item: CartItem) => {
    if (user) {
      try {
        const data = await apiRequest<CartState>(`/cart/items/${item.id}`, {
          method: 'DELETE',
        });
        setCart(data);
        toast('Article retiré du panier', 'info');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Erreur', 'error');
      }
      return;
    }
    const next = loadGuestCart().items.filter((i) => i.variantId !== item.variantId);
    saveGuestCart(next);
    setCart(computeGuestCart(next));
    toast('Article retiré du panier', 'info');
  };

  const clearCart = async () => {
    if (user) {
      try {
        const data = await apiRequest<CartState>('/cart', { method: 'DELETE' });
        setCart(data);
      } catch {
        // ignore
      }
      return;
    }
    localStorage.removeItem(GUEST_CART_KEY);
    setCart(emptyCart);
  };

  const toggleWishlist = async (productId: number) => {
    if (!user) {
      toast('Connectez-vous pour enregistrer vos favoris', 'info');
      return;
    }
    const isFav = wishlistIds.has(productId);
    try {
      if (isFav) {
        await apiRequest(`/wishlist/${productId}`, { method: 'DELETE' });
        setWishlistIds((prev) => {
          const next = new Set(prev);
          next.delete(productId);
          return next;
        });
        toast('Retiré des favoris', 'info');
      } else {
        await apiRequest(`/wishlist/${productId}`, { method: 'POST' });
        setWishlistIds((prev) => new Set(prev).add(productId));
        toast('Ajouté aux favoris');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'error');
    }
  };

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        cart,
        wishlistIds,
        isCartOpen,
        setCartOpen,
        toast,
        login,
        register,
        logout,
        refreshUser,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        refreshCart,
        toggleWishlist,
        refreshWishlist,
      }}
    >
      {children}
      {/* Toast Notifications */}
      <div className="fixed bottom-20 md:bottom-6 right-4 z-[90] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`animate-fade-up pointer-events-auto px-4 py-3 rounded-xl text-sm font-medium shadow-lg border flex items-center gap-2 ${
              t.type === 'error'
                ? 'bg-[#2A1512] text-red-100 border-red-800/60'
                : t.type === 'info'
                  ? 'bg-[#1F1F1D] text-stone-100 border-stone-700'
                  : 'bg-[#111110] text-white border-[#2E2D29]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                t.type === 'error'
                  ? 'bg-red-400'
                  : t.type === 'info'
                    ? 'bg-stone-400'
                    : 'bg-[#E14D2A]'
              }`}
            />
            {t.message}
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
