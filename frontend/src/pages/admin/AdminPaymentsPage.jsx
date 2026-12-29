import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CreditCard,
  Download,
  Eye,
  FileDown,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import {
  exportRowsToExcel,
  exportRowsToPdf,
  formatCurrencyINR,
  formatDateShort,
} from '../../utils/exportUtils';

const PAY_TONE = {
  Pending: 'warning',
  Successful: 'success',
  Failed: 'error',
  'Partially Refunded': 'warning',
  Refunded: 'neutral',
};

export function AdminPaymentsPage() {
  const toast = useToast();
  const [payments, setPayments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [statusForm, setStatusForm] = useState({
    status: 'Pending',
    transactionReference: '',
    verifiedPaymentRecord: false,
    reconciliationNote: '',
  });
  const [refundMode, setRefundMode] = useState(false);
  const [refundForm, setRefundForm] = useState({
    refundAmount: '',
    refundReference: '',
    refundReason: '',
  });
  const [saving, setSaving] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminAPI.listPayments({
        search: search.trim() || undefined,
        status: statusFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setPayments(res.data?.payments || []);
    } catch (err) {
      toast.error(err.message, 'Payments Error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, startDate, endDate, toast]);

  useEffect(() => {
    const timer = setTimeout(loadPayments, 200);
    return () => clearTimeout(timer);
  }, [loadPayments]);

  const openPaymentModal = (pay) => {
    setSelected(pay);
    setRefundMode(false);
    setStatusForm({
      status: pay.status,
      transactionReference: pay.transactionReference || '',
      verifiedPaymentRecord: Boolean(pay.isVerifiedRecord),
      reconciliationNote: pay.reconciliationNote || '',
    });
    const remaining = Math.max(pay.amount - (pay.refundAmount || 0), 0);
    setRefundForm({
      refundAmount: String(remaining),
      refundReference: '',
      refundReason: 'Order cancellation / quality settlement refund',
    });
  };

  const handleUpdatePayment = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await adminAPI.updatePaymentStatus(selected._id, statusForm);
      toast.success(res.message, 'Payment Reconciled');
      setSelected(null);
      await loadPayments();
    } catch (err) {
      toast.error(err.message, 'Verification Required');
    } finally {
      setSaving(false);
    }
  };

  const handleProcessRefund = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await adminAPI.processPaymentRefund(selected._id, {
        refundAmount: Number(refundForm.refundAmount),
        refundReference: refundForm.refundReference.trim(),
        refundReason: refundForm.refundReason.trim(),
      });
      toast.success(res.message, 'Refund Processed');
      setSelected(null);
      await loadPayments();
    } catch (err) {
      toast.error(err.message, 'Refund Blocked');
    } finally {
      setSaving(false);
    }
  };

  const buildExportRows = () => ({
    columns: [
      'Payment ID',
      'Order ID',
      'Customer',
      'Method',
      'Reference',
      'Amount (INR)',
      'Refunded (INR)',
      'Date',
      'Status',
    ],
    rows: payments.map((p) => ({
      paymentId: p.paymentId,
      orderId: p.orderId,
      customerName: `${p.customerName} (${p.customerId || '-'})`,
      paymentMethod: p.paymentMethod,
      transactionReference: p.transactionReference || '—',
      amount: p.amount,
      refundAmount: p.refundAmount || 0,
      date: formatDateShort(p.paymentDate),
      status: p.status,
    })),
  });

  const handleExport = async (fmt) => {
    const data = buildExportRows();
    try {
      if (fmt === 'excel') {
        await exportRowsToExcel({
          title: "Srii Thulasi Trader's - Payment & Refund Records",
          filename: 'thulasi-payments-export',
          ...data,
        });
        toast.success('Exported payment records to Excel.', 'Export Complete');
      } else {
        await exportRowsToPdf({
          title: 'Payment & Refund Audit Statement',
          filename: 'thulasi-payments-export',
          ...data,
          summaryEntries: [`Transactions: ${payments.length}`],
        });
        toast.success('Exported payment records to PDF.', 'Export Complete');
      }
    } catch (err) {
      toast.error(err.message || 'Export failed.', 'Export Error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Payment Management
        </h1>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" leftIcon={Download} onClick={() => handleExport('excel')} disabled={payments.length === 0}>
            Export Excel
          </Button>
          <Button variant="gold" size="sm" leftIcon={FileDown} onClick={() => handleExport('pdf')} disabled={payments.length === 0}>
            Export PDF
          </Button>
        </div>
      </div>

      {/* Security & Demo Payment Transparency Banner */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-950">
        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-extrabold uppercase tracking-wider text-amber-900">
            Manual &amp; Demo Settlement Workflow Policy
          </p>
          <p className="mt-0.5">
            No live third-party gateway is connected. Payments begin as <strong>Pending</strong> and require authorized admin verification against an authentic UTR/bank reference before becoming <strong>Successful</strong>. Raw card numbers, CVVs, and banking credentials are never accepted or stored.
          </p>
        </div>
      </div>

      <Card padding="p-4" className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Payment ID, Order ID, Customer, or UTR Reference..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2 text-sm"
            />
          </div>
          <Input label="From Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="To Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['All', 'Pending', 'Successful', 'Failed', 'Partially Refunded', 'Refunded'].map((st) => (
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
      </Card>

      <Card padding="p-0" className="overflow-hidden">
        {loading && payments.length === 0 ? (
          <div className="p-6"><SkeletonBlock className="h-48" /></div>
        ) : payments.length === 0 ? (
          <div className="py-14 text-center text-sm text-concrete-500">
            No payment records match your current search or filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Payment ID</th>
                  <th className="py-3.5 px-4">Order ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Method &amp; Reference</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-concrete-50">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900">
                      {p.paymentId}
                      {p.isDemoWorkflow !== false && (
                        <span className="block text-[10px] text-concrete-400">Manual/Demo</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-gold-700">{p.orderId}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{p.customerName}</p>
                      <p className="font-mono text-xs text-concrete-500">{p.customerId || '—'}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="font-semibold flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-navy-700" />
                        {p.paymentMethod}
                      </p>
                      <p className="font-mono text-concrete-500">{p.transactionReference || 'Pending ref'}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-navy-900">
                      {formatCurrencyINR(p.amount)}
                      {p.refundAmount > 0 && (
                        <span className="block text-[10px] text-red-600">
                          Refunded: {formatCurrencyINR(p.refundAmount)}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-concrete-600">{formatDateShort(p.paymentDate)}</td>
                    <td className="py-3.5 px-4">
                      <Badge tone={PAY_TONE[p.status] || 'neutral'} dot>{p.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button variant="outline" size="sm" leftIcon={Eye} onClick={() => openPaymentModal(p)}>
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Verification & Refund Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setSelected(null)} />
          <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-gold-300">{selected.paymentId} • {selected.orderId}</p>
                <h2 className="text-base font-extrabold">Payment Verification &amp; Refund Controls</h2>
              </div>
              <button type="button" onClick={() => !saving && setSelected(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 text-xs space-y-1">
                <p><span className="font-bold">Customer:</span> {selected.customerName} ({selected.customerId})</p>
                <p><span className="font-bold">Order Amount:</span> {formatCurrencyINR(selected.amount)} · <span className="font-bold">Already Refunded:</span> {formatCurrencyINR(selected.refundAmount || 0)}</p>
                <p><span className="font-bold">Order Status:</span> {selected.order?.orderStatus || '—'}</p>
              </div>

              {['Successful', 'Partially Refunded'].includes(selected.status) && selected.refundStatus !== 'Refunded' && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={!refundMode ? 'primary' : 'outline'}
                    onClick={() => setRefundMode(false)}
                  >
                    Status Verification
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={refundMode ? 'danger' : 'outline'}
                    leftIcon={RotateCcw}
                    onClick={() => setRefundMode(true)}
                  >
                    Issue Refund
                  </Button>
                </div>
              )}

              {!refundMode ? (
                <form onSubmit={handleUpdatePayment} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">Payment Status</label>
                    <select
                      value={statusForm.status}
                      onChange={(e) => setStatusForm((p) => ({ ...p, status: e.target.value }))}
                      className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Successful">Successful</option>
                      <option value="Failed">Failed</option>
                      <option value="Refunded">Refunded</option>
                    </select>
                  </div>

                  <Input
                    label="Transaction Reference ID"
                    placeholder="e.g., UTR / Bank / UPI Reference"
                    value={statusForm.transactionReference}
                    onChange={(e) => setStatusForm((p) => ({ ...p, transactionReference: e.target.value }))}
                  />

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-gold-50 border border-gold-200 text-xs text-navy-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={statusForm.verifiedPaymentRecord}
                      onChange={(e) => setStatusForm((p) => ({ ...p, verifiedPaymentRecord: e.target.checked }))}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-gold-700" /> Verified Bank/Settlement Record</strong>
                      Confirm verified settlement receipt before marking Successful.
                    </span>
                  </label>

                  <Input
                    label="Reconciliation Note"
                    value={statusForm.reconciliationNote}
                    onChange={(e) => setStatusForm((p) => ({ ...p, reconciliationNote: e.target.value }))}
                  />

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
                    <Button type="submit" variant="gold" loading={saving}>Update Payment</Button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleProcessRefund} className="space-y-4 p-4 rounded-xl border border-red-200 bg-red-50/40">
                  <Input
                    label={`Refund Amount (Max ${formatCurrencyINR(selected.amount - (selected.refundAmount || 0))}) *`}
                    type="number"
                    min="1"
                    max={selected.amount - (selected.refundAmount || 0)}
                    value={refundForm.refundAmount}
                    onChange={(e) => setRefundForm((p) => ({ ...p, refundAmount: e.target.value }))}
                    required
                  />
                  <Input
                    label="Refund Reference ID *"
                    placeholder="e.g., REF-NEFT-88219"
                    value={refundForm.refundReference}
                    onChange={(e) => setRefundForm((p) => ({ ...p, refundReference: e.target.value }))}
                    required
                  />
                  <Input
                    label="Refund Reason *"
                    value={refundForm.refundReason}
                    onChange={(e) => setRefundForm((p) => ({ ...p, refundReason: e.target.value }))}
                    required
                  />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setRefundMode(false)}>Back</Button>
                    <Button type="submit" variant="danger" loading={saving}>Process Refund</Button>
                  </div>
                </form>
              )}

              {(selected.auditLogs || []).length > 0 && (
                <div className="space-y-2 pt-3 border-t border-concrete-200">
                  <p className="text-xs font-bold uppercase text-navy-900">Payment Audit Trail</p>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto text-[11px]">
                    {selected.auditLogs.slice().reverse().map((log, i) => (
                      <div key={i} className="p-2 rounded-lg bg-concrete-50 border border-concrete-200">
                        <span className="font-bold text-navy-900">{log.action}:</span> {log.detail}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
