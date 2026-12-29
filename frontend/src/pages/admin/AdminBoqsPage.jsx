import { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Eye,
  FileDown,
  FileSpreadsheet,
  Search,
  Send,
  X,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { exportBoqPdf, formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

const BOQ_STATUSES = [
  'Draft',
  'Submitted',
  'Under Review',
  'Quotation Sent',
  'Accepted',
  'Rejected',
];

const BOQ_TONE = {
  Draft: 'neutral',
  Submitted: 'gold',
  'Under Review': 'navy',
  'Quotation Sent': 'gold',
  Accepted: 'success',
  Rejected: 'error',
};

export function AdminBoqsPage() {
  const toast = useToast();
  const [boqs, setBoqs] = useState([]);
  const [companyInfo, setCompanyInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [selectedBoq, setSelectedBoq] = useState(null);
  const [statusInput, setStatusInput] = useState('Under Review');
  const [adminNotes, setAdminNotes] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  // Convert to Quotation state inside modal
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertForm, setConvertForm] = useState({
    validDays: 14,
    taxPercent: 18,
    useLatestPrices: true,
    sendImmediately: true,
    notes: '',
  });
  const [converting, setConverting] = useState(false);

  const loadBoqs = useCallback(async () => {
    setLoading(true);
    try {
      const [boqRes, setRes] = await Promise.all([
        adminAPI.listBoqs({
          search: search.trim() || undefined,
          status: statusFilter,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        adminAPI.getSettings().catch(() => null),
      ]);
      setBoqs(boqRes.data?.boqs || []);
      if (setRes?.data?.companySettings) {
        setCompanyInfo(setRes.data.companySettings);
      }
    } catch (err) {
      toast.error(err.message, 'BOQ Load Error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, startDate, endDate, toast]);

  useEffect(() => {
    const timer = setTimeout(loadBoqs, 200);
    return () => clearTimeout(timer);
  }, [loadBoqs]);

  const openInspector = async (boq) => {
    setSelectedBoq(boq);
    setStatusInput(boq.status);
    setAdminNotes(boq.adminNotes || '');
    setConvertOpen(false);
    setConvertForm({
      validDays: 14,
      taxPercent: boq.taxPercent ?? 18,
      useLatestPrices: true,
      sendImmediately: true,
      notes: `Formal quotation prepared from customer BOQ ${boq.boqId}`,
    });
    try {
      const res = await adminAPI.getBoqById(boq._id);
      if (res.data?.boq) {
        setSelectedBoq(res.data.boq);
      }
    } catch {
      // keep row snapshot
    }
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!selectedBoq) return;
    setSavingStatus(true);
    try {
      const res = await adminAPI.updateBoqStatus(selectedBoq._id, {
        status: statusInput,
        adminNotes,
      });
      toast.success(res.message, 'BOQ Status Updated');
      if (res.data?.boq) {
        setSelectedBoq((prev) => ({ ...prev, ...res.data.boq }));
      }
      await loadBoqs();
    } catch (err) {
      toast.error(err.message, 'Update Failed');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleConvertQuotation = async (e) => {
    e.preventDefault();
    if (!selectedBoq) return;
    setConverting(true);
    try {
      const res = await adminAPI.convertBoqToQuotation(selectedBoq._id, {
        validDays: Number(convertForm.validDays) || 14,
        taxPercent: Number(convertForm.taxPercent),
        useLatestPrices: convertForm.useLatestPrices,
        sendImmediately: convertForm.sendImmediately,
        notes: convertForm.notes,
        adminNotes,
      });
      toast.success(res.message, 'Converted to Formal Quotation');
      setConvertOpen(false);
      if (res.data?.boq) {
        setSelectedBoq(res.data.boq);
        setStatusInput(res.data.boq.status);
      }
      await loadBoqs();
    } catch (err) {
      toast.error(err.message, 'Conversion Failed');
    } finally {
      setConverting(false);
    }
  };

  const editedCount = (boq) => (boq.items || []).filter((i) => i.isQuantityEdited).length;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          BOQ Management
        </h1>
      </div>

      {/* Filters Card */}
      <Card padding="p-4" className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search BOQ ID, customer name, ID, or project name..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
            />
          </div>
          <Input
            label="From Date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Input
            label="To Date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {['All', ...BOQ_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  statusFilter === st
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-concrete-600 border-concrete-200 hover:bg-concrete-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {(search || statusFilter !== 'All' || startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('All');
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-bold text-gold-700 hover:underline"
            >
              Clear Filters
            </button>
          )}
        </div>
      </Card>

      {/* BOQs Table */}
      <Card padding="p-0" className="overflow-hidden">
        {loading && boqs.length === 0 ? (
          <div className="p-6"><SkeletonBlock className="h-56" /></div>
        ) : boqs.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Calculator className="w-10 h-10 text-concrete-400 mx-auto" />
            <p className="font-bold text-navy-900">No BOQ records match your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">BOQ Ref</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Project Summary</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4 text-right">Est. Grand Total</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {boqs.map((b) => {
                  const edits = editedCount(b);
                  return (
                    <tr key={b._id} className="hover:bg-concrete-50">
                      <td className="py-3.5 px-4 font-mono text-xs font-extrabold text-navy-900 whitespace-nowrap">
                        {b.boqId}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-navy-900">{b.customerName}</p>
                        <p className="font-mono text-xs text-concrete-500">{b.customerId}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-navy-900">{b.projectDetails?.projectName}</p>
                        <p className="text-xs text-concrete-500">
                          {Number(b.projectDetails?.builtUpAreaSqFt || 0).toLocaleString('en-IN')}{' '}
                          sq.ft · {b.projectDetails?.floors}F · {b.projectDetails?.quality} ·{' '}
                          {b.projectDetails?.constructionType}
                        </p>
                        {edits > 0 && (
                          <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                            {edits} Customer Qty Edit(s)
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-concrete-600 whitespace-nowrap">
                        {formatDateShort(b.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-extrabold text-navy-900 whitespace-nowrap">
                        {formatCurrencyINR(b.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 space-y-1">
                        <Badge tone={BOQ_TONE[b.status] || 'neutral'} dot>
                          {b.status}
                        </Badge>
                        {b.convertedQuotationId && (
                          <p className="text-[11px] font-mono text-gold-700 font-bold">
                            → {b.convertedQuotationId}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={Eye}
                            onClick={() => openInspector(b)}
                          >
                            Inspect
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={FileDown}
                            onClick={() => exportBoqPdf(b, companyInfo)}
                          >
                            PDF
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Inspector Modal */}
      {selectedBoq && (
        <div className="fixed inset-0 z-50 bg-navy-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-modal border border-concrete-200 max-w-5xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-concrete-200 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-sm font-extrabold text-gold-700">
                    {selectedBoq.boqId}
                  </span>
                  <Badge tone={BOQ_TONE[selectedBoq.status] || 'neutral'} dot>
                    {selectedBoq.status}
                  </Badge>
                  {selectedBoq.convertedQuotationId && (
                    <Badge tone="gold">Converted Quote: {selectedBoq.convertedQuotationId}</Badge>
                  )}
                </div>
                <h2 className="text-xl font-extrabold text-navy-900 mt-1">
                  {selectedBoq.projectDetails?.projectName}
                </h2>
                <p className="text-xs text-concrete-500">
                  Customer: {selectedBoq.customerName} ({selectedBoq.customerId}) · Submitted on{' '}
                  {formatDateShort(selectedBoq.createdAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedBoq(null)}
                className="p-2 rounded-lg text-concrete-500 hover:bg-concrete-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Project Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-concrete-50 p-4 rounded-xl border border-concrete-200">
              <div>
                <p className="text-concrete-500">Type / Building</p>
                <p className="font-bold text-navy-900">
                  {selectedBoq.projectDetails?.constructionType} ·{' '}
                  {selectedBoq.projectDetails?.buildingType}
                </p>
              </div>
              <div>
                <p className="text-concrete-500">Built-up Area / Floors</p>
                <p className="font-bold text-navy-900 font-mono">
                  {Number(selectedBoq.projectDetails?.builtUpAreaSqFt || 0).toLocaleString('en-IN')}{' '}
                  sq.ft / {selectedBoq.projectDetails?.floors} Floor(s)
                </p>
              </div>
              <div>
                <p className="text-concrete-500">Quality / Rooms / Baths</p>
                <p className="font-bold text-navy-900">
                  {selectedBoq.projectDetails?.quality} · {selectedBoq.projectDetails?.rooms}R /{' '}
                  {selectedBoq.projectDetails?.bathrooms}B
                </p>
              </div>
              <div>
                <p className="text-concrete-500">Location / Start Date</p>
                <p className="font-bold text-navy-900">
                  {selectedBoq.projectDetails?.projectLocation} ({formatDateShort(selectedBoq.projectDetails?.estimatedStartDate)})
                </p>
              </div>
            </div>

            {selectedBoq.customerNotes && (
              <div className="text-xs bg-blue-50 border border-blue-200 rounded-xl p-3 text-navy-900">
                <strong>Customer Notes:</strong> {selectedBoq.customerNotes}
              </div>
            )}

            {/* Detailed Material Breakdown */}
            <div className="overflow-x-auto border border-concrete-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-900 text-white uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Material &amp; Category</th>
                    <th className="py-2.5 px-3">Catalog Product</th>
                    <th className="py-2.5 px-3 text-center">Est. Qty</th>
                    <th className="py-2.5 px-3 text-center">Final Req. Qty</th>
                    <th className="py-2.5 px-3 text-right">Recorded Price</th>
                    <th className="py-2.5 px-3 text-center">Stock Status</th>
                    <th className="py-2.5 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-200">
                  {(selectedBoq.items || []).map((it) => (
                    <tr
                      key={it.materialKey}
                      className={it.isQuantityEdited ? 'bg-amber-50/40' : ''}
                    >
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-navy-900">{it.materialLabel}</p>
                        <p className="text-concrete-500">{it.categoryName}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-navy-900">{it.productName || 'Unavailable'}</p>
                        <p className="text-[11px] font-mono text-concrete-500">
                          {it.productId || '—'} · {it.unit}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-concrete-500">
                        {it.recommendedQuantity} {it.unit}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-navy-900">
                        {it.requiredQuantity} {it.unit}
                        {it.isQuantityEdited && (
                          <span className="block text-[10px] font-bold text-amber-700">
                            Customer Edited
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrencyINR(it.unitPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge
                          tone={
                            it.availabilityStatus === 'Available'
                              ? 'success'
                              : it.availabilityStatus === 'Out of Stock'
                                ? 'error'
                                : 'warning'
                          }
                        >
                          {it.availabilityStatus}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-navy-900">
                        {formatCurrencyINR(it.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Row */}
            <div className="flex flex-col md:flex-row justify-between gap-4 bg-concrete-50 p-4 rounded-xl border border-concrete-200">
              <div className="text-xs text-concrete-600 space-y-1 max-w-xl">
                <p className="font-bold text-navy-900">Totals Snapshot Breakdown</p>
                <p>
                  Subtotal: <strong>{formatCurrencyINR(selectedBoq.subtotal)}</strong> · Delivery:{' '}
                  <strong>{formatCurrencyINR(selectedBoq.deliveryCharges)}</strong> · GST (
                  {selectedBoq.taxPercent}%): <strong>{formatCurrencyINR(selectedBoq.taxAmount)}</strong>
                </p>
              </div>
              <div className="text-left md:text-right">
                <p className="text-xs font-bold uppercase text-concrete-500">BOQ Grand Total</p>
                <p className="text-2xl font-extrabold font-mono text-navy-900">
                  {formatCurrencyINR(selectedBoq.grandTotal)}
                </p>
              </div>
            </div>

            {/* Admin Actions: Status Update & Formal Quotation Conversion */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-concrete-200">
              <form onSubmit={handleUpdateStatus} className="space-y-3">
                <h3 className="text-sm font-extrabold text-navy-900">
                  Review Status &amp; Admin Notes
                </h3>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1">
                    BOQ Status
                  </label>
                  <select
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-semibold text-navy-900"
                  >
                    {BOQ_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1">
                    Admin Engineering / Review Notes
                  </label>
                  <textarea
                    rows={3}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Feedback on edited quantities, recommended cement grade, staged delivery..."
                    className="w-full rounded-xl border border-concrete-300 px-3 py-2 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="primary" size="sm" loading={savingStatus}>
                    Save Review &amp; Notify Customer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={FileDown}
                    onClick={() => exportBoqPdf(selectedBoq, companyInfo)}
                  >
                    Download BOQ PDF
                  </Button>
                </div>
              </form>

              <div className="space-y-3 bg-navy-900/5 border border-navy-900/15 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-navy-900 flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-gold-600" />
                    <span>Formal Quotation Conversion</span>
                  </h3>
                  {selectedBoq.convertedQuotation && (
                    <Badge tone="success">
                      Linked: {selectedBoq.convertedQuotationId}
                    </Badge>
                  )}
                </div>

                {selectedBoq.convertedQuotation ? (
                  <div className="text-xs text-concrete-600 space-y-2">
                    <p className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <CheckCircle2 className="w-4 h-4" />
                      Converted to formal quotation{' '}
                      <strong className="font-mono">{selectedBoq.convertedQuotationId}</strong>.
                    </p>
                    <p>
                      Manage line-item overrides, extra transport fees, and customer responses inside{' '}
                      <strong>Quotation Management</strong>.
                    </p>
                  </div>
                ) : !convertOpen ? (
                  <div className="space-y-3 text-xs text-concrete-600">
                    <p>
                      Convert this customer BOQ into an official quotation ({`THC-QUO-XXXX`}) ready
                      to send to the customer portal.
                    </p>
                    <Button
                      variant="gold"
                      size="sm"
                      leftIcon={Send}
                      onClick={() => setConvertOpen(true)}
                    >
                      Convert BOQ to Quotation
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleConvertQuotation} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Validity (Days)"
                        type="number"
                        min="1"
                        max="90"
                        value={convertForm.validDays}
                        onChange={(e) =>
                          setConvertForm((p) => ({ ...p, validDays: e.target.value }))
                        }
                      />
                      <Input
                        label="GST (%)"
                        type="number"
                        min="0"
                        max="28"
                        value={convertForm.taxPercent}
                        onChange={(e) =>
                          setConvertForm((p) => ({ ...p, taxPercent: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={convertForm.useLatestPrices}
                          onChange={(e) =>
                            setConvertForm((p) => ({ ...p, useLatestPrices: e.target.checked }))
                          }
                        />
                        <span className="font-semibold text-navy-900">
                          Apply latest live MongoDB product prices in quotation
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={convertForm.sendImmediately}
                          onChange={(e) =>
                            setConvertForm((p) => ({ ...p, sendImmediately: e.target.checked }))
                          }
                        />
                        <span className="font-semibold text-navy-900">
                          Send immediately to customer &amp; mark &quot;Quotation Sent&quot;
                        </span>
                      </label>
                    </div>
                    <Input
                      label="Quotation Notes"
                      value={convertForm.notes}
                      onChange={(e) =>
                        setConvertForm((p) => ({ ...p, notes: e.target.value }))
                      }
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setConvertOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm" variant="gold" loading={converting}>
                        Confirm Conversion
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
