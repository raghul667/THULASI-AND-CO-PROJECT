import { useCallback, useEffect, useState } from 'react';
import { Calendar, Compass, HardHat, MapPin, Send, UserCheck } from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatDateShort } from '../../utils/exportUtils';

const STATUS_TONE = {
  Pending: 'warning',
  Approved: 'success',
  Rejected: 'error',
  Rescheduled: 'navy',
  Completed: 'gold',
};

const PROJECT_TYPES = [
  'Residential House Construction',
  'Commercial Building Material Planning',
  'Structural & BOQ Estimation',
  'Renovation & Material Upgrade',
  'Site Inspection & Soil/Foundation Advice',
];

export function CustomerConsultancyPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    projectType: PROJECT_TYPES[0],
    siteLocation: [user?.city, user?.state].filter(Boolean).join(', '),
    estimatedAreaSqFt: '',
    preferredDate: '',
    projectDetails: '',
  });

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerAPI.getConsultancies();
      setBookings(res.data?.bookings || []);
    } catch (err) {
      toast.error(err.message, 'Consultancy Load Failed');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.siteLocation.trim() || !form.preferredDate || !form.projectDetails.trim()) {
      toast.error('Please fill site location, preferred date, and project details.', 'Missing Fields');
      return;
    }

    setSubmitting(true);
    try {
      const res = await customerAPI.createConsultancyBooking({
        projectType: form.projectType,
        siteLocation: form.siteLocation.trim(),
        estimatedAreaSqFt: Number(form.estimatedAreaSqFt) || 0,
        preferredDate: form.preferredDate,
        projectDetails: form.projectDetails.trim(),
      });
      toast.success(res.message, 'Booking Submitted');
      setForm((prev) => ({
        ...prev,
        estimatedAreaSqFt: '',
        preferredDate: '',
        projectDetails: '',
      }));
      await loadBookings();
    } catch (err) {
      toast.error(err.message, 'Booking Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Consultancy
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Booking Form */}
        <Card className="lg:col-span-5 space-y-5 h-fit">
          <div className="flex items-center gap-2.5 border-b border-concrete-200 pb-3">
            <div className="w-9 h-9 rounded-xl bg-navy-900 text-gold-400 flex items-center justify-center">
              <HardHat className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-navy-900">Book a Site / Material Consultation</h2>
              <p className="text-xs text-concrete-500">Approved dates &amp; notes update live below.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Project Type *
              </label>
              <select
                value={form.projectType}
                onChange={(e) => setForm({ ...form, projectType: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-concrete-300 bg-white text-sm text-navy-900 focus:outline-none focus:border-gold-500"
              >
                {PROJECT_TYPES.map((pt) => (
                  <option key={pt} value={pt}>
                    {pt}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Site Location *"
              value={form.siteLocation}
              onChange={(e) => setForm({ ...form, siteLocation: e.target.value })}
              placeholder="e.g., Anna Nagar, Chennai"
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Estimated Area (sq.ft)"
                type="number"
                min="0"
                value={form.estimatedAreaSqFt}
                onChange={(e) => setForm({ ...form, estimatedAreaSqFt: e.target.value })}
                placeholder="e.g., 1800"
              />
              <Input
                label="Preferred Date *"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={form.preferredDate}
                onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Project Details &amp; Questions *
              </label>
              <textarea
                rows={4}
                required
                value={form.projectDetails}
                onChange={(e) => setForm({ ...form, projectDetails: e.target.value })}
                placeholder="Describe current stage (foundation, plinth, roof slab), approximate timeline, and materials needed..."
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2.5 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
              />
            </div>

            <Button type="submit" variant="gold" className="w-full" leftIcon={Send} loading={submitting}>
              Request Consultancy Slot
            </Button>
          </form>
        </Card>

        {/* Booking History */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-extrabold text-navy-900">
            My Consultancy Bookings ({bookings.length})
          </h2>

          {loading ? (
            <SkeletonBlock className="h-56" />
          ) : bookings.length === 0 ? (
            <Card className="py-12 text-center space-y-2">
              <Compass className="w-10 h-10 text-concrete-400 mx-auto" />
              <p className="font-bold text-navy-900">No consultancy bookings yet</p>
              <p className="text-sm text-concrete-500">
                Submit a booking request using the form to receive expert engineering guidance.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {bookings.map((b) => (
                <Card key={b._id} className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-gold-700">
                          {b.bookingId}
                        </span>
                        <Badge tone={STATUS_TONE[b.status] || 'neutral'} dot>
                          {b.status}
                        </Badge>
                      </div>
                      <h3 className="text-base font-extrabold text-navy-900 mt-1">
                        {b.projectType}
                      </h3>
                    </div>

                    <div className="text-xs text-concrete-600 flex items-center gap-1.5 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-gold-600" />
                      Preferred: {formatDateShort(b.preferredDate)}
                    </div>
                  </div>

                  <p className="text-sm text-concrete-600">{b.projectDetails}</p>

                  <div className="flex flex-wrap gap-4 text-xs text-concrete-500 pt-2 border-t border-concrete-200">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-navy-700" />
                      {b.siteLocation}
                    </span>
                    {b.estimatedAreaSqFt > 0 && (
                      <span className="font-mono">{b.estimatedAreaSqFt.toLocaleString('en-IN')} sq.ft</span>
                    )}
                    {b.assignedConsultant && (
                      <span className="flex items-center gap-1 text-navy-900 font-semibold">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                        Consultant: {b.assignedConsultant}
                      </span>
                    )}
                    {b.scheduledDate && (
                      <span className="font-semibold text-navy-900">
                        Confirmed Date: {formatDateShort(b.scheduledDate)}
                      </span>
                    )}
                  </div>

                  {b.consultancyNotes && (
                    <div className="bg-navy-900/5 border border-navy-900/10 rounded-xl p-3 text-xs text-navy-900">
                      <span className="font-bold">Consultant Notes: </span>
                      {b.consultancyNotes}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
