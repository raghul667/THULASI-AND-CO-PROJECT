import { useCallback, useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet, Plus, Search, Send, Trash2, X } from 'lucide-react';
import { adminAPI, adminCustomerAPI } from '../../services/api';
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

export function AdminQuotationsPage() {
  const toast = useToast();
  const [quotations, setQuotations] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    customerId: '',
    projectTitle: '',
    deliveryAddress: '',
    taxPercent: 18,
    validUntil: '',
    termsAndConditions:
      '1. Prices valid until specified validity date.\n2. Standard 18% GST applies.',
    status: 'Prepared',
    items: [],
    additionalCharges: [],
  });
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, cRes, pRes] = await Promise.all([
        adminAPI.listQuotations({ search: search.trim() || undefined, status: statusFilter }),
        adminCustomerAPI.listCustomers({ limit: 100 }),
        adminAPI.listProducts({ limit: 100 }),
      ]);
      setQuotations(qRes.data?.quotations || []);
      setCustomers(cRes.data?.customers || []);
      setProducts(pRes.data?.products || []);
    } catch (err) {
      toast.error(err.message, 'Quotations Load Error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(loadAll, 200);
    return () => clearTimeout(timer);
  }, [loadAll]);

  const openCreate = () => {
    const firstProd = products[0];
    setEditing(null);
    setForm({
      customerId: customers[0]?._id || '',
      projectTitle: '',
      deliveryAddress: customers[0]?.address || '',
      taxPercent: 18,
      validUntil: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      termsAndConditions:
        '1. Prices valid until specified validity date.\n2. Standard 18% GST applies.',
      status: 'Prepared',
      items: firstProd
        ? [
            {
              product: firstProd._id,
              productId: firstProd.productId,
              productName: firstProd.name,
              unit: firstProd.unit,
              quotedQuantity: 10,
              unitPrice: firstProd.sellingPrice,
            },
          ]
        : [],
      additionalCharges: [{ label: 'Transport & Unloading', amount: 2500 }],
    });
    setModalOpen(true);
  };

  const openEdit = (q) => {
    setEditing(q);
    setForm({
      customerId: q.customer?._id || q.customer,
      projectTitle: q.projectTitle,
      deliveryAddress: q.deliveryAddress || '',
      taxPercent: q.taxPercent ?? 18,
      validUntil: q.validUntil ? new Date(q.validUntil).toISOString().slice(0, 10) : '',
      termsAndConditions: q.termsAndConditions || '',
      status: q.status,
      items: (q.items || []).map((i) => ({ ...i })),
      additionalCharges: (q.additionalCharges || []).map((c) => ({ ...c })),
    });
    setModalOpen(true);
  };

  const addItemRow = () => {
    const p = products[0];
    if (!p) return;
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          product: p._id,
          productId: p.productId,
          productName: p.name,
          unit: p.unit,
          quotedQuantity: 10,
          unitPrice: p.sellingPrice,
        },
      ],
    }));
  };

  const handleProductPick = (idx, prodId) => {
    const prod = products.find((p) => p._id === prodId);
    if (!prod) return;
    setForm((prev) => {
      const next = [...prev.items];
      next[idx] = {
        ...next[idx],
        product: prod._id,
        productId: prod.productId,
        productName: prod.name,
        unit: prod.unit,
        unitPrice: prod.sellingPrice,
      };
      return { ...prev, items: next };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const res = await adminAPI.updateQuotation(editing._id, form);
        toast.success(res.message, 'Quotation Updated');
      } else {
        const res = await adminAPI.createQuotation(form);
        toast.success(res.message, 'Quotation Created');
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      toast.error(err.message, 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSendToCustomer = async (q) => {
    try {
      const res = await adminAPI.sendQuotation(q._id);
      toast.success(res.message, 'Quotation Sent');
      await loadAll();
    } catch (err) {
      toast.error(err.message, 'Send Failed');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Quotations
        </h1>

        <Button variant="gold" leftIcon={Plus} onClick={openCreate}>
          Prepare Quotation
        </Button>
      </div>

      <Card padding="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative max-w-md w-full">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Quotation ID, customer, or project..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Pending', 'Prepared', 'Sent', 'Accepted', 'Rejected', 'Expired'].map((st) => (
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
        {loading && quotations.length === 0 ? (
          <div className="p-6"><SkeletonBlock className="h-48" /></div>
        ) : quotations.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <FileSpreadsheet className="w-10 h-10 text-concrete-400 mx-auto" />
            <p className="font-bold text-navy-900">No quotations found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Quotation ID</th>
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Project Title</th>
                  <th className="py-3.5 px-4">Total Amount</th>
                  <th className="py-3.5 px-4">Valid Until</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {quotations.map((q) => (
                  <tr key={q._id} className="hover:bg-concrete-50">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900">{q.quotationId}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{q.customerName}</p>
                      <p className="font-mono text-xs text-concrete-500">{q.customerId}</p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-navy-900">{q.projectTitle}</td>
                    <td className="py-3.5 px-4 font-mono font-bold text-navy-900">{formatCurrencyINR(q.totalAmount)}</td>
                    <td className="py-3.5 px-4 text-xs text-concrete-600">{formatDateShort(q.validUntil)}</td>
                    <td className="py-3.5 px-4">
                      <Badge tone={QUOTE_TONE[q.status] || 'neutral'} dot>{q.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openEdit(q)}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          leftIcon={FileDown}
                          onClick={() => {
                            exportQuotationPdf(q);
                            toast.success(`Downloaded ${q.quotationId}.pdf`, 'PDF Ready');
                          }}
                        >
                          PDF
                        </Button>
                        {q.status !== 'Sent' && (
                          <Button size="sm" variant="gold" leftIcon={Send} onClick={() => handleSendToCustomer(q)}>
                            Send
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Create / Edit Quotation Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-3xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">
                {editing ? `Edit Quotation (${editing.quotationId})` : 'Prepare Material Quotation'}
              </h2>
              <button type="button" onClick={() => !saving && setModalOpen(false)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {!editing && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold uppercase text-navy-800">Customer *</label>
                    <select
                      required
                      value={form.customerId}
                      onChange={(e) => setForm((p) => ({ ...p, customerId: e.target.value }))}
                      className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                    >
                      {customers.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.customerId} — {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <Input
                  label="Project Title"
                  value={form.projectTitle}
                  onChange={(e) => setForm((p) => ({ ...p, projectTitle: e.target.value }))}
                  required
                />

                <Input
                  label="Delivery Address"
                  value={form.deliveryAddress}
                  onChange={(e) => setForm((p) => ({ ...p, deliveryAddress: e.target.value }))}
                />

                <Input
                  label="Valid Until"
                  type="date"
                  value={form.validUntil}
                  onChange={(e) => setForm((p) => ({ ...p, validUntil: e.target.value }))}
                />
              </div>

              {/* Line Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase text-navy-900">Quoted Materials</label>
                  <Button type="button" variant="outline" size="sm" leftIcon={Plus} onClick={addItemRow}>
                    Add Material Row
                  </Button>
                </div>

                {form.items.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-concrete-50 p-2.5 rounded-xl border border-concrete-200">
                    <select
                      value={item.product || ''}
                      onChange={(e) => handleProductPick(idx, e.target.value)}
                      className="col-span-5 rounded-lg border border-concrete-200 bg-white px-2.5 py-2 text-xs"
                    >
                      {products.map((p) => (
                        <option key={p._id} value={p._id}>{p.productId} — {p.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      placeholder="Qty"
                      value={item.quotedQuantity}
                      onChange={(e) => {
                        const qty = Number(e.target.value);
                        setForm((prev) => {
                          const next = [...prev.items];
                          next[idx].quotedQuantity = qty;
                          return { ...prev, items: next };
                        });
                      }}
                      className="col-span-3 rounded-lg border border-concrete-200 bg-white px-2.5 py-2 text-xs font-mono"
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder="Price"
                      value={item.unitPrice}
                      onChange={(e) => {
                        const price = Number(e.target.value);
                        setForm((prev) => {
                          const next = [...prev.items];
                          next[idx].unitPrice = price;
                          return { ...prev, items: next };
                        });
                      }}
                      className="col-span-3 rounded-lg border border-concrete-200 bg-white px-2.5 py-2 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          items: prev.items.filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 text-red-600 flex justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Additional Charges & GST */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Additional Charge Label"
                  value={form.additionalCharges[0]?.label || ''}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      additionalCharges: [
                        { label: e.target.value, amount: p.additionalCharges[0]?.amount || 0 },
                      ],
                    }))
                  }
                />
                <Input
                  label="Additional Charge (INR)"
                  type="number"
                  min="0"
                  value={form.additionalCharges[0]?.amount ?? 0}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      additionalCharges: [
                        {
                          label: p.additionalCharges[0]?.label || 'Transport Charge',
                          amount: Number(e.target.value),
                        },
                      ],
                    }))
                  }
                />
                <Input
                  label="GST (%)"
                  type="number"
                  min="0"
                  max="28"
                  value={form.taxPercent}
                  onChange={(e) => setForm((p) => ({ ...p, taxPercent: Number(e.target.value) }))}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase text-navy-800">
                  Terms &amp; Conditions
                </label>
                <textarea
                  rows={3}
                  value={form.termsAndConditions}
                  onChange={(e) => setForm((p) => ({ ...p, termsAndConditions: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2 text-xs"
                />
              </div>

              <div className="pt-2 border-t border-concrete-200 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving}>Save Quotation</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
