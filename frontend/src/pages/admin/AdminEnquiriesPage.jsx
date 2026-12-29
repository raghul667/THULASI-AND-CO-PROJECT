import { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Search, Send, X } from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatDateShort } from '../../utils/exportUtils';

const ENQ_TONE = {
  New: 'gold',
  'In Progress': 'navy',
  Responded: 'success',
  Closed: 'neutral',
};

export function AdminEnquiriesPage() {
  const toast = useToast();
  const [enquiries, setEnquiries] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [nextStatus, setNextStatus] = useState('Responded');
  const [saving, setSaving] = useState(false);

  const loadEnquiries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.listEnquiries({
        search: search.trim() || undefined,
        status: statusFilter,
      });
      setEnquiries(res.data?.enquiries || []);
    } catch (err) {
      toast.error(err.message, 'Enquiries Error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(loadEnquiries, 200);
    return () => clearTimeout(timer);
  }, [loadEnquiries]);

  const handleRespond = async (e) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setSaving(true);
    try {
      const res = await adminAPI.respondToEnquiry(selected._id, {
        reply: replyText.trim(),
        status: nextStatus,
      });
      toast.success(res.message, 'Reply Sent');
      setSelected(res.data.enquiry);
      setReplyText('');
      await loadEnquiries();
    } catch (err) {
      toast.error(err.message, 'Reply Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (enq, status) => {
    try {
      const res = await adminAPI.updateEnquiryStatus(enq._id, status);
      toast.success(res.message, 'Status Updated');
      if (selected?._id === enq._id) setSelected(res.data.enquiry);
      await loadEnquiries();
    } catch (err) {
      toast.error(err.message, 'Status Error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Enquiries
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
              placeholder="Search Enquiry ID, customer, or subject..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['All', 'New', 'In Progress', 'Responded', 'Closed'].map((st) => (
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
        {loading && enquiries.length === 0 ? (
          <div className="p-6"><SkeletonBlock className="h-48" /></div>
        ) : enquiries.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <MessageSquare className="w-10 h-10 text-concrete-400 mx-auto" />
            <p className="font-bold text-navy-900">No enquiries match your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Enquiry ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Subject &amp; Category</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {enquiries.map((enq) => (
                  <tr key={enq._id} className="hover:bg-concrete-50">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900">{enq.enquiryId}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{enq.customerName}</p>
                      <p className="text-xs text-concrete-500">{enq.customerEmail}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-navy-900">{enq.subject}</p>
                      <p className="text-xs text-concrete-500">Category: {enq.materialCategory}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-concrete-600">{formatDateShort(enq.createdAt)}</td>
                    <td className="py-3.5 px-4">
                      <Badge tone={ENQ_TONE[enq.status] || 'neutral'} dot>{enq.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelected(enq);
                          setNextStatus(enq.status === 'New' ? 'Responded' : enq.status);
                          setReplyText('');
                        }}
                      >
                        View &amp; Reply
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Enquiry Thread & Response Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setSelected(null)} />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-gold-300">{selected.enquiryId} • {selected.materialCategory}</p>
                <h2 className="text-base font-extrabold">{selected.subject}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">{selected.customerName} ({selected.customerId || 'Guest'})</span>
                  <select
                    value={selected.status}
                    onChange={(e) => handleStatusChange(selected, e.target.value)}
                    className="rounded-lg border border-concrete-300 bg-white px-2.5 py-1 text-xs font-bold"
                  >
                    {['New', 'In Progress', 'Responded', 'Closed'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <p className="text-concrete-500">{selected.customerEmail} • {selected.customerPhone}</p>
                <p className="text-sm text-navy-900 pt-2">{selected.message}</p>
              </div>

              {/* Response History */}
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-navy-900">Response History ({selected.responses?.length || 0})</p>
                {(selected.responses || []).map((r, i) => (
                  <div key={r._id || i} className="p-3.5 rounded-xl bg-navy-50 border border-navy-200 text-xs">
                    <p className="text-navy-900 text-sm">{r.reply}</p>
                    <p className="text-concrete-500 mt-1">{r.responderName} • {formatDateShort(r.createdAt)}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleRespond} className="space-y-3 pt-2 border-t border-concrete-200">
                <textarea
                  rows={3}
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write official response to customer enquiry..."
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                />
                <div className="flex items-center justify-between gap-3">
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="rounded-xl border border-concrete-200 px-3 py-2 text-xs font-bold"
                  >
                    <option value="In Progress">Set In Progress</option>
                    <option value="Responded">Set Responded</option>
                    <option value="Closed">Set Closed</option>
                  </select>
                  <Button type="submit" variant="gold" size="sm" leftIcon={Send} loading={saving}>
                    Send Reply
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
