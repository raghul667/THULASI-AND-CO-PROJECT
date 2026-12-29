import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bot,
  Calculator,
  ClipboardList,
  Compass,
  FolderTree,
  GitCompare,
  Home,
  Info,
  LogOut,
  Menu,
  PackageSearch,
  PhoneCall,
  Search,
  ShoppingCart,
  Truck,
  UserCircle2,
  X,
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

const PRIMARY_NAV_LINKS = [
  { label: 'Home', to: '/customer/home', icon: Home },
  { label: 'Products', to: '/customer/products', icon: PackageSearch },
  { label: 'Categories', to: '/customer/categories', icon: FolderTree },
  { label: 'Price Comparison', to: '/customer/price-comparison', icon: GitCompare },
  { label: 'Cost Estimation', to: '/customer/cost-estimator', icon: Calculator },
  { label: 'AI Assistant', to: '/customer/ai-assistant', icon: Bot },
  { label: 'Consultancy', to: '/customer/consultancy', icon: Compass },
  { label: 'My Orders', to: '/customer/orders', icon: Truck },
  { label: 'About Us', to: '/customer/about', icon: Info },
  { label: 'Contact Us', to: '/customer/contact', icon: PhoneCall },
  { label: 'My Profile', to: '/customer/profile', icon: UserCircle2 },
];

