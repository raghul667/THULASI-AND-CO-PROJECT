import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileDown,
  FileSpreadsheet,
  Plus,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { exportQuotationPdf, formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

const QUOTE_TONE = {
  Pending: 'warning',
  Prepared: 'navy',
  Sent: 'gold',
  Accepted: 'success',
  Rejected: 'error',
  Expired: 'neutral',
};

export function CustomerQuotationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedQuote, setSelectedQuote] = useState(null);
  const [actionId, setActionId] = useState('');

  // New quotation request modal
  const [requestOpen, setRequestOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    projectTitle: '',
    deliveryAddress: '',
    notes: '',
    items: [{ product: '', requestedQuantity: 10 }],
  });

  const loadQuotations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerAPI.getQuotations();
      setQuotations(res.data?.quotations || []);
    } catch (err) {
      toast.error(err.message, 'Quotations Error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadQuotations();
  }, [loadQuotations]);

  const openRequestModal = async () => {
    setForm({
      projectTitle: '',
      deliveryAddress: [user?.address, user?.city, user?.state, user?.pincode]
        .filter(Boolean)
        .join(', '),
      notes: '',
      items: [{ product: '', requestedQuantity: 10 }],
    });
    setRequestOpen(true);
    if (products.length === 0) {
      try {
        const res = await customerAPI.getLiveCatalog({ limit: 100 });
        setProducts(res.data?.products || []);
      } catch (err) {
        toast.error(err.message, 'Catalog Load Error');
      }
    }
  };

  const handleDecision = async (q, decision) => {
    setActionId(q._id);
    try {
      const res = await customerAPI.respondToQuotation(q._id, decision);
      toast.success(res.message, 'Quotation Updated');
      await loadQuotations();
      if (selectedQuote?._id === q._id && res.data?.quotation) {
        setSelectedQuote(res.data.quotation);
      }
    } catch (err) {
      toast.error(err.message, 'Action Failed');
    } finally {
      setActionId('');
    }
  };

  const addItemRow = () => {
    setForm((prev) => ({
      ...prev,
      items: [...prev.items, { product: '', requestedQuantity: 5 }],
    }));
  };

  const removeItemRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const updateItemRow = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((row, i) => (i === idx ? { ...row, [field]: value } : row)),
    }));
  };

  const handleCreateQuotation = async (e) => {
    e.preventDefault();
    const validItems = form.items.filter((i) => i.product && Number(i.requestedQuantity) > 0);
    if (!form.projectTitle.trim() || validItems.length === 0) {
      toast.error('Please enter a project title and select at least one material.', 'Incomplete Request');
      return;
    }

    setSubmitting(true);
    try {
      const res = await customerAPI.requestQuotation({
        projectTitle: form.projectTitle.trim(),
        deliveryAddress: form.deliveryAddress.trim(),
        notes: form.notes.trim(),
        items: validItems.map((i) => ({
          product: i.product,
          requestedQuantity: Number(i.requestedQuantity),
        })),
      });
      toast.success(res.message, 'Quotation Requested');
      setRequestOpen(false);
      await loadQuotations();
    } catch (err) {
      toast.error(err.message, 'Request Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const getMaterialsSummary = (items = []) => {
    if (!items.length) return 'No materials listed';
    if (items.length === 1) return items[0].productName;
    return `${items[0].productName} + ${items.length - 1} more`;
  };

  const getTotalQuantity = (items = []) =>
    items.reduce((sum, i) => sum + (Number(i.quotedQuantity || i.requestedQuantity) || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Quotations
        </h1>

        <Button variant="gold" leftIcon={Plus} onClick={openRequestModal}>
          Request Quotation
        </Button>
      </div>

      {loading ? (
        <SkeletonBlock className="h-56" />
      ) : quotations.length === 0 ? (
        <Card className="py-12 text-center space-y-3">
          <FileSpreadsheet className="w-10 h-10 text-concrete-400 mx-auto" />
          <p className="font-bold text-navy-900">No quotations found for your account</p>
          <p className="text-sm text-concrete-500">
            Need a custom project quote for bulk construction materials? Request one anytime.
          </p>
          <div>
            <Button variant="gold" size="sm" leftIcon={Plus} onClick={openRequestModal}>
              Request BOQ Quotation
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-navy-900 text-white text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-bold">Quotation ID</th>
                  <th className="py-3.5 px-4 font-bold">Request Date</th>
                  <th className="py-3.5 px-4 font-bold">Materials &amp; Project</th>
                  <th className="py-3.5 px-4 font-bold text-center">Total Qty</th>
                  <th className="py-3.5 px-4 font-bold text-right">Total Amount</th>
                  <th className="py-3.5 px-4 font-bold">Validity</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200 text-sm">
                {quotations.map((q) => (
                  <tr key={q._id} className="hover:bg-concrete-50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-navy-900 whitespace-nowrap">
                      {q.quotationId}
                    </td>
                    <td className="py-3.5 px-4 text-concrete-600 whitespace-nowrap">
                      {formatDateShort(q.createdAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{q.projectTitle}</p>
                      <p className="text-xs text-concrete-500">{getMaterialsSummary(q.items)}</p>
                    </td>
                    <td className="py-3.5 px-4 text-center font-mono font-semibold text-navy-900">
                      {getTotalQuantity(q.items)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-extrabold text-navy-900 whitespace-nowrap">
                      {formatCurrencyINR(q.totalAmount)}
                    </td>
                    <td className="py-3.5 px-4 text-concrete-600 whitespace-nowrap">
                      {q.validUntil ? formatDateShort(q.validUntil) : 'TBD'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={QUOTE_TONE[q.status] || 'neutral'} dot>{q.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={Eye}
                          onClick={() => setSelectedQuote(q)}
                        >
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={FileDown}
                          onClick={() => exportQuotationPdf(q)}
                        >
                          PDF
                        </Button>
                        {q.status === 'Sent' && (
                          <>
                            <Button
                              size="sm"
                              variant="gold"
                              leftIcon={CheckCircle2}
                              loading={actionId === q._id}
                              onClick={() => handleDecision(q, 'Accepted')}
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              leftIcon={XCircle}
                              loading={actionId === q._id}
                              onClick={() => handleDecision(q, 'Rejected')}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Quotation Detail Modal */}
      {selectedQuote && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-modal border border-concrete-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-concrete-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-extrabold text-gold-700">
                    {selectedQuote.quotationId}
                  </span>
                  <Badge tone={QUOTE_TONE[selectedQuote.status] || 'neutral'} dot>
                    {selectedQuote.status}
                  </Badge>
                </div>
                <h2 className="text-xl font-extrabold text-navy-900 mt-1">
                  {selectedQuote.projectTitle}
                </h2>
                <p className="text-xs text-concrete-500 mt-0.5">
                  Requested on {formatDateShort(selectedQuote.createdAt)} · Valid until{' '}
                  {selectedQuote.validUntil ? formatDateShort(selectedQuote.validUntil) : 'Pending Admin Confirmation'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedQuote(null)}
                className="p-2 rounded-lg text-concrete-500 hover:bg-concrete-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {selectedQuote.deliveryAddress && (
              <div className="text-xs bg-concrete-50 p-3 rounded-xl border border-concrete-200">
                <span className="font-bold text-navy-900">Site / Delivery Address: </span>
                <span className="text-concrete-600">{selectedQuote.deliveryAddress}</span>
              </div>
            )}

            <div className="overflow-x-auto border border-concrete-200 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-concrete-100 text-xs uppercase text-navy-900">
                  <tr>
                    <th className="py-2.5 px-3">Material</th>
                    <th className="py-2.5 px-3 text-center">Req. Qty</th>
                    <th className="py-2.5 px-3 text-center">Quoted Qty</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-concrete-200">
                  {(selectedQuote.items || []).map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-navy-900">{item.productName}</p>
                        <p className="text-xs text-concrete-500">
                          {item.productId || 'Custom'} · {item.unit}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono">{item.requestedQuantity}</td>
                      <td className="py-2.5 px-3 text-center font-mono font-semibold">
                        {item.quotedQuantity ?? item.requestedQuantity}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatCurrencyINR(item.unitPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-navy-900">
                        {formatCurrencyINR(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2 text-xs text-concrete-600 bg-concrete-50 p-4 rounded-xl border border-concrete-200">
                <p className="font-bold text-navy-900 uppercase tracking-wider">Terms &amp; Notes</p>
                <p>{selectedQuote.termsAndConditions || "Standard Srii Thulasi Trader's delivery and payment terms apply."}</p>
                {selectedQuote.notes && (
                  <p className="pt-1 border-t border-concrete-200">
                    <strong className="text-navy-900">Note:</strong> {selectedQuote.notes}
                  </p>
                )}
              </div>

              <div className="bg-navy-900 text-white p-4 rounded-xl space-y-1.5 text-sm">
                <div className="flex justify-between text-concrete-300">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatCurrencyINR(selectedQuote.subtotal)}</span>
                </div>
                <div className="flex justify-between text-concrete-300">
                  <span>Additional Charges</span>
                  <span className="font-mono">{formatCurrencyINR(selectedQuote.additionalCharges || 0)}</span>
                </div>
                <div className="flex justify-between text-concrete-300">
                  <span>GST ({selectedQuote.taxPercent ?? 18}%)</span>
                  <span className="font-mono">{formatCurrencyINR(selectedQuote.taxAmount || 0)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-navy-700 font-extrabold text-base text-gold-300">
                  <span>Grand Total</span>
                  <span className="font-mono">{formatCurrencyINR(selectedQuote.totalAmount)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <Button variant="outline" leftIcon={FileDown} onClick={() => exportQuotationPdf(selectedQuote)}>
                Download PDF
              </Button>
              {selectedQuote.status === 'Sent' && (
                <>
                  <Button
                    variant="gold"
                    leftIcon={CheckCircle2}
                    loading={actionId === selectedQuote._id}
                    onClick={() => handleDecision(selectedQuote, 'Accepted')}
                  >
                    Accept Quotation
                  </Button>
                  <Button
                    variant="outline"
                    leftIcon={XCircle}
                    loading={actionId === selectedQuote._id}
                    onClick={() => handleDecision(selectedQuote, 'Rejected')}
                  >
                    Reject Quotation
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Request New Quotation Modal */}
      {requestOpen && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateQuotation}
            className="bg-white rounded-2xl shadow-modal border border-concrete-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-concrete-200 pb-3">
              <div>
                <h2 className="text-lg font-extrabold text-navy-900">Request New Material Quotation</h2>
                <p className="text-xs text-concrete-500">
                  Select materials from our live catalog for bulk BOQ pricing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRequestOpen(false)}
                className="p-2 rounded-lg text-concrete-500 hover:bg-concrete-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <Input
              label="Project Title *"
              value={form.projectTitle}
              onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
              placeholder="e.g., G+1 Residential Villa Foundation & Slab"
              required
            />

            <Input
              label="Site / Delivery Address"
              value={form.deliveryAddress}
              onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
              placeholder="Site street, city, pincode"
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-navy-900">
                  Materials List *
                </label>
                <Button type="button" size="sm" variant="outline" leftIcon={Plus} onClick={addItemRow}>
                  Add Material
                </Button>
              </div>

              {form.items.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <select
                    value={row.product}
                    onChange={(e) => updateItemRow(idx, 'product', e.target.value)}
                    required
                    className="col-span-8 h-10 px-3 rounded-xl border border-concrete-300 bg-white text-sm text-navy-900 focus:outline-none focus:border-gold-500"
                  >
                    <option value="">Select material...</option>
                    {products.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({formatCurrencyINR(p.effectivePrice ?? p.sellingPrice)} / {p.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    value={row.requestedQuantity}
                    onChange={(e) => updateItemRow(idx, 'requestedQuantity', e.target.value)}
                    required
                    className="col-span-3 h-10 px-3 rounded-xl border border-concrete-300 bg-white text-sm font-mono text-navy-900 focus:outline-none focus:border-gold-500"
                    placeholder="Qty"
                  />
                  <button
                    type="button"
                    disabled={form.items.length === 1}
                    onClick={() => removeItemRow(idx)}
                    className="col-span-1 h-10 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-xl disabled:opacity-30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-navy-900 mb-1.5">
                Additional Requirements / Notes
              </label>
              <textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Preferred delivery schedule, unloading requirements, brand preferences..."
                className="w-full rounded-xl border border-concrete-300 px-3.5 py-2.5 text-sm text-navy-900 focus:outline-none focus:border-gold-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setRequestOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" loading={submitting}>
                Submit Quotation Request
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
