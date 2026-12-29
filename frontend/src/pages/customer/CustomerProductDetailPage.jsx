import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  MessageSquare,
  Minus,
  Plus,
  Send,
  ShoppingCart,
  Sparkles,
  X,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SafeImage } from '../../components/common/SafeImage';
import { AlertBanner } from '../../components/common/AlertBanner';
import { SkeletonBlock } from '../../components/common/Loader';
import { ProductCard } from '../../components/customer/ProductCard';
import { formatCurrencyINR } from '../../utils/exportUtils';

const STOCK_TONE = {
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'error',
};

export function CustomerProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [activeThumb, setActiveThumb] = useState(0);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Enquire Now Modal
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryForm, setEnquiryForm] = useState({ subject: '', message: '' });
  const [sendingEnquiry, setSendingEnquiry] = useState(false);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await customerAPI.getLiveProductDetail(id);
      const prod = res.data?.product;
      setProduct(prod);
      setRelatedProducts(res.data?.relatedProducts || []);
      setQuantity(1);
      setActiveThumb(0);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleAddToCart = async () => {
    if (!product) return;
    setAdding(true);
    try {
      await addToCart(product._id, quantity);
    } finally {
      setAdding(false);
    }
  };

  const openEnquiryModal = () => {
    setEnquiryForm({
      subject: `Enquiry regarding ${product?.name} (${product?.productId})`,
      message: `Hello Srii Thulasi Trader's team, I would like bulk availability and delivery details for ${quantity} ${product?.unit}(s) of ${product?.name}.`,
    });
    setEnquiryOpen(true);
  };

  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    setSendingEnquiry(true);
    try {
      const res = await customerAPI.submitEnquiry({
        name: user?.name,
        email: user?.email,
        phone: user?.phone,
        materialCategory: product?.category?.name || 'General',
        subject: enquiryForm.subject,
        message: enquiryForm.message,
      });
      toast.success(res.message, 'Enquiry Sent');
      setEnquiryOpen(false);
    } catch (err) {
      toast.error(err.message, 'Enquiry Failed');
    } finally {
      setSendingEnquiry(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <SkeletonBlock className="h-96" />
      </div>
    );
  }

  if (errorMsg || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 space-y-4">
        <AlertBanner
          type="error"
          title="Product Unavailable"
          message={errorMsg || 'This product could not be loaded.'}
        />
        <Link to="/customer/products">
          <Button variant="primary" leftIcon={ArrowLeft}>
            Back to Catalogue
          </Button>
        </Link>
      </div>
    );
  }

  const isOut = product.stockStatus === 'Out of Stock' || product.availableQuantity <= 0;
  const maxQty = Math.max(product.availableQuantity || 0, 1);
  const gallery = [product.image, product.image].filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12 animate-fade-slide-up">
      <Link
        to="/customer/products"
        className="inline-flex items-center gap-2 text-sm font-semibold text-navy-900 hover:text-gold-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Product Catalogue</span>
      </Link>

      {/* Main Product Showcase Card */}
      <Card padding="p-6 sm:p-8" className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Image Gallery */}
        <div className="lg:col-span-5 space-y-3">
          <div className="h-80 sm:h-96 rounded-2xl overflow-hidden border border-[#DED9CE] bg-[#F8F6F1]">
            <SafeImage
              src={gallery[activeThumb] || product.image}
              alt={product.name}
              label={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {gallery.length > 0 && (
            <div className="flex gap-3">
              {gallery.map((imgSrc, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveThumb(idx)}
                  className={`w-20 h-16 rounded-xl overflow-hidden border-2 transition-all ${
                    activeThumb === idx ? 'border-gold-500' : 'border-concrete-200 opacity-75'
                  }`}
                >
                  <SafeImage src={imgSrc} alt={`${product.name} ${idx + 1}`} label={product.productId} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Specifications & Actions */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#263238] text-[#F8F6F1]">
                {product.productId}
              </span>
              <Badge tone="gold">{product.brand || 'THULASI Standard'}</Badge>
              <Badge tone="navy">{product.category?.name || 'Material'}</Badge>
              <Badge tone={STOCK_TONE[product.stockStatus] || 'neutral'} dot>
                {product.stockStatus} ({product.availableQuantity} {product.unit} available)
              </Badge>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
              {product.name}
            </h1>

            {product.description && (
              <p className="text-sm text-concrete-600 leading-relaxed">
                {product.description}
              </p>
            )}

            {/* Pricing Display */}
            <div className="p-5 rounded-2xl bg-concrete-50 border border-concrete-200 space-y-2">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-extrabold font-mono text-navy-900">
                  {formatCurrencyINR(product.effectivePrice)}
                </span>
                <span className="text-sm font-semibold text-concrete-500">per {product.unit}</span>

                {product.effectiveDiscount > 0 && (
                  <Badge tone="gold">
                    <Sparkles className="w-3 h-3" />
                    {product.effectiveDiscount}% OFF
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-concrete-500">
                {product.previousPrice != null && product.previousPrice !== product.sellingPrice && (
                  <span>
                    Previous Price:{' '}
                    <span className="line-through font-mono">
                      {formatCurrencyINR(product.previousPrice)}
                    </span>
                  </span>
                )}
                {product.effectiveDiscount > 0 && (
                  <span>
                    List Rate:{' '}
                    <span className="line-through font-mono">
                      {formatCurrencyINR(product.sellingPrice)}
                    </span>
                  </span>
                )}
                {product.activeOfferLabel && (
                  <span className="font-bold text-gold-700">{product.activeOfferLabel}</span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs text-concrete-700 pt-1">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Unit: {product.unit}</span>
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Supplier: {product.supplier?.companyName || "Srii Thulasi Trader's Yard"}</span>
              </p>
            </div>
          </div>

          {/* Quantity Selector + Cart & Enquiry Buttons */}
          <div className="pt-4 border-t border-concrete-200 space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-bold uppercase tracking-wider text-navy-900">
                Quantity ({product.unit}):
              </span>
              <div className="inline-flex items-center rounded-xl border border-concrete-300 bg-white overflow-hidden">
                <button
                  type="button"
                  disabled={isOut || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 hover:bg-concrete-100 disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  max={maxQty}
                  disabled={isOut}
                  value={quantity}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(maxQty, Number(e.target.value) || 1));
                    setQuantity(val);
                  }}
                  className="w-16 text-center font-mono font-bold text-sm focus:outline-none"
                />
                <button
                  type="button"
                  disabled={isOut || quantity >= maxQty}
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="p-2.5 hover:bg-concrete-100 disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <span className="text-xs font-mono text-concrete-500">
                Subtotal: {formatCurrencyINR(product.effectivePrice * quantity)}
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                variant="gold"
                size="lg"
                leftIcon={ShoppingCart}
                loading={adding}
                disabled={isOut}
                onClick={handleAddToCart}
                className="flex-1 min-w-[190px]"
              >
                {isOut ? 'Out of Stock' : 'Add to Cart'}
              </Button>
              <Button
                variant="primary"
                size="lg"
                leftIcon={MessageSquare}
                onClick={openEnquiryModal}
                className="flex-1 min-w-[170px]"
              >
                Enquire Now
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <section className="space-y-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-600">
              You May Also Need
            </p>
            <h2 className="text-2xl font-extrabold text-navy-900 mt-1">
              Related Construction Materials
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel._id} product={rel} />
            ))}
          </div>
        </section>
      )}

      {/* Enquire Now Modal */}
      {enquiryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !sendingEnquiry && setEnquiryOpen(false)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-elevated overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">Product Enquiry — {product.productId}</h2>
              <button type="button" onClick={() => setEnquiryOpen(false)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEnquirySubmit} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase text-navy-900">Subject</label>
                <input
                  type="text"
                  required
                  value={enquiryForm.subject}
                  onChange={(e) => setEnquiryForm((p) => ({ ...p, subject: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold uppercase text-navy-900">Message</label>
                <textarea
                  rows={4}
                  required
                  value={enquiryForm.message}
                  onChange={(e) => setEnquiryForm((p) => ({ ...p, message: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEnquiryOpen(false)}>Cancel</Button>
                <Button type="submit" variant="gold" leftIcon={Send} loading={sendingEnquiry}>
                  Submit Enquiry
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
