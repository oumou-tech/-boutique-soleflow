import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronRight,
  Heart,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Product, ProductVariant, Review } from '../types';
import { useStore } from '../context/StoreContext';
import { discountPercent, formatDate, formatPrice } from '../lib/format';
import { ProductCard } from '../components/ProductCard';
import { SizeGuideModal } from '../components/SizeGuideModal';

export function ProductDetailPage() {
  const { id } = useParams();
  const { user, wishlistIds, toggleWishlist, addToCart, toast } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState<number | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ product: Product; related: Product[] }>(`/products/${id}`)
      .then((res) => {
        setProduct(res.product);
        setRelated(res.related);
        setActiveImage(res.product.primaryImage);
        const defaultColor = res.product.colors[0]?.name || '';
        setSelectedColor(defaultColor);
        // Prefer user's default size if available in stock
        const preferred =
          user?.defaultSize &&
          res.product.variants.find(
            (v) => v.color === defaultColor && v.size === user.defaultSize && v.stockQuantity > 0
          );
        const firstAvail =
          preferred ||
          res.product.variants.find((v) => v.color === defaultColor && v.stockQuantity > 0) ||
          res.product.variants.find((v) => v.color === defaultColor);
        setSelectedSize(firstAvail ? firstAvail.size : null);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
    window.scrollTo({ top: 0 });
  }, [id, user?.defaultSize]);

  const colorVariants = useMemo(() => {
    if (!product) return [];
    return product.variants
      .filter((v) => v.color === selectedColor)
      .sort((a, b) => a.size - b.size);
  }, [product, selectedColor]);

  const selectedVariant: ProductVariant | undefined = useMemo(() => {
    return colorVariants.find((v) => v.size === selectedSize);
  }, [colorVariants, selectedSize]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    try {
      const data = await apiRequest<{ review: Review }>(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: reviewRating,
          title: reviewTitle.trim() || undefined,
          comment: reviewComment.trim(),
        }),
      });
      setProduct((prev) =>
        prev
          ? {
              ...prev,
              reviews: [data.review, ...(prev.reviews || [])],
              reviewCount: prev.reviewCount + 1,
            }
          : prev
      );
      setReviewTitle('');
      setReviewComment('');
      toast('Merci ! Votre avis a été publié.');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erreur', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
        <div className="aspect-square rounded-3xl bg-[#ECEAE4] animate-pulse" />
        <div className="space-y-4">
          <div className="h-6 w-28 bg-[#ECEAE4] rounded animate-pulse" />
          <div className="h-12 w-3/4 bg-[#ECEAE4] rounded animate-pulse" />
          <div className="h-40 w-full bg-[#ECEAE4] rounded-2xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display font-bold text-3xl mb-3">Produit introuvable</h1>
        <p className="text-[#62605A] mb-6">Cette paire n’est plus disponible au catalogue.</p>
        <Link
          to="/catalogue"
          className="inline-flex px-6 py-3 rounded-full bg-[#111110] text-white font-semibold text-sm"
        >
          Retour au catalogue
        </Link>
      </div>
    );
  }

  const isFav = wishlistIds.has(product.id);
  const promo = discountPercent(
    selectedVariant?.effectivePrice ?? product.basePrice,
    product.originalPrice
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-[#62605A] mb-6">
        <Link to="/" className="hover:text-[#111110]">
          Accueil
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/catalogue" className="hover:text-[#111110]">
          Catalogue
        </Link>
        {product.categorySlug && (
          <>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link
              to={`/catalogue?category=${product.categorySlug}`}
              className="hover:text-[#111110]"
            >
              {product.categoryName}
            </Link>
          </>
        )}
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#111110] font-medium truncate">{product.name}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Gallery */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative rounded-3xl overflow-hidden bg-[#F2F0EB] border border-[#E5E2DB] aspect-[4/3.4]">
            <img
              src={activeImage || product.primaryImage}
              alt={`${product.brand} ${product.name}`}
              className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
            />
            {promo > 0 && (
              <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#E14D2A] text-white text-xs font-bold">
                -{promo}%
              </span>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.url)}
                  className={`w-20 h-20 rounded-2xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                    activeImage === img.url
                      ? 'border-[#E14D2A] shadow-sm'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.url} alt={img.alt} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Buy Box */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs uppercase tracking-widest font-bold text-[#E14D2A]">
                {product.brand} · {product.categoryName}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#E14D2A] text-[#E14D2A]" />
                {product.rating.toFixed(1)}
                <span className="text-[#62605A] font-normal">({product.reviewCount} avis)</span>
              </span>
            </div>

            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight leading-tight">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 mt-3">
              <span className="font-display font-bold text-2xl sm:text-3xl tabular-nums">
                {formatPrice(selectedVariant?.effectivePrice ?? product.basePrice)}
              </span>
              {product.originalPrice && product.originalPrice > product.basePrice && (
                <span className="text-base text-[#8E8B84] line-through tabular-nums">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
            </div>
          </div>

          <p className="text-sm text-[#4D4B45] leading-relaxed">{product.description}</p>

          {/* Color Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">Couleur</span>
              <span className="text-[#62605A]">{selectedColor}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((c) => {
                const active = selectedColor === c.name;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSelectedColor(c.name)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                      active
                        ? 'border-[#111110] bg-[#111110] text-white'
                        : 'border-[#E5E2DB] bg-white text-[#111110] hover:border-[#111110]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/40"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selector */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">Choisir votre pointure (EU)</span>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E14D2A] hover:underline cursor-pointer"
              >
                <Ruler className="w-3.5 h-3.5" />
                Guide des tailles
              </button>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {colorVariants.map((variant) => {
                const soldOut = variant.stockQuantity <= 0;
                const active = selectedSize === variant.size;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => setSelectedSize(variant.size)}
                    className={`h-11 rounded-xl border text-sm font-semibold tabular-nums transition-all ${
                      soldOut
                        ? 'border-[#ECEAE4] bg-[#F4F3EF] text-[#B8B4AA] line-through cursor-not-allowed'
                        : active
                          ? 'border-[#111110] bg-[#111110] text-white shadow-sm cursor-pointer'
                          : 'border-[#E5E2DB] bg-white text-[#111110] hover:border-[#111110] cursor-pointer'
                    }`}
                  >
                    {variant.size}
                  </button>
                );
              })}
            </div>

            {/* Real-time Stock Indicator */}
            {selectedVariant && (
              <div className="flex items-center gap-2 text-xs pt-1">
                <span
                  className={`w-2 h-2 rounded-full ${
                    selectedVariant.stockQuantity === 0
                      ? 'bg-red-500'
                      : selectedVariant.stockQuantity <= 5
                        ? 'bg-amber-500'
                        : 'bg-[#176A4D]'
                  }`}
                />
                {selectedVariant.stockQuantity === 0 ? (
                  <span className="text-red-700 font-medium">Rupture de stock</span>
                ) : selectedVariant.stockQuantity <= 5 ? (
                  <span className="text-amber-800 font-medium">
                    Dépêchez-vous — plus que {selectedVariant.stockQuantity} paire(s) en stock
                  </span>
                ) : (
                  <span className="text-[#176A4D] font-medium">
                    En stock ({selectedVariant.stockQuantity} paires disponibles) · SKU{' '}
                    {selectedVariant.sku}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* CTA Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              disabled={!selectedVariant || selectedVariant.stockQuantity <= 0}
              onClick={() => selectedVariant && addToCart(product, selectedVariant, 1)}
              className="flex-1 py-4 px-6 rounded-full bg-[#111110] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#E14D2A] disabled:bg-[#CFCBC2] disabled:cursor-not-allowed transition-colors cursor-pointer shadow-sm"
            >
              <ShoppingBag className="w-4 h-4" />
              {selectedVariant && selectedVariant.stockQuantity > 0
                ? 'Ajouter au panier'
                : 'Pointure épuisée'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Favoris"
              className={`w-14 h-14 rounded-full border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isFav
                  ? 'bg-[#E14D2A] border-[#E14D2A] text-white'
                  : 'bg-white border-[#E5E2DB] text-[#111110] hover:border-[#111110]'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFav ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Details & Guarantees */}
          <div className="rounded-2xl bg-white border border-[#E5E2DB] p-4 space-y-2.5 text-xs text-[#4D4B45]">
            {product.material && (
              <div className="flex items-center justify-between pb-2 border-b border-[#EFECE6]">
                <span className="text-[#78756E]">Matière</span>
                <span className="font-semibold text-[#111110]">{product.material}</span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#E14D2A] shrink-0" />
              <span>Livraison standard offerte dès 60 000 FCFA (Express 24h disponible)</span>
            </div>
            <div className="flex items-center gap-2.5">
              <RotateCcw className="w-4 h-4 text-[#111110] shrink-0" />
              <span>Échange de pointure gratuit pendant 30 jours</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#176A4D] shrink-0" />
              <span>Authenticité garantie · Mobile Money, Carte ou Paiement à la livraison</span>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="mt-16 pt-12 border-t border-[#E5E2DB] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-5">
          <div>
            <h2 className="font-display font-bold text-2xl">Avis clients</h2>
            <div className="flex items-center gap-2 mt-2">
              <div className="flex items-center">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= Math.round(product.rating)
                        ? 'fill-[#E14D2A] text-[#E14D2A]'
                        : 'text-[#D4D0C7]'
                    }`}
                  />
                ))}
              </div>
              <span className="font-display font-bold text-lg tabular-nums">
                {product.rating.toFixed(1)}/5
              </span>
              <span className="text-sm text-[#62605A]">({product.reviewCount} avis)</span>
            </div>
          </div>

          {user ? (
            <form
              onSubmit={handleReviewSubmit}
              className="bg-white rounded-3xl border border-[#E5E2DB] p-5 space-y-4"
            >
              <h3 className="font-display font-semibold text-base">Partager votre avis</h3>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setReviewRating(n)}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        n <= reviewRating ? 'fill-[#E14D2A] text-[#E14D2A]' : 'text-[#D4D0C7]'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Titre (ex. Très confortable)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
              />
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Parlez du confort, de la pointure, de la qualité..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E5E2DB] text-sm focus:outline-none focus:border-[#111110]"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="px-5 py-2.5 rounded-full bg-[#111110] text-white text-sm font-semibold hover:bg-[#E14D2A] transition-colors cursor-pointer disabled:opacity-50"
              >
                {submittingReview ? 'Publication...' : 'Publier mon avis'}
              </button>
            </form>
          ) : (
            <div className="bg-white rounded-2xl border border-[#E5E2DB] p-5 text-sm text-[#62605A]">
              <Link to="/compte" className="font-semibold text-[#E14D2A] hover:underline">
                Connectez-vous
              </Link>{' '}
              pour laisser un avis sur ce modèle.
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          {(product.reviews || []).length === 0 ? (
            <p className="text-sm text-[#62605A]">Aucun avis pour le moment.</p>
          ) : (
            (product.reviews || []).map((rev) => (
              <div
                key={rev.id}
                className="bg-white rounded-2xl border border-[#E5E2DB] p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold text-sm">{rev.authorName}</span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#176A4D] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Achat vérifié
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-[#78756E]">{formatDate(rev.createdAt)}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`w-3.5 h-3.5 ${
                        n <= rev.rating ? 'fill-[#E14D2A] text-[#E14D2A]' : 'text-[#D4D0C7]'
                      }`}
                    />
                  ))}
                </div>
                {rev.title && <p className="font-semibold text-sm">{rev.title}</p>}
                <p className="text-sm text-[#4D4B45] leading-relaxed">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#E5E2DB]">
          <h2 className="font-display font-bold text-2xl mb-6">Vous aimerez aussi</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <SizeGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onSelectSize={(eu) => {
          const match = colorVariants.find((v) => v.size === eu && v.stockQuantity > 0);
          if (match) setSelectedSize(match.size);
        }}
      />
    </div>
  );
}