export function CustomerNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [navSearch, setNavSearch] = useState('');
  const { user, logout } = useAuth();
  const { itemCount, unreadNotifications } = useCart();
  const navigate = useNavigate();
  const toast = useToast();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    toast.info('Signed out from Customer Portal.', 'Session Closed');
    navigate('/login');
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = navSearch.trim();
    setMobileOpen(false);
    navigate(q ? `/customer/products?search=${encodeURIComponent(q)}` : '/customer/products');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F8F6F1] border-b border-[#DED9CE] shadow-sm">
      {/* Main Light Cream Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-shrink-0">
          <BrandLogo variant="light" size="sm" to="/customer/home" />
        </div>

        {/* Centered Inline Search Bar (Desktop & Tablet) */}
        <form
          onSubmit={handleSearchSubmit}
          className="hidden md:flex flex-1 max-w-md mx-2 relative"
        >
          <Search className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder="Search cement, TMT steel, tiles, brand, SKU..."
            aria-label="Search construction materials"
            className="w-full rounded-xl border border-[#DED9CE] bg-white pl-10 pr-20 py-2 text-xs sm:text-sm text-[#263238] placeholder:text-[#737373] focus:border-[#B58A4A] focus:outline-none transition-colors"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-lg bg-[#B58A4A] text-white text-xs font-semibold hover:bg-[#9F773D] transition-colors"
          >
            Search
          </button>
        </form>

        {/* Desktop Utility Actions */}
        <div className="hidden lg:flex items-center gap-2.5 flex-shrink-0">
          <Link
            to="/customer/quotations"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#263238] hover:bg-[#EAE6DD] hover:text-[#B58A4A] transition-colors"
          >
            <ClipboardList className="w-4 h-4 text-[#B58A4A]" />
            <span>Quotations</span>
          </Link>

          <Link
            to="/customer/notifications"
            aria-label="Customer Notifications"
            className="relative p-2.5 rounded-xl border border-[#DED9CE] bg-white text-[#263238] hover:bg-[#EAE6DD] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B58A4A] text-white text-[10px] font-extrabold flex items-center justify-center">
                {unreadNotifications}
              </span>
            )}
          </Link>

          <Link
            to="/customer/cart"
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#B58A4A] text-white hover:bg-[#9F773D] text-xs font-bold transition-colors shadow-sm"
          >
            <ShoppingCart className="w-4 h-4 text-[#F8F6F1]" />
            <span>Cart</span>
            <span className="px-1.5 py-0.5 rounded-full bg-[#263238] text-[#F8F6F1] text-[10px] font-extrabold font-mono">
              {itemCount}
            </span>
          </Link>

          <Link
            to="/customer/profile"
            className="flex items-center gap-2 pl-2.5 border-l border-[#DED9CE] hover:opacity-85 transition-opacity"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EAE6DD] border border-[#DED9CE] text-[#263238] flex items-center justify-center font-bold text-xs">
              {user?.name?.charAt(0)?.toUpperCase() || 'C'}
            </div>
            <div className="text-left leading-tight hidden xl:block">
              <p className="text-xs font-bold text-[#263238] max-w-[120px] truncate">{user?.name}</p>
              <p className="text-[11px] text-[#737373] font-mono">{user?.customerId}</p>
            </div>
          </Link>

          <Button variant="outline" size="sm" leftIcon={LogOut} onClick={handleLogout}>
            Logout
          </Button>
        </div>

        {/* Mobile Quick Cart + Menu Trigger */}
        <div className="flex lg:hidden items-center gap-2">
          <Link
            to="/customer/notifications"
            aria-label="Notifications"
            className="relative p-2.5 rounded-xl border border-[#DED9CE] bg-white text-[#263238]"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#B58A4A] text-white text-[10px] font-bold flex items-center justify-center">
                {unreadNotifications}
              </span>
            )}
          </Link>

          <Link
            to="/customer/cart"
            aria-label="Shopping Cart"
            className="relative p-2.5 rounded-xl bg-[#B58A4A] text-white"
          >
            <ShoppingCart className="w-4 h-4 text-[#F8F6F1]" />
            {itemCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 rounded-full bg-[#263238] text-[#F8F6F1] text-[10px] font-extrabold">
                {itemCount}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle customer menu"
            className="p-2.5 rounded-xl border border-[#DED9CE] bg-white text-[#263238] hover:bg-[#EAE6DD]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Soft Beige Sub-Navigation Strip */}
      <nav
        aria-label="Customer Navigation"
        className="bg-[#EAE6DD] border-t border-[#DED9CE] hidden lg:block"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center gap-1">
          {PRIMARY_NAV_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? 'bg-[#263238] text-[#F8F6F1] shadow-sm border-b-2 border-[#B58A4A]'
                      : 'text-[#263238] hover:bg-[#F8F6F1] hover:text-[#B58A4A]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`w-3.5 h-3.5 flex-shrink-0 ${
                        isActive ? 'text-[#B58A4A]' : 'text-[#737373]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#DED9CE] bg-[#F8F6F1] px-4 py-4 space-y-4 max-h-[82vh] overflow-y-auto">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Search products, brands, SKU..."
              className="w-full rounded-xl border border-[#DED9CE] bg-white pl-10 pr-20 py-2.5 text-sm text-[#263238] focus:border-[#B58A4A] focus:outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-[#B58A4A] text-white text-xs font-bold"
            >
              Go
            </button>
          </form>

          <div className="flex items-center justify-between pb-3 border-b border-[#DED9CE]">
            <div>
              <p className="text-sm font-bold text-[#263238]">{user?.name}</p>
              <p className="text-xs text-[#737373] font-mono">{user?.customerId}</p>
            </div>
            <Badge tone="gold">Customer</Badge>
          </div>

          <nav className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {PRIMARY_NAV_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                      isActive
                        ? 'bg-[#263238] text-[#F8F6F1] border-l-4 border-[#B58A4A]'
                        : 'text-[#263238] hover:bg-[#EAE6DD]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 text-[#B58A4A]" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <NavLink
              to="/customer/quotations"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                  isActive ? 'bg-[#263238] text-[#F8F6F1]' : 'text-[#263238] hover:bg-[#EAE6DD]'
                }`
              }
            >
              <ClipboardList className="w-4 h-4 text-[#B58A4A]" />
              <span>Quotations</span>
            </NavLink>
            <NavLink
              to="/customer/cart"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                  isActive ? 'bg-[#263238] text-[#F8F6F1]' : 'text-[#263238] hover:bg-[#EAE6DD]'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <ShoppingCart className="w-4 h-4 text-[#B58A4A]" />
                <span>Shopping Cart</span>
              </span>
              <Badge tone="gold">{itemCount}</Badge>
            </NavLink>
          </nav>

          <div className="pt-3 border-t border-[#DED9CE]">
            <Button
              variant="danger"
              size="sm"
              leftIcon={LogOut}
              onClick={handleLogout}
              className="w-full"
            >
              Logout
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
