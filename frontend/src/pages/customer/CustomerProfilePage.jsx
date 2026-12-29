import { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Hash,
  Home,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  User,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { AlertBanner } from '../../components/common/AlertBanner';

export function CustomerProfilePage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    companyName: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        companyName: user.companyName || '',
        address: user.address || '',
        city: user.city || '',
        state: user.state || '',
        pincode: user.pincode || '',
      });
    }
  }, [user]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const res = await customerAPI.updateProfile(profileForm);
      await refreshUser();
      toast.success(res.message, 'Profile Saved');
    } catch (err) {
      setProfileError(err.message);
      toast.error(err.message, 'Profile Update Failed');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long.');
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await customerAPI.changePassword(passwordForm);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success(res.message, 'Security Updated');
    } catch (err) {
      setPasswordError(err.message);
      toast.error(err.message, 'Password Change Failed');
    } finally {
      setSavingPassword(false);
    }
  };

  const formattedDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          My Profile
        </h1>
        <Badge tone="success" dot>
          Status: {user?.status || 'Active'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Identity Summary */}
        <div className="lg:col-span-4 space-y-6">
          <Card variant="navy" className="bg-blueprint-grid space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-navy-800 border border-gold-400/40 text-gold-300 flex items-center gap-1.5">
                <Hash className="w-3.5 h-3.5" />
                {user?.customerId || 'THC-CUS-0001'}
              </span>
              <Badge tone="gold">Customer</Badge>
            </div>

            <div>
              <h2 className="text-xl font-extrabold text-white">{user?.name}</h2>
              <p className="text-xs text-concrete-300 mt-1 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-gold-400" />
                {user?.email}
              </p>
            </div>

            <div className="pt-4 border-t border-navy-700 space-y-2.5 text-xs text-concrete-200">
              <p className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-gold-400" />
                <span>{user?.phone || 'Not provided'}</span>
              </p>
              <p className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-gold-400" />
                <span>{user?.companyName || 'Individual Account'}</span>
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-gold-400 flex-shrink-0 mt-0.5" />
                <span>
                  {[user?.address, user?.city, user?.state, user?.pincode]
                    .filter(Boolean)
                    .join(', ') || 'Delivery address not added yet'}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-gold-400" />
                <span>Registered: {formattedDate}</span>
              </p>
            </div>
          </Card>
        </div>

        {/* Right Edit Forms */}
        <div className="lg:col-span-8 space-y-6">
          <Card>
            <h2 className="text-lg font-bold text-navy-900 pb-4 border-b border-concrete-200">
              Personal &amp; Site Address Information
            </h2>

            {profileError && (
              <AlertBanner
                type="error"
                title="Profile Error"
                message={profileError}
                onClose={() => setProfileError('')}
                className="mt-4"
              />
            )}

            <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  name="name"
                  icon={User}
                  value={profileForm.name}
                  onChange={handleProfileChange}
                  required
                />
                <Input
                  label="Mobile Number"
                  name="phone"
                  icon={Phone}
                  value={profileForm.phone}
                  onChange={handleProfileChange}
                  required
                />
              </div>

              <Input
                label="Company / Contracting Firm"
                name="companyName"
                icon={Building2}
                value={profileForm.companyName}
                onChange={handleProfileChange}
              />

              <Input
                label="House / Delivery Address"
                name="address"
                icon={Home}
                value={profileForm.address}
                onChange={handleProfileChange}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="City"
                  name="city"
                  value={profileForm.city}
                  onChange={handleProfileChange}
                />
                <Input
                  label="State"
                  name="state"
                  value={profileForm.state}
                  onChange={handleProfileChange}
                />
                <Input
                  label="Pincode"
                  name="pincode"
                  maxLength={6}
                  value={profileForm.pincode}
                  onChange={handleProfileChange}
                />
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="gold"
                  loading={savingProfile}
                  leftIcon={Save}
                >
                  Save Profile Changes
                </Button>
              </div>
            </form>
          </Card>

          {/* Change Password Card */}
          <Card>
            <h2 className="text-lg font-bold text-navy-900 pb-4 border-b border-concrete-200 flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-gold-600" />
              <span>Change Account Password</span>
            </h2>

            {passwordError && (
              <AlertBanner
                type="error"
                title="Password Error"
                message={passwordError}
                onClose={() => setPasswordError('')}
                className="mt-4"
              />
            )}

            <form onSubmit={handlePasswordSave} className="mt-5 space-y-4">
              <Input
                label="Current Password"
                name="currentPassword"
                type="password"
                icon={Lock}
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    currentPassword: e.target.value,
                  }))
                }
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="New Password"
                  name="newPassword"
                  type="password"
                  icon={Lock}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({
                      ...prev,
                      newPassword: e.target.value,
                    }))
                  }
                  required
                />
                <Input
                  label="Confirm New Password"
                  name="confirmPassword"
                  type="password"
                  icon={CheckCircle2}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({
                      ...prev,
                      confirmPassword: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  loading={savingPassword}
                  leftIcon={KeyRound}
                >
                  Update Password
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
