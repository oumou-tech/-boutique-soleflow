import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Category, Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';

export function HomePage() {
  const { user } = useStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [newArrivals, setNewArrivals] = useState<Product[]>([]);
  const [onSale, setOnSale] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<{ categories: Category[] }>('/categories'),
      apiRequest<{ products: Product[] }>('/products?featured=true&limit=4'),
      apiRequest<{ products: Product[] }>('/products?new=true&limit=4'),
      apiRequest<{ products: Product[] }>('/products?onSale=true&limit=4'),
    ])
      .then(([catRes, featRes, newRes, saleRes]) => {
        setCategories(catRes.categories);
        setFeatured(featRes.products);
        setNewArrivals(newRes.products);
        setOnSale(saleRes.products);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Editorial Hero */}
      <section className="relative bg-[#F2F0EB] border-b border-[#E5E2DB] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-10 lg:py-16 min-h-[520px]">
          <div className="lg:col-span-6 space-y-6 z-10 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E5E2DB] text-xs font-semibold text-[#111110]">
              <Sparkles className="w-3.5 h-3.5 text-[#E14D2A]" />
              Collection Saison 2026 — Stock en direct
            </div>

            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl leading-[1.03] tracking-tight text-[#111110]">
              Marchez avec <span className="text-[#E14D2A]">précision</span>.
              <br />
              Trouvez votre paire.
            </h1>

            <p className="text-base sm:text-lg text-[#55534D] max-w-lg leading-relaxed">
              Une expérience mobile-first pensée pour aller à l’essentiel : filtrez par pointure en
              un geste, consultez les stocks en temps réel et commandez par Mobile Money, carte ou
              à la livraison.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/catalogue"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#111110] text-white font-semibold text-sm hover:bg-[#E14D2A] transition-colors shadow-sm"
              >
                Découvrir le catalogue
                <ArrowRight className="w-4 h-4" />
              </Link>
              {user?.defaultSize ? (
                <Link
                  to={`/catalogue?size=${user.defaultSize}`}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-white border border-[#D4D0C7] text-[#111110] font-semibold text-sm hover:border-[#111110] transition-colors"
                >
                  Voir ma pointure (EU {user.defaultSize})
                </Link>
              ) : (
                <Link
                  to="/catalogue?category=limite"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-white border border-[#D4D0C7] text-[#111110] font-semibold text-sm hover:border-[#111110] transition-colors"
                >
                  Éditions limitées
                </Link>
              )}
            </div>

            <div className="flex items-center gap-6 pt-3 text-xs text-[#62605A]">
              <div>
                <p className="font-display font-bold text-xl text-[#111110] tabular-nums">10+</p>
                <p>Modèles sélectionnés</p>
              </div>
              <div className="w-px h-8 bg-[#DDD9D0]" />
              <div>
                <p className="font-display font-bold text-xl text-[#111110] tabular-nums">24h</p>
                <p>Expédition rapide</p>
              </div>
              <div className="w-px h-8 bg-[#DDD9D0]" />
              <div>
                <p className="font-display font-bold text-xl text-[#111110] tabular-nums">30j</p>
                <p>Retours & échanges</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative rounded-3xl overflow-hidden bg-[#EAE6DE] aspect-[4/3] lg:aspect-[5/4] shadow-[0_24px_50px_-24px_rgba(17,17,16,0.28)]">
              <img
                src="/images/hero-sneaker.jpg"
                alt="SoleFlow Aero Pulse V1"
                className="w-full h-full object-cover"
              />
              <Link
                to="/produit/soleflow-aero-pulse-v1"
                className="absolute bottom-4 left-4 right-4 sm:right-auto bg-white/92 backdrop-blur-md border border-[#E5E2DB] rounded-2xl px-4 py-3 flex items-center justify-between gap-6 hover:bg-white transition-colors"
              >
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-semibold text-[#E14D2A]">
                    À la une
                  </p>
                  <p className="font-display font-bold text-sm text-[#111110]">
                    Aero Pulse V1 — Terracotta
                  </p>
                </div>
                <span className="font-display font-bold text-sm tabular-nums text-[#111110] whitespace-nowrap">
                  89 000 FCFA
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-[#E5E2DB] p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F2F0EB] flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5 text-[#E14D2A]" />
            </div>
            <div>
              <p className="font-display font-semibold text-sm">Livraison Express & Standard</p>
              <p className="text-xs text-[#62605A]">Offerte dès 60 000 FCFA d’achat</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#E5E2DB] p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F2F0EB] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#176A4D]" />
            </div>
            <div>
              <p className="font-display font-semibold text-sm">Paiements Flexibles & Sécurisés</p>
              <p className="text-xs text-[#62605A]">Orange Money, MTN MoMo, Wave, Carte, COD</p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-[#E5E2DB] p-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F2F0EB] flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5 text-[#111110]" />
            </div>
            <div>
              <p className="font-display font-semibold text-sm">Échange Pointure Gratuit</p>
              <p className="text-xs text-[#62605A]">30 jours pour changer d’avis sans frais</p>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Size Picker */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="bg-white rounded-3xl border border-[#E5E2DB] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg">Recherche rapide par pointure</h2>
            <p className="text-xs text-[#62605A]">
              Affichez uniquement les paires disponibles immédiatement en stock.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[36, 37, 38, 39, 40, 41, 42, 43, 44, 45].map((size) => (
              <Link
                key={size}
                to={`/catalogue?size=${size}`}
                className="w-11 h-11 rounded-xl border border-[#E5E2DB] bg-[#F8F7F4] flex items-center justify-center font-display font-semibold text-sm tabular-nums hover:bg-[#111110] hover:text-white hover:border-[#111110] transition-colors"
              >
                {size}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
              Explorer
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Par catégorie
            </h2>
          </div>
          <Link
            to="/catalogue"
            className="text-sm font-semibold text-[#111110] hover:text-[#E14D2A] inline-flex items-center gap-1 transition-colors"
          >
            Tout voir <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/catalogue?category=${cat.slug}`}
              className="group relative rounded-2xl overflow-hidden bg-[#EAE6DE] aspect-[4/4.2] border border-[#E5E2DB]"
            >
              <img
                src={cat.imageUrl || '/images/shoe-runner-orange.jpg'}
                alt={cat.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111110]/78 via-[#111110]/18 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 text-white">
                <p className="font-display font-bold text-base leading-tight">{cat.name}</p>
                <p className="text-[11px] text-white/80 tabular-nums">
                  {cat.productCount} modèle{cat.productCount > 1 ? 's' : ''}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured / Bestsellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
              Sélection
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Meilleures ventes
            </h2>
          </div>
          <Link
            to="/catalogue?featured=true"
            className="text-sm font-semibold text-[#111110] hover:text-[#E14D2A] inline-flex items-center gap-1 transition-colors"
          >
            Voir plus <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="h-80 rounded-2xl bg-[#ECEAE4] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Editorial Promo Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="rounded-3xl bg-[#111110] text-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 p-8 sm:p-12 space-y-4">
            <span className="inline-block px-3 py-1 rounded-full bg-[#E14D2A] text-white text-xs font-bold uppercase tracking-wider">
              Offre de bienvenue
            </span>
            <h2 className="font-display font-bold text-3xl sm:text-4xl leading-tight tracking-tight">
              -15% sur votre première commande avec{' '}
              <span className="text-[#F48A6D]">BIENVENUE15</span>
            </h2>
            <p className="text-sm sm:text-base text-[#B8B4AA] max-w-md leading-relaxed">
              Valable dès 45 000 FCFA sur l’ensemble de nos collections running, urbaines et
              éditions limitées.
            </p>
            <Link
              to="/catalogue?onSale=true"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#111110] font-semibold text-sm hover:bg-[#E14D2A] hover:text-white transition-colors mt-2"
            >
              Profiter des promotions
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="lg:col-span-5 h-64 lg:h-full min-h-[260px] relative">
            <img
              src="/images/shoe-trail-olive.jpg"
              alt="Promotion SoleFlow"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
              Nouveautés
            </p>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              Dernières sorties
            </h2>
          </div>
          <Link
            to="/catalogue?sort=newest"
            className="text-sm font-semibold text-[#111110] hover:text-[#E14D2A] inline-flex items-center gap-1 transition-colors"
          >
            Tout voir <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* On Sale */}
      {onSale.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
                Bons plans
              </p>
              <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
                Promotions du moment
              </h2>
            </div>
            <Link
              to="/catalogue?onSale=true"
              className="text-sm font-semibold text-[#111110] hover:text-[#E14D2A] inline-flex items-center gap-1 transition-colors"
            >
              Toutes les promos <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {onSale.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
