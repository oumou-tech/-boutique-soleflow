import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Category, Product } from '../types';
import { ProductCard } from '../components/ProductCard';
import { formatPrice } from '../lib/format';

interface CatalogResponse {
  products: Product[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
  facets: {
    brands: string[];
    sizes: number[];
    colors: Array<{ name: string; hex: string }>;
  };
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [data, setData] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || 'all';
  const brand = searchParams.get('brand') || '';
  const size = searchParams.get('size') || '';
  const color = searchParams.get('color') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const onSale = searchParams.get('onSale') === 'true';
  const sort = searchParams.get('sort') || 'featured';
  const page = Number(searchParams.get('page') || 1);

  const [searchInput, setSearchInput] = useState(q);
  useEffect(() => setSearchInput(q), [q]);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category && category !== 'all') params.set('category', category);
    if (brand) params.set('brand', brand);
    if (size) params.set('size', size);
    if (color) params.set('color', color);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (onSale) params.set('onSale', 'true');
    if (sort) params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '12');

    apiRequest<CatalogResponse>(`/products?${params.toString()}`)
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [q, category, brand, size, color, maxPrice, onSale, sort, page]);

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (value && value !== 'all') next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams({});
    setSearchInput('');
  };

  const activeFilterCount = [
    category !== 'all',
    Boolean(brand),
    Boolean(size),
    Boolean(color),
    Boolean(maxPrice),
    onSale,
    Boolean(q),
  ].filter(Boolean).length;

  const filterPanel = (
    <div className="space-y-6">
      {/* Categories */}
      <div>
        <h3 className="font-display font-bold text-xs uppercase tracking-widest text-[#62605A] mb-3">
          Catégorie
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => updateParam('category', 'all')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              category === 'all'
                ? 'bg-[#111110] text-white border-[#111110]'
                : 'bg-white border-[#E5E2DB] text-[#3F3E3A] hover:border-[#111110]'
            }`}
          >
            Toutes
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam('category', cat.slug)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                category === cat.slug
                  ? 'bg-[#111110] text-white border-[#111110]'
                  : 'bg-white border-[#E5E2DB] text-[#3F3E3A] hover:border-[#111110]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Sizes */}
      <div>
        <h3 className="font-display font-bold text-xs uppercase tracking-widest text-[#62605A] mb-3">
          Pointure (EU)
        </h3>
        <div className="grid grid-cols-5 gap-1.5">
          {(data?.facets.sizes || [36, 37, 38, 39, 40, 41, 42, 43, 44, 45]).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => updateParam('size', size === String(s) ? null : String(s))}
              className={`h-9 rounded-lg text-xs font-semibold tabular-nums border transition-colors cursor-pointer ${
                size === String(s)
                  ? 'bg-[#E14D2A] text-white border-[#E14D2A]'
                  : 'bg-white border-[#E5E2DB] text-[#111110] hover:border-[#111110]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Brands */}
      <div>
        <h3 className="font-display font-bold text-xs uppercase tracking-widest text-[#62605A] mb-3">
          Marque
        </h3>
        <select
          value={brand}
          onChange={(e) => updateParam('brand', e.target.value || null)}
          className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
        >
          <option value="">Toutes les marques</option>
          {(data?.facets.brands || []).map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {/* Colors */}
      {data && data.facets.colors.length > 0 && (
        <div>
          <h3 className="font-display font-bold text-xs uppercase tracking-widest text-[#62605A] mb-3">
            Couleur
          </h3>
          <div className="flex flex-wrap gap-2">
            {data.facets.colors.map((c) => {
              const selected = color.toLowerCase() === c.name.toLowerCase();
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => updateParam('color', selected ? null : c.name)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#111110] text-white border-[#111110]'
                      : 'bg-white border-[#E5E2DB] text-[#3F3E3A] hover:border-[#111110]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: c.hex }}
                  />
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price cap */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-display font-bold text-xs uppercase tracking-widest text-[#62605A]">
            Budget max
          </h3>
          <span className="text-xs font-semibold tabular-nums text-[#111110]">
            {maxPrice ? formatPrice(Number(maxPrice)) : 'Illimité'}
          </span>
        </div>
        <input
          type="range"
          min="30000"
          max="130000"
          step="5000"
          value={maxPrice || '130000'}
          onChange={(e) =>
            updateParam('maxPrice', Number(e.target.value) >= 130000 ? null : e.target.value)
          }
          className="w-full accent-[#E14D2A]"
        />
      </div>

      {/* On sale toggle */}
      <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer select-none">
        <input
          type="checkbox"
          checked={onSale}
          onChange={(e) => updateParam('onSale', e.target.checked ? 'true' : null)}
          className="w-4 h-4 accent-[#E14D2A] rounded"
        />
        Afficher uniquement les promotions
      </label>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#E5E2DB] bg-white text-xs font-semibold hover:bg-[#F1EFEA] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Réinitialiser les filtres ({activeFilterCount})
        </button>
      )}
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Title & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E2DB]">
        <div>
          <p className="text-xs uppercase tracking-widest font-semibold text-[#E14D2A] mb-1">
            Boutique SoleFlow
          </p>
          <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
            {category !== 'all'
              ? categories.find((c) => c.slug === category)?.name || 'Catalogue'
              : onSale
                ? 'Promotions'
                : 'Tout le catalogue'}
          </h1>
          <p className="text-sm text-[#62605A] mt-1 tabular-nums">
            {data ? `${data.pagination.total} paire(s) disponible(s)` : 'Chargement...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('q', searchInput.trim() || null);
            }}
            className="relative flex-1 sm:flex-none"
          >
            <Search className="w-4 h-4 text-[#78756E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Marque, modèle..."
              className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-full bg-white border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
            />
          </form>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#E5E2DB] text-sm font-medium cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filtres
            {activeFilterCount > 0 && (
              <span className="ml-0.5 w-5 h-5 rounded-full bg-[#E14D2A] text-white text-[10px] font-bold flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="px-4 py-2 rounded-full bg-white border border-[#E5E2DB] text-sm font-medium focus:outline-none focus:border-[#111110]"
          >
            <option value="featured">Pertinence</option>
            <option value="newest">Nouveautés</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="rating">Mieux notés</option>
          </select>
        </div>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 bg-white rounded-3xl border border-[#E5E2DB] p-5">
            {filterPanel}
          </div>
        </aside>

        {/* Results */}
        <div className="lg:col-span-9">
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-5">
              {q && (
                <button
                  type="button"
                  onClick={() => updateParam('q', null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111110] text-white text-xs cursor-pointer"
                >
                  « {q} » <X className="w-3 h-3" />
                </button>
              )}
              {size && (
                <button
                  type="button"
                  onClick={() => updateParam('size', null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E14D2A] text-white text-xs cursor-pointer"
                >
                  Pointure EU {size} <X className="w-3 h-3" />
                </button>
              )}
              {brand && (
                <button
                  type="button"
                  onClick={() => updateParam('brand', null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111110] text-white text-xs cursor-pointer"
                >
                  {brand} <X className="w-3 h-3" />
                </button>
              )}
              {color && (
                <button
                  type="button"
                  onClick={() => updateParam('color', null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111110] text-white text-xs cursor-pointer"
                >
                  {color} <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-80 rounded-2xl bg-[#ECEAE4] animate-pulse" />
              ))}
            </div>
          ) : data && data.products.length > 0 ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
                {data.products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-10">
                  {Array.from({ length: data.pagination.totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        const next = new URLSearchParams(searchParams);
                        next.set('page', String(p));
                        setSearchParams(next);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`w-9 h-9 rounded-full text-sm font-semibold tabular-nums cursor-pointer ${
                        p === data.pagination.page
                          ? 'bg-[#111110] text-white'
                          : 'bg-white border border-[#E5E2DB] hover:border-[#111110]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="bg-white rounded-3xl border border-[#E5E2DB] py-16 px-6 text-center">
              <p className="font-display font-bold text-xl mb-2">Aucune paire trouvée</p>
              <p className="text-sm text-[#62605A] mb-6">
                Essayez d’élargir vos filtres ou de choisir une autre pointure.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-full bg-[#111110] text-white text-sm font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer"
              >
                Voir tout le catalogue
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="absolute inset-0 bg-[#111110]/45"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="animate-drawer-in relative w-full max-w-xs bg-[#F8F7F4] h-full overflow-y-auto p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#E5E2DB]">
              <h2 className="font-display font-bold text-lg">Filtres</h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-full hover:bg-[#ECEAE4]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filterPanel}
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="w-full mt-6 py-3 rounded-full bg-[#111110] text-white font-semibold text-sm"
            >
              Afficher {data?.pagination.total ?? 0} résultat(s)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
