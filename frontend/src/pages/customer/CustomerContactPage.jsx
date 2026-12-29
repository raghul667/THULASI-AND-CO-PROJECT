import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatDateShort } from '../../utils/exportUtils';

const ENQUIRY_TONE = {
  New: 'gold',
  'In Progress': 'navy',
  Responded: 'success',
  Closed: 'neutral',
};

export function CustomerContactPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [company, setCompany] = useState(null);
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    message: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [compRes, enqRes] = await Promise.all([
        customerAPI.getCompanyInfo(),
        customerAPI.getMyEnquiries(),
      ]);
      setCompany(compRes.data || null);
      setEnquiries(enqRes.data?.enquiries || []);
    } catch (err) {
      toast.error(err.message, 'Load Error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.subject.trim() || !form.message.trim()) {
      toast.error('Please complete Name, Email, Subject, and Message.', 'Incomplete Form');
      return;
    }

    setSubmitting(true);
    try {
      const res = await customerAPI.submitEnquiry({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        materialCategory: 'General Contact',
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      toast.success(res.message, 'Enquiry Sent');
      setForm((prev) => ({ ...prev, subject: '', message: '' }));
      await loadData();
    } catch (err) {
      toast.error(err.message, 'Submit Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Contact Us
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Live Admin-Configured Company Contact Info */}
        <div className="lg:col-span-5 space-y-5">
          <Card variant="navy" className="bg-blueprint-grid space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#B58A4A] text-white flex items-center justify-center">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  {company?.companyName || "Srii Thulasi Trader's"}
                </h2>
                <p className="text-xs text-gold-300">
                  Proprietor: {company?.ownerName || 'V. K. Karthik'}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm text-concrete-200 pt-2 border-t border-navy-800">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-gold-400 shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-white">Office &amp; Supply Yard</p>
                  <p className="text-xs text-concrete-300">
                    {[company?.address, company?.city, company?.state, company?.pincode]
                      .filter(Boolean)
                      .join(', ') || '27, Kodumudi Road, Arachalur, Tamil Nadu'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-gold-400 shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-white">Phone Support</p>
                  <p className="text-xs text-concrete-300 font-mono">
                    {company?.contactPhone || '9965239595'}
                    {company?.alternatePhone ? ` / ${company.alternatePhone}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-gold-400 shrink-0 mt-1" />
                <div>
                  <p className="font-semibold text-white">Email Desk</p>
                  <p className="text-xs text-concrete-300">
                    {company?.supportEmail || company?.contactEmail || 'midhunkarthi82@gmail.com'}
                  </p>
                </div>
              </div>

              {(company?.gstNumber || '33ASJPK7378N1ZO') && (
                <div className="pt-2 border-t border-navy-800 text-xs font-mono text-gold-300">
                  GSTIN: {company?.gstNumber || '33ASJPK7378N1ZO'}
                </div>
              )}
            </div>
          </Card>

          <Card className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-navy-900">Business Hours</h3>
            <p className="text-xs text-concrete-600">
              Monday – Saturday: 6:30 AM to 8:30 PM IST
            </p>
          </Card>
        </div>

        {/* Right: Contact Form */}
        <Card className="lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-lg font-extrabold text-navy-900">Send Us a Message</h2>
            <p className="text-xs text-concrete-500">
              Your enquiry receives a unique tracking ID immediately.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your full name"
                required
              />
              <Input
                label="Email Address *"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Mobile Number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit mobile number"
              />
              <Input
                label="Subject *"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="e.g., Bulk Cement Dispatch Schedule"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Message *
              </label>
              <textarea
                rows={4}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Share your project questions, delivery pincode, or material enquiry..."
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2.5 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="gold" leftIcon={Send} loading={submitting}>
                Submit Enquiry
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* Customer Enquiry History */}
      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-navy-900 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-gold-600" />
          My Submitted Enquiries ({enquiries.length})
        </h2>

        {loading ? (
          <SkeletonBlock className="h-36" />
        ) : enquiries.length === 0 ? (
          <Card className="py-8 text-center text-sm text-concrete-500">
            No enquiries submitted from your account yet.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {enquiries.map((enq) => (
              <Card key={enq._id} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-gold-700">{enq.enquiryId}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-concrete-500">{formatDateShort(enq.createdAt)}</span>
                    <Badge tone={ENQUIRY_TONE[enq.status] || 'neutral'} dot>
                      {enq.status}
                    </Badge>
                  </div>
                </div>
                <h3 className="font-bold text-navy-900">{enq.subject}</h3>
                <p className="text-xs text-concrete-600">{enq.message}</p>
                {enq.adminResponse && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-950">
                    <span className="font-bold">{company?.companyName || "Srii Thulasi Trader's"} Response: </span>
                    {enq.adminResponse}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
