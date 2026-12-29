import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Lock,
  Shield,
  Truck,
  User,
  UserPlus,
} from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { AlertBanner } from '../../components/common/AlertBanner';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function CustomerLoginPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { loginCustomer, isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();

  const prefilledId = location.state?.registeredCustomerId || '';
  const registrationBanner = location.state?.registrationSuccessMessage || '';

  const [identifier, setIdentifier] = useState(prefilledId);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate(isAdmin ? '/admin/dashboard' : '/customer/home', { replace: true });
    }
  }, [isAuthenticated, isAdmin, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter your Customer ID or Email and Password.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await loginCustomer({
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
      const customerUser = response.data.user;
      toast.success(
        `Welcome back, ${customerUser.name} (${customerUser.customerId || 'Customer'})`,
        'Customer Login Successful'
      );
      const target = location.state?.from?.pathname?.startsWith('/customer')
        ? location.state.from.pathname
        : '/customer/home';
      navigate(target, { replace: true });
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Sign In Error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-10rem)] py-10 px-4 sm:px-6 lg:px-8 bg-[#F1EEE7] flex items-center justify-center">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-elevated border border-[#DED9CE] bg-[#F8F6F1] animate-fade-slide-up">
        {/* Left Dark Charcoal Portal Info Column */}
        <div className="lg:col-span-5 bg-[#263238] border-b lg:border-b-0 lg:border-r border-[#37464E] text-[#F8F6F1] p-8 sm:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <BrandLogo variant="dark" size="md" to="/" />

            <div className="space-y-2 pt-2">
              <h1 className="text-2xl font-extrabold leading-tight text-[#F8F6F1]">
                Customer Portal
              </h1>
              <p className="text-sm text-[#DED9CE]">
                Sign in with your Customer ID (<span className="font-mono text-[#B58A4A] font-semibold">THC-CUS-0001</span>) or registered email.
              </p>
            </div>
          </div>

          <Link
            to="/register"
            className="text-xs font-semibold text-[#B58A4A] hover:text-[#E5D3B3] transition-colors"
          >
            New customer? Register account →
          </Link>
        </div>

        {/* Right Cream Customer Login Form */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between bg-[#F8F6F1]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-[#DED9CE]">
              <h2 className="text-2xl font-extrabold text-[#263238]">
                Customer Login
              </h2>
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#737373] hover:text-[#B58A4A] transition-colors"
              >
                <Shield className="w-3.5 h-3.5 text-[#B58A4A]" />
                <span>Admin Login</span>
              </Link>
            </div>

            {registrationBanner && (
              <AlertBanner
                type="success"
                title="Registration Complete"
                message={registrationBanner}
                className="mb-5"
              />
            )}

            {errorMsg && (
              <AlertBanner
                type="error"
                title="Login Failed"
                message={errorMsg}
                onClose={() => setErrorMsg('')}
                className="mb-5"
              />
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Customer ID or Email"
                name="identifier"
                placeholder="THC-CUS-0001 or customer@company.com"
                icon={User}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
              />

              <Input
                label="Password"
                name="password"
                type="password"
                placeholder="Enter your password"
                icon={Lock}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />

              <div className="flex items-center justify-between gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-[#263238] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#DED9CE] text-[#B58A4A] focus:ring-[#B58A4A]"
                  />
                  <span>Remember Me</span>
                </label>

                <Link
                  to="/forgot-password?portal=customer"
                  className="text-xs sm:text-sm font-semibold text-[#263238] hover:text-[#B58A4A] transition-colors"
                >
                  Forgot Password?
                </Link>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  rightIcon={ArrowRight}
                  className="w-full"
                >
                  Login to Customer Portal
                </Button>
              </div>
            </form>
          </div>

          <div className="mt-8 pt-6 border-t border-[#DED9CE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-[#263238]">New contractor or builder?</p>
              <p className="text-xs text-[#737373]">
                Create an account to receive your unique Customer ID (THC-CUS-XXXX).
              </p>
            </div>
            <Link to="/register">
              <Button variant="outline" size="sm" leftIcon={UserPlus}>
                Register New Account
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
