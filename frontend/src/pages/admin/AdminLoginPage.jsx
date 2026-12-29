import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Lock,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { AlertBanner } from '../../components/common/AlertBanner';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function AdminLoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { loginAdmin, isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (isAuthenticated) {
      navigate(isAdmin ? '/admin/dashboard' : '/customer/home', { replace: true });
    }
  }, [isAuthenticated, isAdmin, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter your Admin ID or Email and Password.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await loginAdmin({
        identifier: identifier.trim(),
        password,
      });
      const adminUser = response.data.user;
      toast.success(
        `Welcome, ${adminUser.name} (${adminUser.adminId || 'ADMIN'})`,
        'Admin Console Unlocked'
      );
      const target = location.state?.from?.pathname?.startsWith('/admin')
        ? location.state.from.pathname
        : '/admin/dashboard';
      navigate(target, { replace: true });
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Admin Authentication Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#263238] text-[#F8F6F1] relative flex flex-col justify-between px-4 py-8 sm:px-6 lg:px-8 overflow-hidden">
      {/* Top Return Bar */}
      <div className="max-w-6xl w-full mx-auto relative z-10 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#DED9CE] hover:text-[#B58A4A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Home</span>
        </Link>

        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#F8F6F1] hover:text-[#B58A4A] transition-colors"
        >
          <Building2 className="w-4 h-4 text-[#B58A4A]" />
          <span>Customer Login</span>
        </Link>
      </div>

      {/* Main Responsive Light Cream Admin Login Card */}
      <main className="relative z-10 max-w-md w-full mx-auto my-8 animate-fade-slide-up">
        <div className="rounded-2xl bg-[#F8F6F1] text-[#263238] shadow-elevated border border-[#DED9CE] overflow-hidden">
          <div className="bg-[#EAE6DD] px-7 py-6 border-b border-[#DED9CE] text-center space-y-3">
            <div className="flex justify-center">
              <BrandLogo variant="light" size="md" to="/" />
            </div>

            <div className="pt-2 border-t border-[#DED9CE] flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B58A4A]" />
              <span className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#263238]">
                ADMIN LOGIN
              </span>
            </div>
          </div>

          {/* Login Form Body */}
          <div className="p-7 sm:p-8 space-y-6 bg-[#F8F6F1]">
            <h1 className="text-xl font-extrabold text-[#263238]">
              Administrator Sign In
            </h1>

            {errorMsg && (
              <AlertBanner
                type="error"
                title="Access Denied"
                message={errorMsg}
                onClose={() => setErrorMsg('')}
              />
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Admin ID or Email"
                name="identifier"
                placeholder="THC-ADM-0001 or admin@thulasyandco.com"
                icon={UserCog}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
              />

              <Input
                label="Password"
                name="password"
                type="password"
                placeholder="Enter administrator password"
                icon={Lock}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />

              <div className="flex items-center justify-between text-xs pt-1">
                <Link
                  to="/forgot-password?portal=admin"
                  className="font-semibold text-[#263238] hover:text-[#B58A4A] transition-colors"
                >
                  Forgot Password?
                </Link>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full"
              >
                Login to Admin Console
              </Button>
            </form>

            <div className="pt-4 border-t border-[#DED9CE] text-center">
              <p className="text-[11px] text-[#737373] leading-relaxed">
                Admin accounts are provisioned securely via database seeding. Public admin
                registration is disabled.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 text-center text-xs text-[#DED9CE]/80">
        © {new Date().getFullYear()} <span className="text-[#F8F6F1] font-semibold">Srii Thulasi Trader&apos;s</span> • Construction Materials Management Platform
      </footer>
    </div>
  );
}
