import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  LogIn,
  UserPlus,
  LayoutDashboard,
  LogOut,
  PhoneCall,
  Shield,
} from 'lucide-react';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../common/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { customerAPI } from '../../services/api';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About Us', to: '/about' },
];

export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [company, setCompany] = useState({
    companyName: "Srii Thulasi Trader's",
    contactPhone: '9965239595',
  });
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    let active = true;
    customerAPI
      .getCompanyInfo()
      .then((res) => {
        if (active && res?.data) setCompany((prev) => ({ ...prev, ...res.data }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    const wasAdmin = isAdmin;
    await logout();
    setMobileOpen(false);
    toast.info('You have been signed out safely.', 'Session Ended');
    navigate(wasAdmin ? '/admin/login' : '/login');
  };

  const portalPath = isAdmin ? '/admin/dashboard' : '/customer/home';

  return (
    <header className="sticky top-0 z-40 bg-[#F8F6F1] border-b border-[#DED9CE] shadow-sm">
      {/* Subtle Top Utility Strip */}
      <div className="bg-[#EAE6DD] text-[#737373] border-b border-[#DED9CE] hidden md:block">
        <div className="max-w-7xl mx-auto px-6 py-2 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 text-[#263238]">
            <PhoneCall className="w-3.5 h-3.5 text-[#B58A4A]" />
            Trade Desk: {company.contactPhone || '9965239595'}
          </span>
          <Link
            to="/admin/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#263238] hover:text-[#B58A4A] transition-colors"
          >
            <Shield className="w-3.5 h-3.5 text-[#B58A4A]" />
            <span>Admin Login</span>
          </Link>
        </div>
      </div>

      {/* Main Light Cream Navigation Bar */}
      <div className="bg-[#F8F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <BrandLogo variant="light" size="md" companyName={company.companyName || "Srii Thulasi Trader's"} />

          {/* Desktop Links */}
          <nav className="hidden lg:flex items-center gap-7">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-semibold transition-colors relative py-2 ${
                    isActive
                      ? 'text-[#263238] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#B58A4A] after:rounded-full'
                      : 'text-[#737373] hover:text-[#B58A4A]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link
              to="/#categories"
              className="text-sm font-semibold text-[#737373] hover:text-[#B58A4A] transition-colors py-2"
            >
              Categories
            </Link>
            <Link
              to="/#featured"
              className="text-sm font-semibold text-[#737373] hover:text-[#B58A4A] transition-colors py-2"
            >
              Materials
            </Link>
          </nav>

          {/* Desktop Auth Actions */}
          <div className="hidden lg:flex items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <Link to={portalPath}>
                  <Button variant="primary" size="sm" leftIcon={LayoutDashboard}>
                    {isAdmin ? 'Admin Dashboard' : 'Customer Home'}
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={LogOut}
                  onClick={handleLogout}
                >
                  Sign Out ({user?.name?.split(' ')[0]})
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm" leftIcon={LogIn}>
                    Customer Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm" leftIcon={UserPlus}>
                    Register
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2.5 rounded-xl border border-[#DED9CE] bg-white text-[#263238] hover:bg-[#EAE6DD] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#DED9CE] bg-[#F8F6F1] px-4 py-5 space-y-4">
            <div className="flex justify-start">
              <SystemHealthBadge />
            </div>

            <nav className="flex flex-col space-y-1">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                      isActive
                        ? 'bg-[#263238] text-[#F8F6F1] border-l-4 border-[#B58A4A]'
                        : 'text-[#263238] hover:bg-[#EAE6DD]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/#categories"
                onClick={() => setMobileOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#263238] hover:bg-[#EAE6DD]"
              >
                Categories
              </Link>
              <Link
                to="/#featured"
                onClick={() => setMobileOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#263238] hover:bg-[#EAE6DD]"
              >
                Materials
              </Link>
            </nav>

            <div className="pt-3 border-t border-[#DED9CE] flex flex-col gap-2.5">
              {isAuthenticated ? (
                <>
                  <Link to={portalPath} onClick={() => setMobileOpen(false)}>
                    <Button
                      variant="primary"
                      size="md"
                      leftIcon={LayoutDashboard}
                      className="w-full"
                    >
                      {isAdmin ? 'Open Admin Dashboard' : 'Open Customer Home'}
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    size="md"
                    leftIcon={LogOut}
                    onClick={handleLogout}
                    className="w-full"
                  >
                    Sign Out
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" size="md" leftIcon={LogIn} className="w-full">
                      Customer Login
                    </Button>
                  </Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)}>
                    <Button variant="primary" size="md" leftIcon={UserPlus} className="w-full">
                      Register Customer Account
                    </Button>
                  </Link>
                  <Link to="/admin/login" onClick={() => setMobileOpen(false)}>
                    <Button variant="secondary" size="md" leftIcon={Shield} className="w-full">
                      Admin Login
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
