import { useState } from 'react';
import type { User } from 'firebase/auth';
import { collection, doc, getDocs, limit, query, updateDoc } from 'firebase/firestore';
import { LogOut } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatInr } from '../data/catalog';
import type { WaitlistRecord } from './WaitlistSection';
import type { SavedLabelDesign } from './LayerStudioSection';

export interface OrderRecord {
  id: string;
  uid: string;
  customerName: string;
  city: string;
  state: string;
  deliveryPincode: string;
  paymentMethod: string;
  totalAmountInr: number;
  itemCount: number;
  summaryLabel: string;
  status: string;
}

interface OrderLineItem {
  id: string;
  title: string;
  priceInr: number;
  quantity: number;
}

interface AccountSectionProps {
  user: User | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  waitlistEntries: WaitlistRecord[];
  orders: OrderRecord[];
  labelDesigns: SavedLabelDesign[];
  onLoadDesign: (design: SavedLabelDesign) => void;
  onOrderUpdated: (orderId: string, status: string) => void;
  onWaitlistUpdated: (entryId: string, status: WaitlistRecord['status']) => void;
}

export function AccountSection({
  user,
  authReady,
  onSignIn,
  onSignOut,
  waitlistEntries,
  orders,
  labelDesigns,
  onLoadDesign,
  onOrderUpdated,
  onWaitlistUpdated,
}: AccountSectionProps) {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [orderItemsMap, setOrderItemsMap] = useState<Record<string, OrderLineItem[]>>({});
  const [loadingOrderItems, setLoadingOrderItems] = useState<string | null>(null);

  const handleToggleOrderItems = async (orderId: string) => {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }
    setExpandedOrderId(orderId);
    if (orderItemsMap[orderId]) return;

    setLoadingOrderItems(orderId);
    const itemsPath = `orders/${orderId}/items`;
    try {
      const snap = await getDocs(query(collection(db, 'orders', orderId, 'items'), limit(50)));
      const list: OrderLineItem[] = snap.docs.map((d) => ({
        id: d.id,
        title: String(d.data().title || ''),
        priceInr: Number(d.data().priceInr || 0),
        quantity: Number(d.data().quantity || 1),
      }));
      setOrderItemsMap((prev) => ({ ...prev, [orderId]: list }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, itemsPath);
    } finally {
      setLoadingOrderItems(null);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const path = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), { status: 'cancelled' });
      onOrderUpdated(orderId, 'cancelled');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleCancelWaitlist = async (entryId: string) => {
    const path = `waitlist_entries/${entryId}`;
    try {
      await updateDoc(doc(db, 'waitlist_entries', entryId), { status: 'cancelled' });
      onWaitlistUpdated(entryId, 'cancelled');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <section id="account" className="border-t border-[#e4e0d8] bg-[#fbfbfb]">
      <div className="max-w-[1200px] mx-auto px-6 py-20 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 border-b border-[#ece8df] pb-6">
          <div className="space-y-2">
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
              04. Member Ledger
            </p>
            <h2 className="font-display text-3xl font-medium tracking-tight text-[#121212]">
              {user ? `Welcome, ${user.displayName || user.email}` : 'Your roastery account'}
            </h2>
            <p className="text-sm text-[#4a443c]">
              {user
                ? 'Waitlist allocations, Indian dispatch orders, and saved sleeve artwork synced with Firestore.'
                : 'Sign in with Google to access your waitlist allocation, order receipts, and saved sleeve designs.'}
            </p>
          </div>

          {authReady && (
            <div>
              {user ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#d6d0c4] text-xs font-medium text-[#121212] hover:border-[#121212] transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-5 py-2.5 bg-[#121212] text-[#fbfbfb] text-xs font-medium hover:bg-[#2c2a26] transition-colors cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          )}
        </div>

        {user && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Waitlist Reservations */}
            <div className="border border-[#e4e0d8] bg-[#f6f4ef] p-6 space-y-4">
              <h3 className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
                Waitlist Reservations ({waitlistEntries.length})
              </h3>
              {waitlistEntries.length === 0 ? (
                <p className="text-sm text-[#5c5346]">No waitlist allocations saved yet.</p>
              ) : (
                <div className="space-y-4">
                  {waitlistEntries.map((entry) => (
                    <div key={entry.id} className="p-4 bg-[#fbfbfb] border border-[#e4e0d8] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#121212]">
                          {entry.neighbourhood}
                        </span>
                        <span className="font-mono-tabular text-[11px] uppercase text-[#5c5346]">
                          {entry.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#4a443c]">
                        {entry.roastPreference} · {entry.grindStyle} · {entry.cadence}
                      </p>
                      {entry.status === 'waitlisted' && (
                        <button
                          type="button"
                          onClick={() => handleCancelWaitlist(entry.id)}
                          className="pt-1 text-xs text-[#8f2d24] hover:underline cursor-pointer"
                        >
                          Cancel reservation
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Order History */}
            <div className="border border-[#e4e0d8] bg-[#f6f4ef] p-6 space-y-4">
              <h3 className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
                Dispatch Orders ({orders.length})
              </h3>
              {orders.length === 0 ? (
                <p className="text-sm text-[#5c5346]">No orders placed yet.</p>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => (
                    <div key={ord.id} className="p-4 bg-[#fbfbfb] border border-[#e4e0d8] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tabular text-xs text-[#121212]">{ord.id}</span>
                        <span className="font-mono-tabular text-[11px] uppercase text-[#5c5346]">
                          {ord.status}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#121212]">{ord.summaryLabel}</p>
                      <div className="flex items-center justify-between text-xs text-[#4a443c]">
                        <span>
                          {ord.city} · {ord.deliveryPincode}
                        </span>
                        <span className="font-mono-tabular font-medium text-[#121212]">
                          {formatInr(ord.totalAmountInr)}
                        </span>
                      </div>
                      <div className="pt-1 flex items-center gap-4 text-xs">
                        <button
                          type="button"
                          onClick={() => handleToggleOrderItems(ord.id)}
                          className="text-[#121212] underline underline-offset-4 cursor-pointer"
                        >
                          {expandedOrderId === ord.id ? 'Hide items' : 'View items'}
                        </button>
                        {(ord.status === 'confirmed' || ord.status === 'roasting') && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(ord.id)}
                            className="text-[#8f2d24] hover:underline cursor-pointer"
                          >
                            Cancel order
                          </button>
                        )}
                      </div>

                      {expandedOrderId === ord.id && (
                        <div className="pt-2 mt-2 border-t border-[#ece8df] space-y-1 text-xs text-[#4a443c]">
                          {loadingOrderItems === ord.id ? (
                            <p>Loading line items...</p>
                          ) : (
                            (orderItemsMap[ord.id] || []).map((it) => (
                              <div key={it.id} className="flex justify-between gap-2">
                                <span>
                                  {it.title} × {it.quantity}
                                </span>
                                <span className="font-mono-tabular">
                                  {formatInr(it.priceInr * it.quantity)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Label Designs */}
            <div className="border border-[#e4e0d8] bg-[#f6f4ef] p-6 space-y-4">
              <h3 className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
                Saved Sleeve Designs ({labelDesigns.length})
              </h3>
              {labelDesigns.length === 0 ? (
                <p className="text-sm text-[#5c5346]">No custom SVG designs saved yet.</p>
              ) : (
                <div className="space-y-4">
                  {labelDesigns.map((design) => (
                    <div key={design.id} className="p-4 bg-[#fbfbfb] border border-[#e4e0d8] space-y-2">
                      <p className="text-sm font-medium text-[#121212]">{design.title}</p>
                      <p className="text-xs text-[#5c5346]">
                        {design.roastName} · {design.layerCount} layers
                      </p>
                      <a
                        href="#studio"
                        onClick={() => onLoadDesign(design)}
                        className="inline-block text-xs text-[#121212] underline underline-offset-4"
                      >
                        Load into Label Studio
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
