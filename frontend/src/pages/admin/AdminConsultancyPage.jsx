import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Compass, Search, UserCheck, X, XCircle } from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatDateShort } from '../../utils/exportUtils';

const BOOKING_TONE = {
  Pending: 'warning',
  Approved: 'success',
  Rejected: 'error',
  Rescheduled: 'gold',
  Completed: 'navy',
};

export function AdminConsultancyPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({
    status: 'Approved',
    scheduledDate: '',
    assignedConsultant: '',
    consultancyNotes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.listConsultancies({
        search: search.trim() || undefined,
        status: statusFilter,
      });
      setBookings(res.data?.bookings || []);
    } catch (err) {
      toast.error(err.message, 'Consultancy Error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(loadBookings, 200);
    return () => clearTimeout(timer);
  }, [loadBookings]);

  const openManage = (b) => {
    setSelected(b);
    setForm({
      status: b.status,
      scheduledDate: (b.scheduledDate || b.preferredDate || '').slice(0, 10),
      assignedConsultant: b.assignedConsultant || '',
      consultancyNotes: b.consultancyNotes || '',
    });
  };

  const quickUpdate = async (booking, status) => {
    try {
      const res = await adminAPI.updateConsultancyBooking(booking._id, { status });
      toast.success(`${res.message} Customer notified.`, 'Booking Updated');
      await loadBookings();
    } catch (err) {
      toast.error(err.message, 'Update Failed');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await adminAPI.updateConsultancyBooking(selected._id, form);
      toast.success(`${res.message} Customer notified.`, 'Consultancy Saved');
      setSelected(null);
      await loadBookings();
    } catch (err) {
      toast.error(err.message, 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Consultancy
        </h1>
      </div>

      <Card padding="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Booking ID, customer, project, or site..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Pending', 'Approved', 'Rescheduled', 'Completed', 'Rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  statusFilter === st
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-concrete-600 border-concrete-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <Card padding="p-0" className="overflow-hidden">
        {loading && bookings.length === 0 ? (
          <div className="p-6"><SkeletonBlock className="h-48" /></div>
        ) : bookings.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Compass className="w-10 h-10 text-concrete-400 mx-auto" />
            <p className="font-bold text-navy-900">No consultancy bookings found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Booking ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Project &amp; Site</th>
                  <th className="py-3.5 px-4">Preferred / Scheduled</th>
                  <th className="py-3.5 px-4">Consultant</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {bookings.map((b) => (
                  <tr key={b._id} className="hover:bg-concrete-50">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900">{b.bookingId}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{b.customerName}</p>
                      <p className="font-mono text-xs text-concrete-500">{b.customerId}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="font-bold text-navy-900">{b.projectType}</p>
                      <p className="text-concrete-500">{b.siteLocation} ({b.estimatedAreaSqFt || 0} sq.ft)</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-gold-600" /> {formatDateShort(b.scheduledDate || b.preferredDate)}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium text-navy-800">
                      {b.assignedConsultant || 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={BOOKING_TONE[b.status] || 'neutral'} dot>{b.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {b.status === 'Pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => quickUpdate(b, 'Approved')}
                              title="Approve Booking"
                              className="p-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => quickUpdate(b, 'Rejected')}
                              title="Reject Booking"
                              className="p-2 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-600 hover:text-white"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <Button size="sm" variant="outline" onClick={() => openManage(b)}>
                          Manage
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Manage Booking Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setSelected(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-elevated overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-gold-300">{selected.bookingId}</p>
                <h2 className="text-base font-extrabold">{selected.projectType}</h2>
              </div>
              <button type="button" onClick={() => !saving && setSelected(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-concrete-50 border border-concrete-200 text-xs space-y-1">
                <p className="font-bold text-navy-900">{selected.customerName} • {selected.siteLocation}</p>
                <p className="text-concrete-700">{selected.projectDetails}</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase text-navy-800">Booking Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full rounded-xl border border-concrete-200 px-3 py-2.5 text-sm"
                  >
                    {['Pending', 'Approved', 'Rescheduled', 'Completed', 'Rejected'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Scheduled Date"
                  type="date"
                  value={form.scheduledDate}
                  onChange={(e) => setForm((p) => ({ ...p, scheduledDate: e.target.value }))}
                />
              </div>

              <Input
                label="Assigned Consultant"
                icon={UserCheck}
                placeholder="e.g., Er. Sundararajan (Structural Lead)"
                value={form.assignedConsultant}
                onChange={(e) => setForm((p) => ({ ...p, assignedConsultant: e.target.value }))}
              />

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase text-navy-800">Consultancy Notes</label>
                <textarea
                  rows={3}
                  value={form.consultancyNotes}
                  onChange={(e) => setForm((p) => ({ ...p, consultancyNotes: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button variant="outline" disabled={saving} onClick={() => setSelected(null)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving}>Save &amp; Notify Customer</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
