import { useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../lib/format';

export function CartDrawer() {
  const { cart, isCartOpen, setCartOpen, updateCartQuantity, removeFromCart } = useStore();
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  const progress = Math.min(
    100,
    Math.round((cart.subtotal / cart.freeShippingThreshold) * 100)
  );

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-[#111110]/45 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      />

      <aside className="animate-drawer-in relative w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#E5E2DB]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5E2DB]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5" />
            <h2 className="font-display font-bold text-lg">
              Mon panier{' '}
              <span className="text-[#62605A] font-normal text-sm tabular-nums">
                ({cart.itemCount})
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="p-2 rounded-full hover:bg-[#F1EFEA] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Bar */}
        <div className="px-5 py-3 bg-[#F8F7F4] border-b border-[#E5E2DB]">
          <div className="flex items-center gap-2 text-xs text-[#3F3E3A] mb-1.5">
            <Truck className="w-4 h-4 text-[#E14D2A] shrink-0" />
            {cart.freeShippingRemaining > 0 ? (
              <span>
                Plus que{' '}
                <strong className="tabular-nums">{formatPrice(cart.freeShippingRemaining)}</strong>{' '}
                pour la livraison offerte
              </span>
            ) : (
              <span className="text-[#176A4D] font-medium">
                Félicitations ! Livraison standard offerte
              </span>
            )}
          </div>
          <div className="w-full h-1.5 bg-[#E5E2DB] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                cart.freeShippingRemaining === 0 ? 'bg-[#176A4D]' : 'bg-[#E14D2A]'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-16 h-16 rounded-2xl bg-[#F1EFEA] flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-[#8E8B84]" />
              </div>
              <p className="font-display font-semibold text-lg mb-1">Votre panier est vide</p>
              <p className="text-sm text-[#62605A] max-w-[240px] mb-6">
                Découvrez nos dernières sorties et trouvez la paire idéale à votre pointure.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/catalogue');
                }}
                className="px-5 py-2.5 rounded-full bg-[#111110] text-white text-sm font-medium hover:bg-[#E14D2A] transition-colors cursor-pointer"
              >
                Explorer le catalogue
              </button>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.variantId}
                className="flex gap-3.5 pb-4 border-b border-[#EFECE6] last:border-0"
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-20 h-20 rounded-xl object-cover bg-[#F1EFEA] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] uppercase tracking-wider text-[#62605A] font-medium">
                        {item.brand}
                      </p>
                      <p className="font-display font-semibold text-sm truncate">{item.name}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item)}
                      className="p-1 text-[#8E8B84] hover:text-red-600 transition-colors cursor-pointer"
                      aria-label="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[#62605A] mt-1">
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: item.colorHex }}
                      />
                      {item.color}
                    </span>
                    <span>·</span>
                    <span className="font-medium text-[#111110]">EU {item.size}</span>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#E5E2DB] rounded-full overflow-hidden">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item, item.quantity - 1)}
                        className="p-1.5 hover:bg-[#F1EFEA] transition-colors cursor-pointer"
                        aria-label="Diminuer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item, item.quantity + 1)}
                        disabled={item.quantity >= item.stockQuantity}
                        className="p-1.5 hover:bg-[#F1EFEA] transition-colors disabled:opacity-35 cursor-pointer"
                        aria-label="Augmenter"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-display font-bold text-sm tabular-nums">
                      {formatPrice(item.lineTotal)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {cart.items.length > 0 && (
          <div className="p-5 border-t border-[#E5E2DB] bg-[#F8F7F4] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#62605A]">Sous-total</span>
              <span className="font-display font-bold text-lg tabular-nums">
                {formatPrice(cart.subtotal)}
              </span>
            </div>
            <p className="text-xs text-[#62605A]">
              Codes promo (<span className="font-medium text-[#111110]">SOLE10</span>,{' '}
              <span className="font-medium text-[#111110]">BIENVENUE15</span>) applicables à l’étape suivante.
            </p>
            <button
              type="button"
              onClick={handleCheckout}
              className="w-full py-3.5 px-5 rounded-full bg-[#111110] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#E14D2A] transition-colors cursor-pointer"
            >
              Passer à la commande
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
