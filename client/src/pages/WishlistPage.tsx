import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Product } from '../types';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

export function WishlistPage() {
  const { user, wishlistIds } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setProducts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    apiRequest<{ products: Product[] }>('/wishlist')
      .then((res) => setProducts(res.products))
      .finally(() => setLoading(false));
  }, [user, wishlistIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
          Sélection personnelle
        </p>
        <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">Mes favoris</h1>
      </div>

      {!user ? (
        <div className="bg-white rounded-3xl border border-[#E5E2DB] p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#F2F0EB] flex items-center justify-center mx-auto mb-4">
            <Heart className="w-6 h-6 text-[#E14D2A]" />
          </div>
          <h2 className="font-display font-bold text-xl mb-2">
            Connectez-vous pour retrouver vos favoris
          </h2>
          <p className="text-sm text-[#62605A] mb-6 max-w-sm mx-auto">
            Sauvegardez vos paires coup de cœur et soyez alerté de la disponibilité de votre
            pointure.
          </p>
          <Link
            to="/compte"
            className="inline-flex px-6 py-3 rounded-full bg-[#111110] text-white font-semibold text-sm hover:bg-[#E14D2A] transition-colors"
          >
            Se connecter / Créer un compte
          </Link>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-[#ECEAE4] animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E5E2DB] p-12 text-center">
          <p className="font-display font-bold text-xl mb-2">Votre liste est vide</p>
          <p className="text-sm text-[#62605A] mb-6">
            Cliquez sur le cœur d’une fiche produit pour enregistrer vos modèles préférés.
          </p>
          <Link
            to="/catalogue"
            className="inline-flex px-6 py-3 rounded-full bg-[#111110] text-white font-semibold text-sm hover:bg-[#E14D2A] transition-colors"
          >
            Parcourir le catalogue
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
