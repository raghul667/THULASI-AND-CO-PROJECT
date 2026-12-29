import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { AlertBanner } from '../../components/common/AlertBanner';
import { Badge } from '../../components/common/Badge';
import { Spinner } from '../../components/common/Loader';
import { authAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const portalHint = searchParams.get('portal') || 'customer';

  const navigate = useNavigate();
  const toast = useToast();

  const [verifying, setVerifying] = useState(true);
  const [tokenInfo, setTokenInfo] = useState(null);
  const [tokenError, setTokenError] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let active = true;

    async function checkToken() {
      if (!token) {
        if (active) {
          setTokenError('Missing password reset token.');
          setVerifying(false);
        }
        return;
      }

      setVerifying(true);
      try {
        const res = await authAPI.verifyResetToken(token);
        if (active) {
          setTokenInfo(res.data);
          setTokenError('');
        }
      } catch (err) {
        if (active) {
          setTokenError(err.message);
        }
      } finally {
        if (active) setVerifying(false);
      }
    }

    checkToken();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (password.length < 6) {
      setSubmitError('New password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authAPI.resetPassword({
        token,
        password,
        confirmPassword,
      });
      toast.success(res.message, 'Password Updated');
      const role = res.data?.role || tokenInfo?.role || portalHint;
      navigate(role === 'admin' ? '/admin/login' : '/login', { replace: true });
    } catch (err) {
      setSubmitError(err.message);
      toast.error(err.message, 'Reset Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const targetRole = tokenInfo?.role || portalHint;
  const loginLink = targetRole === 'admin' ? '/admin/login' : '/login';

  return (
    <div className="min-h-[calc(100vh-10rem)] py-12 px-4 sm:px-6 lg:px-8 bg-[#F1EEE7] flex items-center justify-center">
      <div className="max-w-md w-full space-y-5 animate-fade-slide-up">
        <Link
          to={loginLink}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#263238] hover:text-[#B58A4A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Sign In</span>
        </Link>

        <Card variant="cream" className="p-0 overflow-hidden shadow-elevated">
          <div className="bg-[#263238] text-[#F8F6F1] px-7 py-5 border-b border-[#37464E] flex items-center justify-between gap-4">
            <BrandLogo variant="dark" size="sm" to="/" />
            <Badge tone="gold">Reset Password</Badge>
          </div>

          <div className="p-7 sm:p-8 bg-[#F8F6F1]">
            {verifying ? (
              <div className="py-10 flex flex-col items-center text-center gap-3">
                <Spinner size="lg" />
                <p className="text-sm font-semibold text-navy-900">
                  Verifying security reset token...
                </p>
              </div>
            ) : tokenError ? (
              <div className="space-y-5 text-center py-4">
                <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold text-navy-900">
                    Reset Link Invalid or Expired
                  </h1>
                  <p className="text-sm text-concrete-600 mt-1">{tokenError}</p>
                </div>
                <Link to={`/forgot-password?portal=${portalHint}`}>
                  <Button variant="gold" size="md" className="w-full">
                    Request New Reset Link
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-700">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{targetRole === 'admin' ? 'Admin Account' : 'Customer Account'}</span>
                  </div>
                  <h1 className="text-xl font-extrabold text-navy-900">
                    Set a New Password
                  </h1>
                  <p className="text-xs text-concrete-500">
                    Verified account: <span className="font-mono font-semibold text-navy-800">{tokenInfo?.emailMasked}</span>
                  </p>
                </div>

                {submitError && (
                  <AlertBanner
                    type="error"
                    title="Password Update Error"
                    message={submitError}
                    onClose={() => setSubmitError('')}
                  />
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <Input
                    label="New Password"
                    name="password"
                    type="password"
                    placeholder="Minimum 6 characters"
                    icon={Lock}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />

                  <Input
                    label="Confirm New Password"
                    name="confirmPassword"
                    type="password"
                    placeholder="Re-enter new password"
                    icon={CheckCircle2}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />

                  <Button
                    type="submit"
                    variant="gold"
                    size="lg"
                    loading={submitting}
                    leftIcon={KeyRound}
                    className="w-full"
                  >
                    Save New Password
                  </Button>
                </form>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
