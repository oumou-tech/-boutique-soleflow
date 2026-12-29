import { Link } from 'react-router-dom';
import { Heart, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { discountPercent, formatPrice } from '../lib/format';
import type { Product } from '../types';

export function ProductCard({ product }: { product: Product }) {
  const { wishlistIds, toggleWishlist } = useStore();
  const isFav = wishlistIds.has(product.id);
  const promo = discountPercent(product.basePrice, product.originalPrice);

  return (
    <article className="product-card group bg-white rounded-2xl border border-[#E5E2DB]/90 overflow-hidden flex flex-col hover:border-[#CBC6BC] transition-all duration-200 hover:shadow-[0_12px_30px_-14px_rgba(17,17,16,0.18)]">
      <div className="relative aspect-[4/3.4] bg-[#F2F0EB] overflow-hidden product-img-wrap">
        <Link to={`/produit/${product.slug}`} className="block w-full h-full">
          <img
            src={product.primaryImage}
            alt={`${product.brand} ${product.name}`}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          {promo > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#E14D2A] text-white text-[11px] font-bold tracking-tight">
              -{promo}%
            </span>
          )}
          {product.isNew && (
            <span className="px-2 py-0.5 rounded-full bg-[#111110] text-white text-[10px] font-semibold uppercase tracking-wider">
              Nouveau
            </span>
          )}
          {product.totalStock > 0 && product.totalStock <= 8 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-semibold">
              Stock limité
            </span>
          )}
        </div>

        {/* Wishlist toggle */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          className={`absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm border transition-all cursor-pointer ${
            isFav
              ? 'bg-[#E14D2A] border-[#E14D2A] text-white'
              : 'bg-white/85 border-[#E5E2DB] text-[#111110] hover:bg-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-[#62605A]">
            {product.brand}
          </span>
          {product.reviewCount > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#3F3E3A] tabular-nums">
              <Star className="w-3 h-3 fill-[#E14D2A] text-[#E14D2A]" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>

        <Link
          to={`/produit/${product.slug}`}
          className="font-display font-semibold text-[15px] leading-snug text-[#111110] group-hover:text-[#E14D2A] transition-colors line-clamp-1"
        >
          {product.name}
        </Link>

        {/* Color swatches + size summary */}
        <div className="flex items-center justify-between gap-2 mt-2 mb-3">
          <div className="flex items-center gap-1.5">
            {product.colors.slice(0, 4).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="w-3 h-3 rounded-full border border-black/15"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
          <span className="text-[11px] text-[#78756E] tabular-nums">
            {product.availableSizes.length > 0
              ? `EU ${product.availableSizes[0]}–${product.availableSizes[product.availableSizes.length - 1]}`
              : 'Épuisé'}
          </span>
        </div>

        <div className="mt-auto flex items-baseline gap-2">
          <span className="font-display font-bold text-base tabular-nums text-[#111110]">
            {formatPrice(product.basePrice)}
          </span>
          {product.originalPrice && product.originalPrice > product.basePrice && (
            <span className="text-xs text-[#8E8B84] line-through tabular-nums">
              {formatPrice(product.originalPrice)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
