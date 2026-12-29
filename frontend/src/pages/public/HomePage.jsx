import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calculator,
  Clock,
  FolderTree,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Sparkles,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock } from '../../components/common/Loader';
import { useAuth } from '../../context/AuthContext';
import { formatCurrencyINR } from '../../utils/exportUtils';

export function HomePage() {
  const { isAuthenticated, isAdmin } = useAuth();
  const { hash } = useLocation();
  const activePortalPath = isAdmin ? '/admin/dashboard' : '/customer/home';

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [catRes, compRes] = await Promise.all([
          customerAPI.getLiveCatalog({ limit: 40 }),
          customerAPI.getCompanyInfo(),
        ]);
        if (!active) return;
        setCategories(catRes.data?.categories || []);
        setProducts(catRes.data?.products || []);
        setCompany(compRes.data || null);
      } catch {
        // Non-blocking fallback if backend is offline on initial paint
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace('#', ''));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [hash]);

  const featuredProducts = products.slice(0, 6);
  const specialOffers = products
    .filter((p) => (p.effectiveDiscount || 0) > 0)
    .slice(0, 4);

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
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5 animate-fade-slide-up">
              <p className="brand-wordmark text-sm sm:text-base font-bold uppercase tracking-[0.2em] text-[#B58A4A]">
                {company?.companyName || "Srii Thulasi Trader's"}
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.35rem] font-extrabold leading-[1.1] text-[#F8F6F1] tracking-tight">
                Build with Quality.
              </h1>

              <p className="text-base sm:text-lg text-[#DED9CE] max-w-lg">
                Quality materials for every construction project.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to={
                    isAuthenticated
                      ? isAdmin
                        ? '/admin/dashboard'
                        : '/customer/products'
                      : '/login'
                  }
                >
                  <Button variant="primary" size="lg" rightIcon={ArrowRight}>
                    Explore Products
                  </Button>
                </Link>
                <Link to={isAuthenticated && !isAdmin ? '/customer/cost-estimator' : '/register'}>
                  <Button variant="outlineLight" size="lg" leftIcon={Calculator}>
                    {isAuthenticated && !isAdmin ? 'Cost Estimate' : 'Create Account'}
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
      <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-extrabold text-[#263238]">Product Categories</h2>
          <Link to={isAuthenticated && !isAdmin ? '/customer/categories' : '/login'}>
            <Button variant="outline" size="sm" leftIcon={FolderTree}>
              All Categories
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-48" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat._id}
                to={
                  isAuthenticated && !isAdmin
                    ? `/customer/products?category=${cat._id}`
                    : '/login'
                }
              >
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
                      {cat.productCount || 0} material{cat.productCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 3. Featured Products */}
      <section id="featured" className="bg-[#EAE6DD] border-y border-[#DED9CE] py-14 scroll-mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-2xl font-extrabold text-[#263238]">Featured Products</h2>
            <Link to={isAuthenticated && !isAdmin ? '/customer/products' : '/login'}>
              <Button variant="primary" size="sm" rightIcon={ArrowRight}>
                View All Products
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonBlock key={i} className="h-80" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredProducts.map((product) => (
                <Card key={product._id} hoverable padding="p-0" className="overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="aspect-[4/3] bg-[#F8F6F1] border-b border-[#DED9CE] relative overflow-hidden">
                      <SafeImage
                        src={product.image}
                        alt={product.name}
                        label={product.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8F6F1]/95 text-[#263238] border border-[#DED9CE]">
                        {product.category?.name || 'Material'}
                      </span>
                      {(product.effectiveDiscount || 0) > 0 && (
                        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#B58A4A] text-white">
                          {product.effectiveDiscount}% OFF
                        </span>
                      )}
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#B58A4A]">
                          {product.brand || 'THULASI Standard'}
                        </span>
                        <Badge
                          tone={
                            product.stockStatus === 'In Stock'
                              ? 'success'
                              : product.stockStatus === 'Low Stock'
                              ? 'warning'
                              : 'error'
                          }
                          dot
                        >
                          {product.stockStatus}
                        </Badge>
                      </div>
                      <h3 className="text-base font-bold text-[#263238] line-clamp-2">
                        {product.name}
                      </h3>
                    </div>
                  </div>
                  <div className="px-5 pb-5 pt-3 border-t border-[#DED9CE] flex items-center justify-between gap-3">
                    <div>
                      <span className="text-lg font-extrabold font-mono text-[#263238]">
                        {formatCurrencyINR(product.effectivePrice ?? product.sellingPrice)}
                      </span>
                      <span className="text-xs text-[#737373]"> / {product.unit}</span>
                    </div>
                    <Link
                      to={
                        isAuthenticated && !isAdmin
                          ? `/customer/products/${product._id}`
                          : '/login'
                      }
                    >
                      <Button variant="primary" size="sm">
                        {isAuthenticated && !isAdmin ? 'View Details' : 'Sign In to Order'}
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Current Offers */}
      {specialOffers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#B58A4A]" />
              <h2 className="text-2xl font-extrabold text-[#263238]">Special Offers</h2>
            </div>
            <Link to={isAuthenticated && !isAdmin ? '/customer/products?discountedOnly=true' : '/login'}>
              <Button variant="outline" size="sm">View Offers</Button>
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {specialOffers.map((p) => (
              <Link
                key={p._id}
                to={isAuthenticated && !isAdmin ? `/customer/products/${p._id}` : '/login'}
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

      {/* 5. Company & Contact Information */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Card variant="subtle" padding="p-8" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-[#DED9CE]">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-2xl font-extrabold text-[#263238]">
              Contact &amp; Supply Enquiries
            </h2>
            <p className="text-sm text-[#737373]">
              Reach our supply desk for orders, quotations, and material delivery schedules.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to={isAuthenticated && !isAdmin ? '/customer/contact' : '/register'}>
                <Button variant="primary" leftIcon={MessageSquare}>
                  {isAuthenticated && !isAdmin ? 'Contact Us' : 'Create Account'}
                </Button>
              </Link>
              <Link to="/about">
                <Button variant="outline" leftIcon={Building2}>
                  About Us
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#DED9CE] p-5 space-y-3 text-xs text-[#737373]">
            <BrandLogo variant="light" size="sm" showSubtitle={false} companyName={company?.companyName || "Srii Thulasi Trader's"} to="" />
            <p className="text-xs font-semibold text-[#263238] pt-1">
              Proprietor: {company?.ownerName || 'V. K. Karthik'} • <span className="font-mono text-[#B58A4A]">GSTIN: {company?.gstNumber || '33ASJPK7378N1ZO'}</span>
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
              <span>{[company?.address || '27, Kodumudi Road', company?.city || 'Arachalur', company?.state, company?.pincode].filter(Boolean).join(', ')}</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
              <span>{company?.contactPhone || '9965239595'}</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
              <span className="break-all">{company?.contactEmail || 'midhunkarthi82@gmail.com'}</span>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#B58A4A] flex-shrink-0" />
              <span>Mon – Sat: 06:30 AM – 08:30 PM</span>
            </p>
          </div>
        </Card>
      </section>
    </div>
  );
}
