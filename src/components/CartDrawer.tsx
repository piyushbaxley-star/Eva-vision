import { Minus, Plus, Trash2, X } from 'lucide-react';
import { formatInr, type CartItem } from '../data/catalog';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.priceInr * item.quantity, 0);
  const gst = Math.round(subtotal * 0.05);
  const shipping = subtotal === 0 || subtotal >= 1500 ? 0 : 120;
  const total = subtotal + gst + shipping;
  const remainingForFreeShipping = Math.max(0, 1500 - subtotal);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#121212]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-md bg-[#fbfbfb] h-full flex flex-col border-l border-[#e4e0d8]">
        <div className="px-6 py-5 border-b border-[#e4e0d8] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-medium text-[#121212]">Your Bag</h2>
            <p className="text-xs text-[#6e6559]">
              {items.reduce((acc, i) => acc + i.quantity, 0)} items selected
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="p-2 text-[#4a443c] hover:text-[#121212] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#f3f0ea] border-b border-[#e4e0d8] text-xs text-[#4a443c]">
            {remainingForFreeShipping === 0
              ? 'Complimentary pan-India shipping unlocked.'
              : `Add ${formatInr(remainingForFreeShipping)} more for complimentary pan-India shipping.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm text-[#4a443c]">Your provisions bag is currently empty.</p>
              <a
                href="#catalogue"
                onClick={onClose}
                className="inline-block px-5 py-2.5 border border-[#121212] text-xs font-medium text-[#121212] hover:bg-[#121212] hover:text-[#fbfbfb] transition-colors"
              >
                Explore Catalogue
              </a>
            </div>
          ) : (
            items.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="pb-5 border-b border-[#ece8df] flex items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs uppercase tracking-wider text-[#6e6559]">
                    {product.category}
                  </p>
                  <h3 className="text-sm font-semibold text-[#121212] leading-snug">
                    {product.title}
                  </h3>
                  <p className="text-xs text-[#6e6559]">{product.weight}</p>

                  <div className="pt-2 flex items-center gap-3">
                    <div className="inline-flex items-center border border-[#d6d0c4] bg-[#fbfbfb]">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, -1)}
                        aria-label={`Decrease quantity of ${product.title}`}
                        className="p-1.5 text-[#4a443c] hover:text-[#121212] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono-tabular text-[#121212]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(product.id, 1)}
                        aria-label={`Increase quantity of ${product.title}`}
                        className="p-1.5 text-[#4a443c] hover:text-[#121212] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveItem(product.id)}
                      aria-label={`Remove ${product.title}`}
                      className="text-xs text-[#6e6559] hover:text-[#8f2d24] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <p className="font-mono-tabular text-sm font-medium text-[#121212] shrink-0">
                  {formatInr(product.priceInr * quantity)}
                </p>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-[#e4e0d8] bg-[#f6f4ef] space-y-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#4a443c]">
                <span>Subtotal</span>
                <span className="font-mono-tabular text-[#121212]">{formatInr(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#4a443c]">
                <span>Estimated GST (5%)</span>
                <span className="font-mono-tabular text-[#121212]">{formatInr(gst)}</span>
              </div>
              <div className="flex justify-between text-[#4a443c]">
                <span>Shipping</span>
                <span className="font-mono-tabular text-[#121212]">
                  {shipping === 0 ? 'Complimentary' : formatInr(shipping)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#dcd6ca] flex justify-between font-semibold text-[#121212]">
                <span>Total (INR)</span>
                <span className="font-mono-tabular">{formatInr(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full py-3.5 bg-[#121212] text-[#fbfbfb] text-sm font-medium hover:bg-[#2c2a26] transition-colors cursor-pointer"
            >
              Proceed to Indian Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
