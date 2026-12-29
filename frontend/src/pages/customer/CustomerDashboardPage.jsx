import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  Calculator,
  Clock,
  Compass,
  FileSpreadsheet,
  FolderTree,
  GitCompare,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  ShoppingCart,
  Sparkles,
  Truck,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock } from '../../components/common/Loader';
import { ProductCard } from '../../components/customer/ProductCard';
import { formatCurrencyINR } from '../../utils/exportUtils';

export function CustomerDashboardPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadHomepageData = useCallback(async () => {
    setLoading(true);
    try {
      const [catRes, compRes] = await Promise.all([
        customerAPI.getLiveCatalog({ limit: 40 }),
        customerAPI.getCompanyInfo(),
      ]);
      setCategories(catRes.data?.categories || []);
      setProducts(catRes.data?.products || []);
      setCompany(compRes.data || null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHomepageData();
  }, [loadHomepageData]);

  const featuredProducts = products.slice(0, 6);
  const offerProducts = products.filter((p) => (p.effectiveDiscount || 0) > 0).slice(0, 4);

  return (
    <div className="bg-[#F1EEE7] text-[#263238] space-y-14 pb-16">
      {/* 1. Architectural Dark Charcoal Hero Section */}
      <section className="relative bg-[#263238] text-[#F8F6F1] border-b border-[#37464E] overflow-hidden">
        <img
          src="/images/hero-materials-banner.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#263238]/75"
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5 animate-fade-slide-up">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1C262B] border border-[#B58A4A]/40 text-xs font-semibold text-[#E5D3B3]">
                <span>Welcome, {user?.name} ({user?.customerId})</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.12] text-[#F8F6F1] tracking-tight">
                Build with Quality.
              </h1>

              <p className="text-sm sm:text-base text-[#DED9CE] max-w-lg">
                Quality materials for every construction project.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/customer/products">
                  <Button variant="primary" size="lg" rightIcon={ArrowRight}>
                    Explore Products
                  </Button>
                </Link>
                <Link to="/customer/cost-estimator">
                  <Button variant="outlineLight" size="lg" leftIcon={Calculator}>
                    Cost Estimate
                  </Button>
                </Link>
                <Link to="/customer/cart">
                  <Button variant="outlineLight" size="lg" leftIcon={ShoppingCart}>
                    Cart
                  </Button>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl overflow-hidden border border-[#B58A4A]/40 bg-[#1C262B] shadow-elevated aspect-[16/10]">
                <SafeImage
                  src="/images/hero-materials-banner.jpg"
                  alt="Srii Thulasi Trader's construction materials"
                  label="Srii Thulasi Trader's"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Product Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold text-[#263238]">Product Categories</h2>
          <Link to="/customer/categories">
            <Button variant="outline" size="sm" leftIcon={FolderTree}>
              All Categories
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-44" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {categories.map((cat) => (
              <Link key={cat._id} to={`/customer/products?category=${cat._id}`}>
                <Card hoverable padding="p-0" className="overflow-hidden h-full">
                  <div className="aspect-[4/3] bg-[#F8F6F1] border-b border-[#DED9CE] overflow-hidden">
                    <SafeImage
                      src={cat.image}
                      alt={cat.name}
                      label={cat.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-3.5 text-center space-y-0.5">
                    <h3 className="text-sm font-bold text-[#263238] truncate">{cat.name}</h3>
                    <p className="text-[11px] font-medium text-[#737373]">
                      {cat.productCount || 0} item{cat.productCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 3. Featured Products */}
      <section className="bg-[#EAE6DD] border-y border-[#DED9CE] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-2xl font-extrabold text-[#263238]">Featured Products</h2>
            <Link to="/customer/products">
              <Button variant="primary" size="sm" rightIcon={ArrowRight}>
                View All Products
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-96" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredProducts.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Active Offers */}
      {offerProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#B58A4A]" />
              <h2 className="text-2xl font-extrabold text-[#263238]">Special Offers</h2>
            </div>
            <Link
              to="/customer/products?discountedOnly=true"
              className="text-xs font-bold text-[#263238] hover:text-[#B58A4A] transition-colors"
            >
              View Offers →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offerProducts.map((p) => (
              <Link
                key={p._id}
                to={`/customer/products/${p._id}`}
                className="flex items-center justify-between gap-4 p-4 rounded-xl border border-[#DED9CE] bg-white hover:border-[#B58A4A] transition-colors shadow-card"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-16 h-12 rounded-lg overflow-hidden border border-[#DED9CE] bg-[#F8F6F1] flex-shrink-0">
                    <SafeImage src={p.image} alt={p.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <Badge tone="gold">{p.effectiveDiscount}% OFF</Badge>
                    <p className="text-sm font-bold text-[#263238] truncate mt-0.5">{p.name}</p>
                    <p className="text-xs text-[#737373] truncate">{p.brand || 'THULASI Standard'}</p>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-mono text-sm font-extrabold text-[#263238]">
                    {formatCurrencyINR(p.effectivePrice)}
                  </p>
                  <p className="text-[11px] line-through font-mono text-[#737373]">
                    {formatCurrencyINR(p.sellingPrice)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 5. Portal Tools & Account Navigation */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <h2 className="text-2xl font-extrabold text-[#263238]">Portal Tools</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: Calculator, title: 'Cost Estimation & BOQ', to: '/customer/cost-estimator' },
            { icon: GitCompare, title: 'Price Comparison', to: '/customer/price-comparison' },
            { icon: FileSpreadsheet, title: 'Quotations', to: '/customer/quotations' },
            { icon: Truck, title: 'My Orders & Invoices', to: '/customer/orders' },
            { icon: Bot, title: 'AI Construction Assistant', to: '/customer/ai-assistant' },
            { icon: Compass, title: 'Consultancy Bookings', to: '/customer/consultancy' },
          ].map((srv) => {
            const Icon = srv.icon;
            return (
              <Link key={srv.title} to={srv.to} className="block">
                <Card hoverable padding="p-4" className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EAE6DD] text-[#B58A4A] flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-bold text-[#263238]">{srv.title}</h3>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 6. Contact & Registered Office Summary */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Card className="p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white border border-[#DED9CE]">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-xl font-extrabold text-[#263238]">
              {company?.companyName || "Srii Thulasi Trader's"}
            </h2>
            <p className="text-sm text-[#737373]">
              Contact us for bulk pricing, quotations, or delivery coordination.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/customer/contact">
                <Button variant="primary" leftIcon={MessageSquare}>Contact Us</Button>
              </Link>
              <Link to="/customer/quotations">
                <Button variant="outline" leftIcon={Package}>Request Quotation</Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#737373]">
            <div className="p-3.5 rounded-xl bg-[#F8F6F1] border border-[#DED9CE]">
              <MapPin className="w-4 h-4 text-[#B58A4A] mb-1" />
              <p className="font-bold text-[#263238]">Proprietor &amp; Address</p>
              <p className="mt-0.5">{company?.ownerName || 'V. K. Karthik'}</p>
              <p>{[company?.address || '27, Kodumudi Road', company?.city || 'Arachalur'].filter(Boolean).join(', ')}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8F6F1] border border-[#DED9CE]">
              <Phone className="w-4 h-4 text-[#B58A4A] mb-1" />
              <p className="font-bold text-[#263238]">Phone &amp; Email</p>
              <p className="mt-0.5">{company?.contactPhone || '9965239595'}</p>
              <p className="break-all">{company?.contactEmail || 'midhunkarthi82@gmail.com'}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F8F6F1] border border-[#DED9CE] sm:col-span-2 flex items-center justify-between gap-2">
              <span className="font-mono font-semibold text-[#B58A4A]">
                GSTIN: {company?.gstNumber || '33ASJPK7378N1ZO'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#B58A4A]" />
                Mon – Sat: 6:30 AM – 8:30 PM
              </span>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
