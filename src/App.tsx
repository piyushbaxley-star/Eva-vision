import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  ensureUserProfile,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { STARTER_PRODUCTS, type CartItem, type Product } from './data/catalog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { WaitlistSection, type WaitlistRecord } from './components/WaitlistSection';
import { CatalogueSection } from './components/CatalogueSection';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { LayerStudioSection, type SavedLabelDesign } from './components/LayerStudioSection';
import { AccountSection, type OrderRecord } from './components/AccountSection';

const HERO_IMAGE = '/src/assets/images/hero_roastery_morning_1797602749120.jpg';

function KovaRoasteryApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>(STARTER_PRODUCTS);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [labelDesigns, setLabelDesigns] = useState<SavedLabelDesign[]>([]);
  const [loadedDesign, setLoadedDesign] = useState<{
    title: string;
    roastName: string;
    svgContent: string;
  } | null>(null);

  const isAdmin = Boolean(user?.email === ADMIN_EMAIL && user?.emailVerified);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void ensureUserProfile(nextUser);
      }
    });
    return unsubscribe;
  }, []);

  // 2. Fetch live storefront products from Firestore with fallback to starter catalogue
  useEffect(() => {
    let active = true;
    async function loadProducts() {
      setLoadingProducts(true);
      try {
        const q = query(collection(db, 'products'), limit(30));
        const snap = await getDocs(q);
        if (!active) return;
        if (!snap.empty) {
          const fetched: Product[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              title: String(data.title || ''),
              priceInr: Number(data.priceInr || 0),
              category: data.category as Product['category'],
              imageUrl: String(data.imageUrl || ''),
              stockQuantity: Number(data.stockQuantity ?? 0),
              description: String(data.description || ''),
              origin: String(data.origin || ''),
              tastingNotes: String(data.tastingNotes || ''),
              weight: String(data.weight || ''),
            };
          });
          setProducts(fetched);
        } else {
          setProducts(STARTER_PRODUCTS);
        }
      } catch (err) {
        console.warn('Using local fallback catalogue:', err);
        if (active) setProducts(STARTER_PRODUCTS);
      } finally {
        if (active) setLoadingProducts(false);
      }
    }
    void loadProducts();
    return () => {
      active = false;
    };
  }, []);

  // 3. Load signed-in user's waitlist, orders, and label designs
  useEffect(() => {
    if (!authReady || !user?.uid) {
      setWaitlistEntries([]);
      setOrders([]);
      setLabelDesigns([]);
      return;
    }

    const uid = user.uid;
    let active = true;

    async function loadUserRecords() {
      try {
        const wlQuery = query(
          collection(db, 'waitlist_entries'),
          where('uid', '==', uid),
          limit(25),
        );
        const wlSnap = await getDocs(wlQuery);
        if (active) {
          setWaitlistEntries(
            wlSnap.docs.map((d) => ({
              id: d.id,
              uid: String(d.data().uid),
              fullName: String(d.data().fullName),
              email: String(d.data().email),
              neighbourhood: String(d.data().neighbourhood),
              roastPreference: d.data().roastPreference,
              grindStyle: d.data().grindStyle,
              cadence: d.data().cadence,
              notes: String(d.data().notes || ''),
              status: d.data().status,
            })),
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'waitlist_entries');
      }

      try {
        const ordQuery = query(collection(db, 'orders'), where('uid', '==', uid), limit(25));
        const ordSnap = await getDocs(ordQuery);
        if (active) {
          setOrders(
            ordSnap.docs.map((d) => ({
              id: d.id,
              uid: String(d.data().uid),
              customerName: String(d.data().customerName),
              city: String(d.data().city),
              state: String(d.data().state),
              deliveryPincode: String(d.data().deliveryPincode),
              paymentMethod: String(d.data().paymentMethod),
              totalAmountInr: Number(d.data().totalAmountInr || 0),
              itemCount: Number(d.data().itemCount || 1),
              summaryLabel: String(d.data().summaryLabel || ''),
              status: String(d.data().status || 'confirmed'),
            })),
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }

      try {
        const lblQuery = query(
          collection(db, 'label_designs'),
          where('uid', '==', uid),
          limit(25),
        );
        const lblSnap = await getDocs(lblQuery);
        if (active) {
          setLabelDesigns(
            lblSnap.docs.map((d) => ({
              id: d.id,
              uid: String(d.data().uid),
              title: String(d.data().title),
              roastName: String(d.data().roastName),
              svgContent: String(d.data().svgContent),
              layerCount: Number(d.data().layerCount || 1),
            })),
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'label_designs');
      }
    }

    void loadUserRecords();
    return () => {
      active = false;
    };
  }, [authReady, user?.uid]);

  const handleRequireSignIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const signedIn = await signInWithGoogle();
      setUser(signedIn);
      return signedIn;
    } catch {
      return null;
    }
  };

  const handleSeedCatalogue = async () => {
    if (!isAdmin) return;
    const batch = writeBatch(db);
    STARTER_PRODUCTS.forEach((p) => {
      batch.set(doc(db, 'products', p.id), {
        ...p,
        createdAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
      setProducts(STARTER_PRODUCTS);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  };

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(i.quantity + 1, Math.max(1, product.stockQuantity)) }
            : i,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveCartItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleOrderConfirmed = (orderId: string) => {
    const subtotal = cart.reduce((sum, i) => sum + i.product.priceInr * i.quantity, 0);
    const totalAmountInr = subtotal + Math.round(subtotal * 0.05) + (subtotal >= 1500 ? 0 : 120);
    const summaryLabel =
      cart.length === 1
        ? `${cart[0].product.title} × ${cart[0].quantity}`
        : `${cart[0]?.product.title || 'Order'} + ${cart.length - 1} more`;

    if (user) {
      setOrders((prev) => [
        {
          id: orderId,
          uid: user.uid,
          customerName: user.displayName || 'Member',
          city: 'India',
          state: '',
          deliveryPincode: '560038',
          paymentMethod: 'upi',
          totalAmountInr,
          itemCount: cart.reduce((sum, i) => sum + i.quantity, 0),
          summaryLabel,
          status: 'confirmed',
        },
        ...prev,
      ]);
    }
    setCart([]);
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#fbfbfb] text-[#121212]">
      <Header
        user={user}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onSignIn={() => {
          void handleRequireSignIn();
        }}
      />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-6 pt-12 pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between py-2 space-y-8">
              <div className="space-y-5">
                <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
                  Indiranagar · Bengaluru
                </p>
                <h1
                  className="font-display font-medium tracking-tight text-[#121212] leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', textWrap: 'balance' }}
                >
                  A calm neighbourhood roastery &amp; domestic provisions store.
                </h1>
                <p className="text-[16px] text-[#4a443c] leading-relaxed max-w-md">
                  Single-estate Indian coffees roasted weekly in small cast-iron drums, alongside
                  quiet objects crafted for slower mornings.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#waitlist"
                  className="px-6 py-3.5 bg-[#121212] text-[#fbfbfb] text-sm font-medium hover:bg-[#2c2a26] transition-colors whitespace-nowrap shrink-0"
                >
                  Join Subscription Waitlist
                </a>
                <a
                  href="#catalogue"
                  className="px-5 py-3.5 border border-[#d6d0c4] text-sm font-medium text-[#121212] hover:border-[#121212] transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Catalogue
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="aspect-[16/9] lg:aspect-auto lg:h-full min-h-[340px] bg-[#ede9e0] border border-[#e4e0d8] overflow-hidden">
                <img
                  src={HERO_IMAGE}
                  alt="Barista pouring filtered Indian coffee over a travertine counter inside Kova Roastery"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-column craft specification strip below hero */}
          <div className="mt-12 pt-8 border-t border-[#e4e0d8] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-1.5">
              <p className="text-xs font-mono-tabular text-[#6e6559]">01. Roast Rhythm</p>
              <p className="text-sm font-medium text-[#121212]">Tuesdays · 12 kg Drum Batches</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-mono-tabular text-[#6e6559]">02. Direct Estates</p>
              <p className="text-sm font-medium text-[#121212]">Chikmagalur, Araku &amp; Coorg</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-mono-tabular text-[#6e6559]">03. Domestic Objects</p>
              <p className="text-sm font-medium text-[#121212]">Khadi Linen, Brass &amp; Clay</p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-mono-tabular text-[#6e6559]">04. Indian Checkout</p>
              <p className="text-sm font-medium text-[#121212]">UPI, NetBanking &amp; COD in ₹</p>
            </div>
          </div>
        </section>

        <WaitlistSection
          user={user}
          onRequireSignIn={handleRequireSignIn}
          userWaitlist={waitlistEntries}
          onWaitlistCreated={(entry) => setWaitlistEntries((prev) => [entry, ...prev])}
        />

        <CatalogueSection
          products={products}
          loading={loadingProducts}
          isAdmin={isAdmin}
          onSeedCatalogue={handleSeedCatalogue}
          onAddToCart={handleAddToCart}
        />

        <LayerStudioSection
          user={user}
          onRequireSignIn={handleRequireSignIn}
          externalSvgRequest={loadedDesign}
          onDesignSaved={(design) => setLabelDesigns((prev) => [design, ...prev])}
        />

        <AccountSection
          user={user}
          authReady={authReady}
          onSignIn={() => {
            void handleRequireSignIn();
          }}
          onSignOut={() => {
            void signOutUser();
          }}
          waitlistEntries={waitlistEntries}
          orders={orders}
          labelDesigns={labelDesigns}
          onLoadDesign={(design) => setLoadedDesign(design)}
          onOrderUpdated={(orderId, status) =>
            setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)))
          }
          onWaitlistUpdated={(entryId, status) =>
            setWaitlistEntries((prev) =>
              prev.map((w) => (w.id === entryId ? { ...w, status } : w)),
            )
          }
        />
      </main>

      <footer className="border-t border-[#e4e0d8] bg-[#f6f4ef]">
        <div className="max-w-[1200px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-[#5c5346]">
          <div className="space-y-1">
            <p className="font-display text-base text-[#121212]">Kova Roastery &amp; Provisions</p>
            <p>100 Feet Road, Indiranagar, Bengaluru 560038 · India</p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <a href="#waitlist" className="hover:text-[#121212] transition-colors">
              Waitlist
            </a>
            <a href="#catalogue" className="hover:text-[#121212] transition-colors">
              Catalogue
            </a>
            <a href="#studio" className="hover:text-[#121212] transition-colors">
              Label Studio
            </a>
            <a href="#account" className="hover:text-[#121212] transition-colors">
              Account
            </a>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cart}
        user={user}
        onRequireSignIn={handleRequireSignIn}
        onClose={() => setCheckoutOpen(false)}
        onOrderConfirmed={handleOrderConfirmed}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KovaRoasteryApp />
    </ErrorBoundary>
  );
}
