import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  Calculator,
  ImagePlus,
  KeyRound,
  Lock,
  Save,
  Shield,
  User,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { SkeletonBlock } from '../../components/common/Loader';

export function AdminSettingsPage() {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('company');

  const [profileForm, setProfileForm] = useState({ name: '', phone: '', companyName: '' });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [companyForm, setCompanyForm] = useState({
    companyName: "Srii Thulasi Trader's",
    ownerName: 'V. K. Karthik',
    subtitle: 'Construction Materials Management Platform',
    contactEmail: '',
    supportEmail: '',
    contactPhone: '',
    alternatePhone: '',
    gstNumber: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    logoUrl: '',
  });
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [notifications, setNotifications] = useState({
    lowStockAlerts: true,
    newOrderAlerts: true,
    enquiryAlerts: true,
    consultancyAlerts: true,
    dailyDigestEmail: false,
  });
  const [security, setSecurity] = useState({
    sessionTimeoutMinutes: 60,
    lowStockDefaultThreshold: 25,
    enforceAtomicStockOnConfirm: true,
    allowCustomerSelfRegistration: true,
  });
  const [estimationConfig, setEstimationConfig] = useState({
    cementBagsPerSqFt: 0.42,
    steelKgPerSqFt: 3.8,
    bricksPiecesPerSqFt: 9.5,
    sandCftPerSqFt: 1.8,
    aggregatesCftPerSqFt: 1.35,
    paintLitresPerSqFt: 0.14,
    tilesSqFtRatio: 1.1,
    plumbingUnitsPerBathroom: 6,
    electricalBundlesPerRoom: 1.5,
    extraFloorFactor: 0.06,
    qualityMultipliers: { Basic: 0.9, Standard: 1.0, Premium: 1.18 },
    constructionTypeMultipliers: { Residential: 1.0, Commercial: 1.15 },
    buildingTypeMultipliers: { 'Individual House': 1.0, Apartment: 1.08, Other: 1.05 },
    includeTaxInBoq: true,
    boqTaxPercent: 18,
    freeDeliveryThreshold: 15000,
    standardDeliveryCharge: 450,
    assumptionsNote: '',
    disclaimer: '',
  });
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.getSettings();
      const { adminProfile, companySettings } = res.data;
      setProfileForm({
        name: adminProfile?.name || '',
        phone: adminProfile?.phone || '',
        companyName: adminProfile?.companyName || "Srii Thulasi Trader's",
      });
      if (companySettings) {
        setCompanyForm({
          companyName: companySettings.companyName || "Srii Thulasi Trader's",
          ownerName: companySettings.ownerName || 'V. K. Karthik',
          subtitle: companySettings.subtitle || 'Construction Materials Management Platform',
          contactEmail: companySettings.contactEmail || '',
          supportEmail: companySettings.supportEmail || '',
          contactPhone: companySettings.contactPhone || '',
          alternatePhone: companySettings.alternatePhone || '',
          gstNumber: companySettings.gstNumber || '',
          address: companySettings.address || '',
          city: companySettings.city || '',
          state: companySettings.state || '',
          pincode: companySettings.pincode || '',
          logoUrl: companySettings.logoUrl || '',
        });
        setLogoPreview(companySettings.logoUrl || '');
        if (companySettings.notificationPreferences) {
          setNotifications(companySettings.notificationPreferences);
        }
        if (companySettings.securitySettings) {
          setSecurity(companySettings.securitySettings);
        }
        if (companySettings.estimationConfig) {
          setEstimationConfig((prev) => ({
            ...prev,
            ...companySettings.estimationConfig,
            qualityMultipliers: {
              ...prev.qualityMultipliers,
              ...(companySettings.estimationConfig.qualityMultipliers || {}),
            },
            constructionTypeMultipliers: {
              ...prev.constructionTypeMultipliers,
              ...(companySettings.estimationConfig.constructionTypeMultipliers || {}),
            },
            buildingTypeMultipliers: {
              ...prev.buildingTypeMultipliers,
              ...(companySettings.estimationConfig.buildingTypeMultipliers || {}),
            },
          }));
        }
      }
    } catch (err) {
      toast.error(err.message, 'Settings Load Error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminAPI.updateAdminProfile(profileForm);
      await refreshUser();
      toast.success(res.message, 'Profile Updated');
    } catch (err) {
      toast.error(err.message, 'Profile Error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminAPI.changeAdminPassword(passwordForm);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success(res.message, 'Password Changed');
    } catch (err) {
      toast.error(err.message, 'Password Error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(companyForm).forEach(([k, v]) => fd.append(k, v));
      fd.append('notificationPreferences', JSON.stringify(notifications));
      fd.append('securitySettings', JSON.stringify(security));
      fd.append('estimationConfig', JSON.stringify(estimationConfig));
      if (logoFile) fd.append('logo', logoFile);

      const res = await adminAPI.updateCompanySettings(fd);
      toast.success(res.message, 'Settings Saved');
      await loadSettings();
    } catch (err) {
      toast.error(err.message, 'Settings Error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <SkeletonBlock className="h-96" />;
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Settings
        </h1>

        <BrandLogo variant="light" size="sm" to="" />
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap p-1 rounded-xl bg-white border border-concrete-200 gap-1">
        {[
          { key: 'company', label: 'Company & Logo', icon: Building2 },
          { key: 'profile', label: 'Admin Profile & Password', icon: User },
          { key: 'preferences', label: 'Notifications & Security', icon: Shield },
          { key: 'estimation', label: 'Estimation & BOQ Rates', icon: Calculator },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 ${
                activeTab === t.key ? 'bg-navy-900 text-white' : 'text-concrete-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'company' && (
        <Card>
          <form onSubmit={handleSaveCompany} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-concrete-200">
              <div>
                <h2 className="text-lg font-bold text-navy-900">Corporate Branding &amp; Yard Address</h2>
                <p className="text-xs text-concrete-500">Shown on quotations, reports, and corporate headers.</p>
              </div>
              <div className="flex items-center gap-3">
                {logoPreview && (
                  <img src={logoPreview} alt="Company Logo" className="w-12 h-12 rounded-xl object-cover border" />
                )}
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-navy-400 bg-concrete-50 text-xs font-bold text-navy-900 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-gold-600" />
                  <span>{logoFile ? logoFile.name : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setLogoFile(f);
                        setLogoPreview(URL.createObjectURL(f));
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Company Name" value={companyForm.companyName} onChange={(e) => setCompanyForm((p) => ({ ...p, companyName: e.target.value }))} required />
              <Input label="Proprietor / Owner Name" value={companyForm.ownerName} onChange={(e) => setCompanyForm((p) => ({ ...p, ownerName: e.target.value }))} />
              <Input label="Platform Subtitle" value={companyForm.subtitle} onChange={(e) => setCompanyForm((p) => ({ ...p, subtitle: e.target.value }))} required />
              <Input label="GSTIN Number" value={companyForm.gstNumber} onChange={(e) => setCompanyForm((p) => ({ ...p, gstNumber: e.target.value }))} />
              <Input label="Contact Email" type="email" value={companyForm.contactEmail} onChange={(e) => setCompanyForm((p) => ({ ...p, contactEmail: e.target.value }))} />
              <Input label="Support Email" type="email" value={companyForm.supportEmail} onChange={(e) => setCompanyForm((p) => ({ ...p, supportEmail: e.target.value }))} />
              <Input label="Primary Phone" value={companyForm.contactPhone} onChange={(e) => setCompanyForm((p) => ({ ...p, contactPhone: e.target.value }))} />
              <Input label="Alternate Phone (Optional)" value={companyForm.alternatePhone} onChange={(e) => setCompanyForm((p) => ({ ...p, alternatePhone: e.target.value }))} />
              <div className="md:col-span-2">
                <Input label="Registered Office & Yard Address" value={companyForm.address} onChange={(e) => setCompanyForm((p) => ({ ...p, address: e.target.value }))} />
              </div>
              <Input label="City / Town" value={companyForm.city} onChange={(e) => setCompanyForm((p) => ({ ...p, city: e.target.value }))} />
              <div className="grid grid-cols-2 gap-3">
                <Input label="State" value={companyForm.state} onChange={(e) => setCompanyForm((p) => ({ ...p, state: e.target.value }))} />
                <Input label="Pincode" value={companyForm.pincode} onChange={(e) => setCompanyForm((p) => ({ ...p, pincode: e.target.value }))} />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="gold" leftIcon={Save} loading={saving}>
                Save Company Details
              </Button>
            </div>
          </form>
        </Card>
      )}

      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h2 className="text-lg font-bold text-navy-900 pb-3 border-b border-concrete-200 flex items-center gap-2">
              <User className="w-4 h-4 text-gold-600" />
              <span>Administrator Profile</span>
            </h2>
            <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
              <Input label="Full Name" value={profileForm.name} onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))} required />
              <Input label="Contact Phone" value={profileForm.phone} onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))} />
              <Input label="Organization" value={profileForm.companyName} onChange={(e) => setProfileForm((p) => ({ ...p, companyName: e.target.value }))} />
              <Button type="submit" variant="gold" leftIcon={Save} loading={saving}>
                Update Admin Profile
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="text-lg font-bold text-navy-900 pb-3 border-b border-concrete-200 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-gold-600" />
              <span>Change Admin Password</span>
            </h2>
            <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
              <Input label="Current Password" type="password" icon={Lock} value={passwordForm.currentPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))} required />
              <Input label="New Password" type="password" icon={Lock} value={passwordForm.newPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))} required />
              <Input label="Confirm New Password" type="password" icon={Lock} value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))} required />
              <Button type="submit" variant="primary" leftIcon={KeyRound} loading={saving}>
                Change Password
              </Button>
            </form>
          </Card>
        </div>
      )}

      {activeTab === 'preferences' && (
        <Card>
          <form onSubmit={handleSaveCompany} className="space-y-6">
            <div>
              <h2 className="text-base font-bold text-navy-900 flex items-center gap-2 mb-3">
                <Bell className="w-4 h-4 text-gold-600" />
                <span>Notification Preferences</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                {[
                  ['lowStockAlerts', 'Low Stock & Out-of-Stock Alerts'],
                  ['newOrderAlerts', 'New Customer Order Notifications'],
                  ['enquiryAlerts', 'New Customer Enquiry Alerts'],
                  ['consultancyAlerts', 'Consultancy Booking Request Alerts'],
                  ['dailyDigestEmail', 'Daily Summary Email Digest'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 p-3 rounded-xl border border-concrete-200 bg-concrete-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(notifications[key])}
                      onChange={(e) =>
                        setNotifications((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                    />
                    <span className="font-medium text-navy-900">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-concrete-200">
              <h2 className="text-base font-bold text-navy-900 flex items-center gap-2 mb-3">
                <Shield className="w-4 h-4 text-gold-600" />
                <span>Security &amp; Inventory Thresholds</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Session Timeout (Minutes)"
                  type="number"
                  min="15"
                  max="1440"
                  value={security.sessionTimeoutMinutes}
                  onChange={(e) =>
                    setSecurity((p) => ({ ...p, sessionTimeoutMinutes: Number(e.target.value) }))
                  }
                />
                <Input
                  label="Default Low Stock Threshold"
                  type="number"
                  min="1"
                  value={security.lowStockDefaultThreshold}
                  onChange={(e) =>
                    setSecurity((p) => ({ ...p, lowStockDefaultThreshold: Number(e.target.value) }))
                  }
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3 text-sm">
                <label className="flex items-center gap-3 p-3 rounded-xl border border-concrete-200 bg-concrete-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(security.enforceAtomicStockOnConfirm)}
                    onChange={(e) =>
                      setSecurity((p) => ({ ...p, enforceAtomicStockOnConfirm: e.target.checked }))
                    }
                  />
                  <span className="font-medium text-navy-900">Enforce Atomic Stock Deduction on Confirm</span>
                </label>
                <label className="flex items-center gap-3 p-3 rounded-xl border border-concrete-200 bg-concrete-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(security.allowCustomerSelfRegistration)}
                    onChange={(e) =>
                      setSecurity((p) => ({ ...p, allowCustomerSelfRegistration: e.target.checked }))
                    }
                  />
                  <span className="font-medium text-navy-900">Allow Customer Self-Registration</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="gold" leftIcon={Save} loading={saving}>
                Save Preferences
              </Button>
            </div>
          </form>
        </Card>
      )}

      {activeTab === 'estimation' && (
        <Card>
          <form onSubmit={handleSaveCompany} className="space-y-6">
            <div>
              <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-gold-600" />
                <span>Configurable Material Estimation Rates &amp; BOQ Assumptions</span>
              </h2>
              <p className="text-xs text-concrete-500 mt-0.5">
                Updates apply immediately to new calculations on `/customer/cost-estimator` while preserving historical saved BOQ snapshots.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input
                label="Cement (Bags / sq.ft)"
                type="number"
                step="0.01"
                min="0.05"
                value={estimationConfig.cementBagsPerSqFt}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, cementBagsPerSqFt: Number(e.target.value) }))
                }
              />
              <Input
                label="Steel (Kg / sq.ft)"
                type="number"
                step="0.1"
                min="0.5"
                value={estimationConfig.steelKgPerSqFt}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, steelKgPerSqFt: Number(e.target.value) }))
                }
              />
              <Input
                label="Bricks / Blocks (Pcs / sq.ft)"
                type="number"
                step="0.1"
                min="1"
                value={estimationConfig.bricksPiecesPerSqFt}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, bricksPiecesPerSqFt: Number(e.target.value) }))
                }
              />
              <Input
                label="Sand (Cubic Ft / sq.ft)"
                type="number"
                step="0.05"
                min="0.1"
                value={estimationConfig.sandCftPerSqFt}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, sandCftPerSqFt: Number(e.target.value) }))
                }
              />
              <Input
                label="Aggregates (Cubic Ft / sq.ft)"
                type="number"
                step="0.05"
                min="0.1"
                value={estimationConfig.aggregatesCftPerSqFt}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    aggregatesCftPerSqFt: Number(e.target.value),
                  }))
                }
              />
              <Input
                label="Paint (Litres / sq.ft)"
                type="number"
                step="0.01"
                min="0.01"
                value={estimationConfig.paintLitresPerSqFt}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, paintLitresPerSqFt: Number(e.target.value) }))
                }
              />
              <Input
                label="Tiles Coverage Ratio (per sq.ft)"
                type="number"
                step="0.05"
                min="0.1"
                value={estimationConfig.tilesSqFtRatio}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, tilesSqFtRatio: Number(e.target.value) }))
                }
              />
              <Input
                label="Plumbing Units / Bathroom"
                type="number"
                step="1"
                min="1"
                value={estimationConfig.plumbingUnitsPerBathroom}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    plumbingUnitsPerBathroom: Number(e.target.value),
                  }))
                }
              />
              <Input
                label="Electrical Bundles / Room"
                type="number"
                step="0.25"
                min="0.25"
                value={estimationConfig.electricalBundlesPerRoom}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    electricalBundlesPerRoom: Number(e.target.value),
                  }))
                }
              />
            </div>

            <div className="pt-4 border-t border-concrete-200 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <Input
                label="Basic Quality ×"
                type="number"
                step="0.01"
                value={estimationConfig.qualityMultipliers.Basic}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    qualityMultipliers: { ...p.qualityMultipliers, Basic: Number(e.target.value) },
                  }))
                }
              />
              <Input
                label="Standard Quality ×"
                type="number"
                step="0.01"
                value={estimationConfig.qualityMultipliers.Standard}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    qualityMultipliers: {
                      ...p.qualityMultipliers,
                      Standard: Number(e.target.value),
                    },
                  }))
                }
              />
              <Input
                label="Premium Quality ×"
                type="number"
                step="0.01"
                value={estimationConfig.qualityMultipliers.Premium}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    qualityMultipliers: {
                      ...p.qualityMultipliers,
                      Premium: Number(e.target.value),
                    },
                  }))
                }
              />
              <Input
                label="Commercial Type ×"
                type="number"
                step="0.01"
                value={estimationConfig.constructionTypeMultipliers.Commercial}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    constructionTypeMultipliers: {
                      ...p.constructionTypeMultipliers,
                      Commercial: Number(e.target.value),
                    },
                  }))
                }
              />
              <Input
                label="Extra Floor Factor"
                type="number"
                step="0.01"
                value={estimationConfig.extraFloorFactor}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, extraFloorFactor: Number(e.target.value) }))
                }
              />
              <Input
                label="BOQ GST (%)"
                type="number"
                min="0"
                max="28"
                value={estimationConfig.boqTaxPercent}
                onChange={(e) =>
                  setEstimationConfig((p) => ({ ...p, boqTaxPercent: Number(e.target.value) }))
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <label className="flex items-center gap-3 p-3 rounded-xl border border-concrete-200 bg-concrete-50 cursor-pointer text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(estimationConfig.includeTaxInBoq)}
                  onChange={(e) =>
                    setEstimationConfig((p) => ({ ...p, includeTaxInBoq: e.target.checked }))
                  }
                />
                <span className="font-semibold text-navy-900">Apply GST Tax in BOQs</span>
              </label>
              <Input
                label="Free Delivery Threshold (₹)"
                type="number"
                min="0"
                value={estimationConfig.freeDeliveryThreshold}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    freeDeliveryThreshold: Number(e.target.value),
                  }))
                }
              />
              <Input
                label="Standard Delivery Fee (₹)"
                type="number"
                min="0"
                value={estimationConfig.standardDeliveryCharge}
                onChange={(e) =>
                  setEstimationConfig((p) => ({
                    ...p,
                    standardDeliveryCharge: Number(e.target.value),
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                  Estimation Assumptions Summary
                </label>
                <textarea
                  rows={3}
                  value={estimationConfig.assumptionsNote}
                  onChange={(e) =>
                    setEstimationConfig((p) => ({ ...p, assumptionsNote: e.target.value }))
                  }
                  className="w-full rounded-xl border border-concrete-300 px-3.5 py-2 text-xs text-navy-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                  Engineering Estimate Disclaimer
                </label>
                <textarea
                  rows={3}
                  value={estimationConfig.disclaimer}
                  onChange={(e) =>
                    setEstimationConfig((p) => ({ ...p, disclaimer: e.target.value }))
                  }
                  className="w-full rounded-xl border border-concrete-300 px-3.5 py-2 text-xs text-navy-900"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="gold" leftIcon={Save} loading={saving}>
                Save Estimation &amp; BOQ Settings
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
