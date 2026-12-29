import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Hash,
  Home,
  Lock,
  Mail,
  MapPin,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { AlertBanner } from '../../components/common/AlertBanner';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

function getPasswordStrength(password) {
  if (!password) return { label: '', color: 'bg-concrete-200', width: '0%' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { label: 'Weak', color: 'bg-red-500', width: '25%' };
  if (score === 2) return { label: 'Fair', color: 'bg-amber-500', width: '55%' };
  if (score === 3) return { label: 'Good', color: 'bg-navy-700', width: '80%' };
  return { label: 'Strong', color: 'bg-emerald-500', width: '100%' };
}

export function CustomerRegisterPage() {
  const navigate = useNavigate();
  const { register, isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    companyName: '',
    password: '',
    confirmPassword: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(isAdmin ? '/admin/dashboard' : '/customer/home', { replace: true });
    }
  }, [isAuthenticated, isAdmin, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (formData.name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }
    if (!/^\S+@\S+\.\S+$/.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    const cleanPhone = formData.phone.replace(/[\s()-]/g, '');
    if (!/^(\+91)?[6-9]\d{9}$|^\+?\d{10,15}$/.test(cleanPhone)) {
      errors.phone = 'Enter a valid 10-digit mobile number.';
    }
    if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (!formData.address.trim()) {
      errors.address = 'House / site address is required.';
    }
    if (!formData.city.trim()) {
      errors.city = 'City is required.';
    }
    if (!formData.state.trim()) {
      errors.state = 'State is required.';
    }
    if (!/^\d{6}$/.test(formData.pincode.trim())) {
      errors.pincode = 'Enter a valid 6-digit pincode.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!validateForm()) {
      setErrorMsg('Please fix the highlighted registration fields.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await register({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        companyName: formData.companyName.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
      });

      const generatedId = response.data?.customerId || response.data?.user?.customerId;
      toast.success(
        `Account registered! Customer ID: ${generatedId}`,
        'Registration Successful'
      );

      navigate('/login', {
        replace: true,
        state: {
          registeredCustomerId: generatedId || formData.email.trim(),
          registrationSuccessMessage: `Registration successful! Your generated Customer ID is ${generatedId}. Please sign in below.`,
        },
      });
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Registration Error');
    } finally {
      setSubmitting(false);
    }
  };

  const strength = getPasswordStrength(formData.password);

  return (
    <div className="min-h-[calc(100vh-10rem)] py-10 px-4 sm:px-6 lg:px-8 bg-[#F1EEE7]">
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-slide-up">
        {/* Top Breadcrumb Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#263238] hover:text-[#B58A4A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Customer Login</span>
          </Link>
          <Badge tone="gold" dot>
            Auto-ID Format: THC-CUS-0001
          </Badge>
        </div>

        <Card variant="cream" className="p-0 overflow-hidden shadow-elevated">
          {/* Header Banner */}
          <div className="bg-[#263238] text-[#F8F6F1] px-7 py-7 sm:px-10 border-b border-[#37464E] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <BrandLogo variant="dark" size="md" to="/" />
            <div className="sm:text-right">
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#B58A4A]">
                CUSTOMER REGISTRATION
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-7 sm:p-10 space-y-8 bg-[#F8F6F1]">
            {errorMsg && (
              <AlertBanner
                type="error"
                title="Registration Validation"
                message={errorMsg}
                onClose={() => setErrorMsg('')}
              />
            )}

            {/* Section 1: Identity & Contact */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-concrete-200">
                <User className="w-4 h-4 text-gold-600" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-navy-900">
                  1. Personal &amp; Account Identity
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  name="name"
                  placeholder="Karthik Subramanian"
                  icon={User}
                  value={formData.name}
                  onChange={handleChange}
                  error={fieldErrors.name}
                  required
                />

                {/* Auto-generated Customer ID Display */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                    Customer ID <span className="text-gold-600">(Auto-Generated)</span>
                  </label>
                  <div className="flex items-center justify-between rounded-xl border border-dashed border-gold-400 bg-gold-50/60 px-3.5 py-2.5 text-sm text-navy-900">
                    <span className="flex items-center gap-2 font-mono font-semibold text-xs sm:text-sm">
                      <Hash className="w-4 h-4 text-gold-600" />
                      THC-CUS-XXXX
                    </span>
                    <span className="text-[11px] font-semibold text-gold-700 flex items-center gap-1">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      Assigned on submit
                    </span>
                  </div>
                </div>

                <Input
                  label="Email Address"
                  name="email"
                  type="email"
                  placeholder="karthik@builders.com"
                  icon={Mail}
                  value={formData.email}
                  onChange={handleChange}
                  error={fieldErrors.email}
                  required
                />

                <Input
                  label="Mobile Number"
                  name="phone"
                  type="tel"
                  placeholder="9840012345"
                  icon={Phone}
                  value={formData.phone}
                  onChange={handleChange}
                  error={fieldErrors.phone}
                  required
                />

                <div className="md:col-span-2">
                  <Input
                    label="Company / Contracting Firm (Optional)"
                    name="companyName"
                    placeholder="Sri Builders & Civil Contractors Pvt Ltd"
                    icon={Building2}
                    value={formData.companyName}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Security Credentials */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-concrete-200">
                <Lock className="w-4 h-4 text-gold-600" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-navy-900">
                  2. Security Credentials
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Input
                    label="Password"
                    name="password"
                    type="password"
                    placeholder="Minimum 6 characters"
                    icon={Lock}
                    value={formData.password}
                    onChange={handleChange}
                    error={fieldErrors.password}
                    required
                  />
                  {formData.password && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-concrete-200 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${strength.color}`}
                          style={{ width: strength.width }}
                        />
                      </div>
                      <p className="text-[11px] font-medium text-concrete-500">
                        Password strength: <span className="font-bold text-navy-900">{strength.label}</span>
                      </p>
                    </div>
                  )}
                </div>

                <Input
                  label="Confirm Password"
                  name="confirmPassword"
                  type="password"
                  placeholder="Re-enter password"
                  icon={CheckCircle2}
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  error={fieldErrors.confirmPassword}
                  required
                />
              </div>
            </div>

            {/* Section 3: House / Delivery Address */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-concrete-200">
                <MapPin className="w-4 h-4 text-gold-600" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-navy-900">
                  3. House &amp; Delivery Address
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-3">
                  <Input
                    label="House Address"
                    name="address"
                    placeholder="No. 24, Bharathi Street, Anna Nagar"
                    icon={Home}
                    value={formData.address}
                    onChange={handleChange}
                    error={fieldErrors.address}
                    required
                  />
                </div>

                <Input
                  label="City"
                  name="city"
                  placeholder="Chennai"
                  value={formData.city}
                  onChange={handleChange}
                  error={fieldErrors.city}
                  required
                />

                <Input
                  label="State"
                  name="state"
                  placeholder="Tamil Nadu"
                  value={formData.state}
                  onChange={handleChange}
                  error={fieldErrors.state}
                  required
                />

                <Input
                  label="Pincode"
                  name="pincode"
                  placeholder="600040"
                  maxLength={6}
                  value={formData.pincode}
                  onChange={handleChange}
                  error={fieldErrors.pincode}
                  required
                />
              </div>
            </div>

            <div className="pt-4 border-t border-concrete-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-xs text-concrete-500">
                Already have a Customer ID?{' '}
                <Link to="/login" className="font-bold text-navy-900 hover:text-gold-600">
                  Sign in here
                </Link>
              </p>

              <Button
                type="submit"
                variant="gold"
                size="lg"
                loading={submitting}
                leftIcon={UserPlus}
              >
                Complete Customer Registration
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
