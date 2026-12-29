import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
  Send,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { AlertBanner } from '../../components/common/AlertBanner';
import { Badge } from '../../components/common/Badge';
import { authAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export function ForgotPasswordPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialPortal = searchParams.get('portal') === 'admin' ? 'admin' : 'customer';

  const [portal, setPortal] = useState(initialPortal);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resultData, setResultData] = useState(null);

  const toast = useToast();

  const handlePortalChange = (nextPortal) => {
    setPortal(nextPortal);
    setSearchParams({ portal: nextPortal });
    setErrorMsg('');
    setResultData(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setResultData(null);

    if (!email.trim()) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await authAPI.forgotPassword({
        email: email.trim(),
        portal,
      });
      setResultData(response);
      toast.success(response.message, 'Recovery Request Processed');
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Recovery Error');
    } finally {
      setSubmitting(false);
    }
  };

  const backLoginPath = portal === 'admin' ? '/admin/login' : '/login';

  return (
    <div className="min-h-[calc(100vh-10rem)] py-12 px-4 sm:px-6 lg:px-8 bg-[#F1EEE7] flex items-center justify-center">
      <div className="max-w-lg w-full space-y-5 animate-fade-slide-up">
        <Link
          to={backLoginPath}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#263238] hover:text-[#B58A4A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {portal === 'admin' ? 'Admin Login' : 'Customer Login'}</span>
        </Link>

        <Card variant="cream" className="p-0 overflow-hidden shadow-elevated">
          <div className="bg-[#263238] text-[#F8F6F1] px-7 py-5 border-b border-[#37464E] flex items-center justify-between gap-4">
            <BrandLogo variant="dark" size="sm" to="/" />
            <Badge tone="gold">Password Recovery</Badge>
          </div>

          <div className="p-7 sm:p-8 space-y-6 bg-[#F8F6F1]">
            {/* Portal Selector */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#EAE6DD] border border-[#DED9CE]">
              <button
                type="button"
                onClick={() => handlePortalChange('customer')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                  portal === 'customer'
                    ? 'bg-[#263238] text-[#F8F6F1] shadow-sm'
                    : 'text-[#737373] hover:text-[#263238]'
                }`}
              >
                Customer Account
              </button>
              <button
                type="button"
                onClick={() => handlePortalChange('admin')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  portal === 'admin'
                    ? 'bg-[#263238] text-[#F8F6F1] shadow-sm'
                    : 'text-[#737373] hover:text-[#263238]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#B58A4A]" />
                <span>Admin Account</span>
              </button>
            </div>

            <div>
              <h1 className="text-xl font-extrabold text-navy-900 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-gold-600" />
                <span>Forgot Your Password?</span>
              </h1>
              <p className="text-sm text-concrete-500 mt-1">
                Enter your registered {portal} email address to receive a secure, time-limited
                reset link.
              </p>
            </div>

            {errorMsg && (
              <AlertBanner
                type="error"
                title="Unable to Process Request"
                message={errorMsg}
                onClose={() => setErrorMsg('')}
              />
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Registered Email Address"
                name="email"
                type="email"
                placeholder={
                  portal === 'admin' ? 'admin@thulasyandco.com' : 'customer@thulasyandco.com'
                }
                icon={Mail}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <Button
                type="submit"
                variant="gold"
                size="lg"
                loading={submitting}
                leftIcon={Send}
                className="w-full"
              >
                Send Password Reset Link
              </Button>
            </form>

            {/* Delivery Confirmation or Development-Only Preview Flow */}
            {resultData && (
              <div className="space-y-4 pt-2">
                <AlertBanner
                  type="success"
                  title="Reset Token Generated"
                  message={resultData.message}
                />

                {resultData.data?.devResetFlow?.enabled && (
                  <div className="rounded-2xl border-2 border-dashed border-gold-400 bg-gold-50/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-navy-900">
                        <Terminal className="w-4 h-4 text-gold-700" />
                        Development-Only Reset Flow
                      </span>
                      <Badge tone="warning">SMTP Off</Badge>
                    </div>
                    <p className="text-xs text-concrete-700 leading-relaxed">
                      Because SMTP environment credentials are not configured in development, you
                      can follow the generated time-limited reset link below (valid for{' '}
                      {resultData.data.expiresMinutes} minutes):
                    </p>
                    <Link
                      to={`/reset-password?token=${encodeURIComponent(
                        resultData.data.devResetFlow.token
                      )}&portal=${resultData.data.devResetFlow.portal}`}
                    >
                      <Button variant="primary" size="sm" rightIcon={ArrowRight} className="w-full">
                        Open Reset Password Page
                      </Button>
                    </Link>
                  </div>
                )}

                {!resultData.data?.devResetFlow?.enabled && (
                  <p className="text-xs text-concrete-600 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Check your email inbox and spam folder for the recovery link.</span>
                  </p>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
