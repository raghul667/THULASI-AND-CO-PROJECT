import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { AlertBanner } from '../../components/common/AlertBanner';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatCurrencyINR } from '../../utils/exportUtils';

export function CustomerCartPage() {
  const { user } = useAuth();
  const { cart, cartLoading, refreshCart, updateQuantity, removeItem, checkout } = useCart();
  const toast = useToast();
  const navigate = useNavigate();

  const [busyId, setBusyId] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    address: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    paymentMethod: 'Cash on Delivery',
  });

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  useEffect(() => {
    if (user) {
      setCheckoutForm((prev) => ({
        ...prev,
        address: user.address || prev.address,
        city: user.city || prev.city,
        state: user.state || prev.state,
        pincode: user.pincode || prev.pincode,
        phone: user.phone || prev.phone,
      }));
    }
  }, [user]);

  const handleQtyChange = async (productId, nextQty) => {
    setBusyId(productId);
    try {
      await updateQuantity(productId, nextQty);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (productId) => {
    setBusyId(productId);
    try {
      await removeItem(productId);
    } finally {
      setBusyId(null);
    }
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setPlacingOrder(true);
    try {
      const res = await checkout(checkoutForm);
      toast.success(res.message, 'Order Confirmed');
      setCheckoutOpen(false);
      navigate('/customer/orders');
    } catch (err) {
      toast.error(err.message, 'Checkout Error');
    } finally {
      setPlacingOrder(false);
    }
  };

  const items = cart?.items || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Shopping Cart
        </h1>

        <Link to="/customer/products">
          <Button variant="outline" size="sm" leftIcon={ArrowLeft}>
            Continue Shopping
          </Button>
        </Link>
      </div>

      {cart?.removedUnavailableCount > 0 && (
        <AlertBanner
          type="warning"
          title="Cart Synchronized"
          message={`${cart.removedUnavailableCount} item(s) were removed because they became out of stock or unavailable.`}
        />
      )}

      {cartLoading && items.length === 0 ? (
        <SkeletonBlock className="h-64" />
      ) : items.length === 0 ? (
        <Card className="py-16 text-center space-y-4">
          <ShoppingCart className="w-12 h-12 text-concrete-400 mx-auto" />
            <h2 className="text-lg font-extrabold text-navy-900">Your cart is empty</h2>
          <Link to="/customer/products">
            <Button variant="gold" rightIcon={ArrowRight}>
              Explore Products
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Cart Items List */}
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <Card key={item.product} padding="p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <Link
                      to={`/customer/products/${item.product}`}
                      className="w-20 h-20 rounded-xl overflow-hidden border border-concrete-200 bg-navy-900 flex-shrink-0"
                    >
                      <SafeImage src={item.image} alt={item.name} label={item.productId} />
                    </Link>
                    <div className="space-y-1">
                      <span className="font-mono text-[11px] font-bold text-gold-700">
                        {item.productId}
                      </span>
                      <Link to={`/customer/products/${item.product}`}>
                        <h3 className="text-sm sm:text-base font-extrabold text-navy-900 hover:text-gold-600">
                          {item.name}
                        </h3>
                      </Link>
                      <p className="text-xs text-concrete-500">
                        Unit Price:{' '}
                        <span className="font-mono font-bold text-navy-900">
                          {formatCurrencyINR(item.unitPrice)}
                        </span>{' '}
                        / {item.unit}
                        {item.discount > 0 && (
                          <span className="ml-2 text-emerald-700 font-bold">
                            ({item.discount}% off)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] font-mono text-concrete-500">
                        Available stock: {item.availableQuantity} {item.unit}
                      </p>
                    </div>
                  </div>

                  {/* Quantity & Total Controls */}
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3">
                    <div className="inline-flex items-center rounded-xl border border-concrete-300 bg-white overflow-hidden">
                      <button
                        type="button"
                        disabled={busyId === item.product || item.quantity <= 1}
                        onClick={() => handleQtyChange(item.product, item.quantity - 1)}
                        className="p-2 hover:bg-concrete-100 disabled:opacity-40"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={item.availableQuantity}
                        disabled={busyId === item.product}
                        value={item.quantity}
                        onChange={(e) => {
                          const val = Number.parseInt(e.target.value, 10);
                          if (!Number.isNaN(val) && val >= 1) {
                            handleQtyChange(item.product, val);
                          }
                        }}
                        className="w-14 text-center font-mono text-xs font-bold focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={busyId === item.product || item.quantity >= item.availableQuantity}
                        onClick={() => handleQtyChange(item.product, item.quantity + 1)}
                        className="p-2 hover:bg-concrete-100 disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <p className="font-mono text-base font-extrabold text-navy-900">
                        {formatCurrencyINR(item.lineTotal)}
                      </p>
                      <button
                        type="button"
                        disabled={busyId === item.product}
                        onClick={() => handleRemove(item.product)}
                        title="Remove from cart"
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Order Summary Card */}
          <Card className="lg:col-span-4 space-y-5 sticky top-36">
            <h2 className="text-lg font-extrabold text-navy-900 pb-3 border-b border-concrete-200">
              Order Summary
            </h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-concrete-600">Items ({cart.itemCount})</span>
                <span className="font-mono font-bold text-navy-900">
                  {formatCurrencyINR(cart.subtotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-concrete-600 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-gold-600" />
                  <span>Delivery &amp; Handling</span>
                </span>
                <span className="font-mono font-bold text-navy-900">
                  {cart.applicableCharges === 0 ? (
                    <span className="text-emerald-700">FREE</span>
                  ) : (
                    formatCurrencyINR(cart.applicableCharges)
                  )}
                </span>
              </div>
              <p className="text-[11px] text-concrete-500">
                Free yard dispatch for orders ₹15,000 and above (₹450 handling below ₹15,000).
              </p>

              <div className="pt-3 border-t border-concrete-200 flex justify-between items-baseline">
                <span className="text-base font-extrabold text-navy-900">Grand Total</span>
                <span className="text-2xl font-extrabold font-mono text-navy-900">
                  {formatCurrencyINR(cart.grandTotal)}
                </span>
              </div>
            </div>

            <Button
              variant="gold"
              size="lg"
              rightIcon={ArrowRight}
              onClick={() => setCheckoutOpen(true)}
              className="w-full"
            >
              Proceed to Checkout
            </Button>

            <div className="p-3 rounded-xl bg-concrete-50 border border-concrete-200 text-xs text-concrete-600 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>
                Final order totals and stock availability are validated server-side against MongoDB
                during checkout.
              </span>
            </div>
          </Card>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !placingOrder && setCheckoutOpen(false)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">Confirm Delivery &amp; Checkout</h2>
              <button type="button" onClick={() => !placingOrder && setCheckoutOpen(false)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="p-6 overflow-y-auto space-y-4">
              <Input
                label="Site / House Delivery Address"
                value={checkoutForm.address}
                onChange={(e) => setCheckoutForm((p) => ({ ...p, address: e.target.value }))}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="City"
                  value={checkoutForm.city}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, city: e.target.value }))}
                  required
                />
                <Input
                  label="State"
                  value={checkoutForm.state}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, state: e.target.value }))}
                  required
                />
                <Input
                  label="Pincode"
                  maxLength={6}
                  value={checkoutForm.pincode}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, pincode: e.target.value }))}
                  required
                />
              </div>
              <Input
                label="Site Contact Phone"
                value={checkoutForm.phone}
                onChange={(e) => setCheckoutForm((p) => ({ ...p, phone: e.target.value }))}
                required
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase text-navy-800">
                  Payment Method
                </label>
                <select
                  value={checkoutForm.paymentMethod}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                >
                  <option value="Cash on Delivery">Cash on Delivery</option>
                  <option value="UPI">UPI</option>
                  <option value="NEFT/RTGS">NEFT / RTGS</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Credit Terms">Contractor Credit Terms</option>
                </select>
              </div>

              <div className="p-3.5 rounded-xl bg-navy-50 border border-navy-200 flex items-center justify-between text-sm">
                <span className="font-bold text-navy-900">Verified Payable Total</span>
                <span className="font-mono font-extrabold text-navy-900 text-lg">
                  {formatCurrencyINR(cart.grandTotal)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950">
                <strong>Demo / Manual Payment Workflow:</strong> Placing this order records a{' '}
                <strong>Pending</strong> settlement entry verified by Srii Thulasi Trader&apos;s accounts
                upon receipt. No card numbers, CVVs, or bank passwords are ever collected.
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button variant="outline" disabled={placingOrder} onClick={() => setCheckoutOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="gold" leftIcon={CheckCircle2} loading={placingOrder}>
                  Place Order
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
