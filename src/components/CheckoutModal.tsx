import { useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { Check, Loader2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  createSafeId,
  formatInr,
  INDIAN_STATES,
  VALIDATION_RULES,
  type CartItem,
} from '../data/catalog';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  user: User | null;
  onRequireSignIn: () => Promise<User | null>;
  onClose: () => void;
  onOrderConfirmed: (orderId: string) => void;
}

type PaymentMethod = 'upi' | 'netbanking' | 'cod';

export function CheckoutModal({
  open,
  items,
  user,
  onRequireSignIn,
  onClose,
  onOrderConfirmed,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');

  useEffect(() => {
    if (user?.displayName) setCustomerName((prev) => prev || user.displayName || '');
    if (user?.email) setCustomerEmail((prev) => prev || user.email || '');
  }, [user?.displayName, user?.email]);
  const [customerPhone, setCustomerPhone] = useState('');
  const [flatHouseNo, setFlatHouseNo] = useState('');
  const [streetArea, setStreetArea] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [state, setState] = useState('Karnataka');
  const [deliveryPincode, setDeliveryPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiProvider, setUpiProvider] = useState('GPay');
  const [upiId, setUpiId] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    id: string;
    total: number;
    method: string;
    pincode: string;
  } | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.product.priceInr * item.quantity, 0);
  const gst = Math.round(subtotal * 0.05);
  const shipping = subtotal >= 1500 ? 0 : 120;
  const total = subtotal + gst + shipping;
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanName = (customerName || user?.displayName || '').trim().slice(0, 100);
    const cleanEmail = (customerEmail || user?.email || '').trim().slice(0, 160);
    const cleanPhone = customerPhone.trim();
    const cleanFlat = flatHouseNo.trim().slice(0, VALIDATION_RULES.limits.flatHouseNoMax);
    const cleanStreet = streetArea.trim().slice(0, VALIDATION_RULES.limits.streetAreaMax);
    const cleanCity = city.trim().slice(0, VALIDATION_RULES.limits.cityMax);
    const cleanPincode = deliveryPincode.trim();
    const cleanUpi = upiId.trim().slice(0, VALIDATION_RULES.limits.upiIdMax);

    if (cleanName.length < 2) {
      setErrorMsg('Please enter the recipient’s full name.');
      return;
    }
    if (!VALIDATION_RULES.emailPattern.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address for dispatch updates.');
      return;
    }
    if (!VALIDATION_RULES.phonePattern.test(cleanPhone)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (cleanFlat.length < 1 || cleanStreet.length < 2 || cleanCity.length < 2) {
      setErrorMsg('Please complete your Flat / House No., Street / Area, and City.');
      return;
    }
    if (!VALIDATION_RULES.pincodePattern.test(cleanPincode)) {
      setErrorMsg('Please enter a valid 6-digit Indian Pincode (e.g. 560038).');
      return;
    }
    if (paymentMethod === 'upi' && (!cleanUpi.includes('@') || cleanUpi.length < 5)) {
      setErrorMsg('Please enter a valid UPI ID (for example, name@okhdfcbank).');
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onRequireSignIn();
        if (!activeUser) {
          setErrorMsg('Google sign-in is required to place and track your order.');
          setSubmitting(false);
          return;
        }
      }

      const orderId = createSafeId('ord');
      const summaryLabel =
        items.length === 1
          ? `${items[0].product.title} × ${items[0].quantity}`
          : `${items[0].product.title} + ${items.length - 1} more`;

      const batch = writeBatch(db);
      const orderRef = doc(collection(db, 'orders'), orderId);
      batch.set(orderRef, {
        uid: activeUser.uid,
        customerName: cleanName,
        customerEmail: cleanEmail,
        customerPhone: cleanPhone,
        flatHouseNo: cleanFlat,
        streetArea: cleanStreet,
        city: cleanCity,
        state,
        deliveryPincode: cleanPincode,
        paymentMethod,
        upiProvider: paymentMethod === 'upi' ? upiProvider : paymentMethod === 'netbanking' ? bankName : 'COD',
        upiId: paymentMethod === 'upi' ? cleanUpi : '',
        subtotalInr: subtotal,
        gstInr: gst,
        shippingInr: shipping,
        totalAmountInr: total,
        itemCount,
        summaryLabel: summaryLabel.slice(0, 240),
        status: 'confirmed',
        createdAt: serverTimestamp(),
      });

      items.forEach((item, index) => {
        const itemId = `item_${index + 1}_${item.product.id}`.slice(0, 64);
        const itemRef = doc(db, 'orders', orderId, 'items', itemId);
        batch.set(itemRef, {
          productId: item.product.id,
          title: item.product.title.slice(0, 120),
          priceInr: item.product.priceInr,
          quantity: item.quantity,
        });
      });

      try {
        await batch.commit();
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.WRITE, `orders/${orderId}`);
      }

      setConfirmedOrder({
        id: orderId,
        total,
        method:
          paymentMethod === 'upi'
            ? `UPI (${upiProvider})`
            : paymentMethod === 'netbanking'
              ? `NetBanking (${bankName})`
              : 'Cash on Delivery (COD)',
        pincode: cleanPincode,
      });
      onOrderConfirmed(orderId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit order.';
      setErrorMsg(msg.startsWith('{') ? 'Order validation failed. Please review your details.' : msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121212]/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Indian Checkout"
    >
      <div className="bg-[#fbfbfb] border border-[#e4e0d8] w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-5 border-b border-[#e4e0d8] flex items-center justify-between sticky top-0 bg-[#fbfbfb] z-10">
          <div>
            <h2 className="font-display text-xl font-medium text-[#121212]">
              Checkout &amp; Dispatch Details
            </h2>
            <p className="text-xs text-[#6e6559]">
              Pan-India courier · GST invoice generated automatically
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close checkout"
            className="p-2 text-[#4a443c] hover:text-[#121212] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="p-8 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-wider text-[#3d4d3e]">
              <Check className="w-4 h-4" />
              <span>Order Confirmed — Preparing Dispatch</span>
            </div>
            <h3 className="font-display text-2xl font-medium text-[#121212]">
              Thank you for your order.
            </h3>
            <div className="p-5 bg-[#f6f4ef] border border-[#e4e0d8] space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#5c5346]">Order Reference</span>
                <span className="font-mono-tabular text-[#121212]">{confirmedOrder.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5c5346]">Payment Mode</span>
                <span className="text-[#121212]">{confirmedOrder.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5c5346]">Delivery Pincode</span>
                <span className="font-mono-tabular text-[#121212]">{confirmedOrder.pincode}</span>
              </div>
              <div className="pt-2 border-t border-[#dcd6ca] flex justify-between font-semibold">
                <span>Amount</span>
                <span className="font-mono-tabular">{formatInr(confirmedOrder.total)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                onClose();
              }}
              className="px-6 py-3 bg-[#121212] text-[#fbfbfb] text-sm font-medium hover:bg-[#2c2a26] cursor-pointer"
            >
              Return to Roastery
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-4">
                <h3 className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
                  01. Delivery Address (India)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="chk-name" className="block text-xs font-medium text-[#3b3731] mb-1">
                      Full Name
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Rohan Kulkarni"
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-phone" className="block text-xs font-medium text-[#3b3731] mb-1">
                      Mobile Number (+91)
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      required
                      maxLength={10}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, ''))}
                      placeholder="9845012345"
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm font-mono-tabular bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="chk-email" className="block text-xs font-medium text-[#3b3731] mb-1">
                    Email Address
                  </label>
                  <input
                    id="chk-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="rohan@example.in"
                    className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="chk-flat" className="block text-xs font-medium text-[#3b3731] mb-1">
                      Flat / House No.
                    </label>
                    <input
                      id="chk-flat"
                      type="text"
                      required
                      value={flatHouseNo}
                      onChange={(e) => setFlatHouseNo(e.target.value)}
                      placeholder="Flat 402, Courtyard Apts"
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-street" className="block text-xs font-medium text-[#3b3731] mb-1">
                      Street / Area / Landmark
                    </label>
                    <input
                      id="chk-street"
                      type="text"
                      required
                      value={streetArea}
                      onChange={(e) => setStreetArea(e.target.value)}
                      placeholder="12th Main, HAL 2nd Stage"
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="chk-city" className="block text-xs font-medium text-[#3b3731] mb-1">
                      City
                    </label>
                    <input
                      id="chk-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-state" className="block text-xs font-medium text-[#3b3731] mb-1">
                      State
                    </label>
                    <select
                      id="chk-state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="chk-pincode" className="block text-xs font-medium text-[#3b3731] mb-1">
                      Pincode (6-digit)
                    </label>
                    <input
                      id="chk-pincode"
                      type="text"
                      required
                      maxLength={6}
                      value={deliveryPincode}
                      onChange={(e) => setDeliveryPincode(e.target.value.replace(/\D/g, ''))}
                      placeholder="560038"
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm font-mono-tabular bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-[#ece8df]">
                <h3 className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
                  02. Payment Option
                </h3>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'upi' as const, label: 'UPI' },
                    { id: 'netbanking' as const, label: 'NetBanking' },
                    { id: 'cod' as const, label: 'Cash on Delivery' },
                  ].map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`py-2.5 px-3 text-xs font-medium border transition-colors cursor-pointer ${
                        paymentMethod === method.id
                          ? 'bg-[#121212] text-[#fbfbfb] border-[#121212]'
                          : 'bg-[#fbfbfb] text-[#4a443c] border-[#d6d0c4] hover:border-[#121212]'
                      }`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>

                {paymentMethod === 'upi' && (
                  <div className="p-4 bg-[#f6f4ef] border border-[#e4e0d8] space-y-3">
                    <div className="flex items-center gap-2">
                      {['GPay', 'PhonePe', 'Paytm'].map((provider) => (
                        <button
                          key={provider}
                          type="button"
                          onClick={() => setUpiProvider(provider)}
                          className={`px-3 py-1.5 text-xs border transition-colors cursor-pointer ${
                            upiProvider === provider
                              ? 'bg-[#121212] text-[#fbfbfb] border-[#121212]'
                              : 'bg-[#fbfbfb] text-[#4a443c] border-[#d6d0c4]'
                          }`}
                        >
                          {provider}
                        </button>
                      ))}
                    </div>
                    <div>
                      <label htmlFor="chk-upi" className="block text-xs font-medium text-[#3b3731] mb-1">
                        Enter {upiProvider} UPI ID
                      </label>
                      <input
                        id="chk-upi"
                        type="text"
                        required
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="rohan@okhdfcbank"
                        className="w-full px-3 py-2 border border-[#d6d0c4] text-sm font-mono-tabular bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'netbanking' && (
                  <div className="p-4 bg-[#f6f4ef] border border-[#e4e0d8]">
                    <label htmlFor="chk-bank" className="block text-xs font-medium text-[#3b3731] mb-1">
                      Select Indian Bank
                    </label>
                    <select
                      id="chk-bank"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                    >
                      <option value="HDFC Bank">HDFC Bank</option>
                      <option value="ICICI Bank">ICICI Bank</option>
                      <option value="State Bank of India">State Bank of India</option>
                      <option value="Axis Bank">Axis Bank</option>
                      <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                    </select>
                  </div>
                )}

                {paymentMethod === 'cod' && (
                  <div className="p-4 bg-[#f6f4ef] border border-[#e4e0d8] text-xs text-[#4a443c] leading-relaxed">
                    Pay via cash or doorstep UPI QR upon courier arrival. Orders are confirmed
                    following mobile number verification.
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#f6f4ef] border border-[#e4e0d8] p-6 flex flex-col justify-between space-y-6 h-fit">
              <div className="space-y-4">
                <h3 className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
                  Order Summary
                </h3>
                <div className="space-y-2.5 text-sm">
                  {items.map(({ product, quantity }) => (
                    <div key={product.id} className="flex justify-between gap-3">
                      <span className="text-[#4a443c] truncate">
                        {product.title} × {quantity}
                      </span>
                      <span className="font-mono-tabular text-[#121212] shrink-0">
                        {formatInr(product.priceInr * quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#dcd6ca] space-y-2 text-sm">
                  <div className="flex justify-between text-[#4a443c]">
                    <span>Subtotal</span>
                    <span className="font-mono-tabular text-[#121212]">{formatInr(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-[#4a443c]">
                    <span>GST (5%)</span>
                    <span className="font-mono-tabular text-[#121212]">{formatInr(gst)}</span>
                  </div>
                  <div className="flex justify-between text-[#4a443c]">
                    <span>Pan-India Shipping</span>
                    <span className="font-mono-tabular text-[#121212]">
                      {shipping === 0 ? 'Free' : formatInr(shipping)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#dcd6ca] flex justify-between font-semibold text-[#121212]">
                    <span>Total Payable</span>
                    <span className="font-mono-tabular">{formatInr(total)}</span>
                  </div>
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="text-xs text-[#8f2d24] bg-[#fbf0ee] border border-[#e8c6c1] px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-[#121212] text-[#fbfbfb] text-sm font-medium hover:bg-[#2c2a26] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {submitting
                    ? 'Submitting Order...'
                    : `Place Order · ${formatInr(total)}`}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
