import { useMemo, useState } from 'react';
import { Search, Plus, Check } from 'lucide-react';
import { formatInr, type Product, type ProductCategory } from '../data/catalog';

interface CatalogueSectionProps {
  products: Product[];
  loading: boolean;
  isAdmin: boolean;
  onSeedCatalogue: () => Promise<void>;
  onAddToCart: (product: Product) => void;
}

const CATEGORIES: ('All' | ProductCategory)[] = [
  'All',
  'Single Origin',
  'Subscription',
  'Tea & Botanicals',
  'Living & Objects',
];

function ProductFallbackArtwork({ kind, title }: { kind: string; title: string }) {
  if (kind === 'svg:araku') {
    return (
      <div
        className="w-full h-full bg-[#f0ece3] flex flex-col items-center justify-center p-8 text-[#121212]"
        aria-label={title}
      >
        <svg viewBox="0 0 240 180" className="w-full max-w-[200px] h-auto" role="img" aria-hidden="true">
          <rect x="44" y="20" width="152" height="140" fill="#fbfbfb" stroke="#121212" strokeWidth="1.2" />
          <path d="M58 118 Q102 82 132 104 T182 88" fill="none" stroke="#8C6D4F" strokeWidth="1.5" />
          <path d="M58 134 Q102 98 132 120 T182 104" fill="none" stroke="#121212" strokeWidth="1" />
          <circle cx="160" cy="54" r="14" fill="#C9A882" />
          <text x="120" y="148" textAnchor="middle" fontFamily="monospace" fontSize="9" fill="#121212">
            ARAKU VALLEY · 1,350M
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div
      className="w-full h-full bg-[#f0ece3] flex flex-col items-center justify-center p-8 text-[#121212]"
      aria-label={title}
    >
      <svg viewBox="0 0 240 180" className="w-full max-w-[200px] h-auto" role="img" aria-hidden="true">
        <circle cx="96" cy="92" r="36" fill="#C8A97E" stroke="#121212" strokeWidth="1.2" />
        <circle cx="96" cy="92" r="26" fill="#B59365" />
        <line x1="132" y1="92" x2="200" y2="92" stroke="#121212" strokeWidth="3.5" strokeLinecap="round" />
        <text x="120" y="154" textAnchor="middle" fontFamily="monospace" fontSize="9" fill="#121212">
          15G SOLID BRASS MEASURE
        </text>
      </svg>
    </div>
  );
}

export function CatalogueSection({
  products,
  loading,
  isAdmin,
  onSeedCatalogue,
  onAddToCart,
}: CatalogueSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [addedId, setAddedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [seeding, setSeeding] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.origin.toLowerCase().includes(q) ||
        item.tastingNotes.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleAdd = (product: Product) => {
    onAddToCart(product);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1200);
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedCatalogue();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <section id="catalogue" className="border-t border-[#e4e0d8] bg-[#fbfbfb]">
      <div className="max-w-[1200px] mx-auto px-6 py-20 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-xl">
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
              02. Curated Provisions Catalogue
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-medium tracking-tight text-[#121212]">
              Roastery lots &amp; quiet Indian objects
            </h2>
            <p className="text-[15px] text-[#4a443c] leading-relaxed">
              Every lot and domestic object is priced in Indian Rupees inclusive of thoughtful
              packaging, with complimentary pan-India dispatch above ₹1,500.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-[#7c7366] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search catalogue..."
                aria-label="Search catalogue"
                className="w-full pl-10 pr-3.5 py-2.5 bg-[#f6f4ef] border border-[#e4e0d8] text-sm text-[#121212] placeholder:text-[#8c8376] focus:outline-none focus:border-[#121212]"
              />
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="px-4 py-2.5 border border-[#d6d0c4] bg-[#f6f4ef] text-xs font-medium text-[#121212] hover:border-[#121212] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {seeding ? 'Syncing Catalogue...' : 'Sync Starter Catalogue'}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#ece8df] pb-4" role="tablist" aria-label="Catalogue categories">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#121212] text-[#fbfbfb]'
                    : 'text-[#5c5346] hover:text-[#121212] hover:bg-[#f3f0ea]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-4 animate-pulse">
                <div className="aspect-[4/3] bg-[#f0ece3]" />
                <div className="h-4 bg-[#f0ece3] w-2/3" />
                <div className="h-3 bg-[#f0ece3] w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center border border-[#e4e0d8] bg-[#f6f4ef]">
            <p className="text-sm text-[#4a443c] mb-3">
              No provisions matched your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="px-4 py-2 border border-[#121212] text-xs font-medium text-[#121212] hover:bg-[#121212] hover:text-[#fbfbfb] transition-colors cursor-pointer"
            >
              Reset Catalogue Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {filteredProducts.map((product) => {
              const isSvgProduct = product.imageUrl.startsWith('svg:') || failedImages[product.id];
              const isLowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;
              const isOutOfStock = product.stockQuantity <= 0;
              const isJustAdded = addedId === product.id;

              return (
                <article
                  key={product.id}
                  className="group flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div className="aspect-[4/3] bg-[#f3f0ea] overflow-hidden border border-[#ece8df] mb-4">
                      {isSvgProduct ? (
                        <ProductFallbackArtwork kind={product.imageUrl} title={product.title} />
                      ) : (
                        <img
                          src={product.imageUrl}
                          alt={product.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-[#6e6559] mb-1.5">
                      <span className="uppercase tracking-wider">{product.category}</span>
                      <span className="font-mono-tabular">
                        {isOutOfStock
                          ? 'Sold out'
                          : isLowStock
                            ? `Low stock · ${product.stockQuantity} left`
                            : `${product.stockQuantity} in stock`}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-4 mb-2">
                      <h3 className="text-base font-semibold text-[#121212] leading-snug">
                        {product.title}
                      </h3>
                      <span className="font-mono-tabular text-[15px] font-medium text-[#121212] shrink-0">
                        {formatInr(product.priceInr)}
                      </span>
                    </div>

                    <p className="text-xs text-[#6e6559] mb-2">
                      {product.origin} · {product.weight}
                    </p>
                    <p className="text-sm text-[#4a443c] leading-relaxed mb-4">
                      {product.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#ece8df] flex items-center justify-between gap-4">
                    <span className="text-xs text-[#6e6559] truncate">{product.tastingNotes}</span>
                    <button
                      type="button"
                      disabled={isOutOfStock}
                      onClick={() => handleAdd(product)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#121212] text-[#fbfbfb] text-xs font-medium hover:bg-[#2c2a26] disabled:bg-[#cfc9be] disabled:text-[#6e6559] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isJustAdded ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add to Bag</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
