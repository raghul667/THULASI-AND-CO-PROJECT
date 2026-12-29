import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Edit3, History, Search, Sparkles, Tag, Trash2, X } from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

export function AdminPricingPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [expiredCount, setExpiredCount] = useState(0);
  const [search, setSearch] = useState('');
  const [offerFilter, setOfferFilter] = useState('All');
  const [activeTab, setActiveTab] = useState('pricing');
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);

  // Edit Price Modal
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    sellingPrice: '',
    discount: '0',
    reason: '',
    offerEnabled: false,
    offerLabel: '',
    offerDiscount: '0',
    offerStart: '',
    offerEnd: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pricingRes, histRes] = await Promise.all([
        adminAPI.listPricing({ search: search.trim() || undefined, offerFilter }),
        adminAPI.getPriceHistory(),
      ]);
      setProducts(pricingRes.data?.products || []);
      setExpiredCount(pricingRes.data?.expiredOffersCount || 0);
      setHistory(histRes.data?.history || []);
    } catch (err) {
      toast.error(err.message, 'Pricing Load Error');
    } finally {
      setLoading(false);
    }
  }, [search, offerFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(loadData, 200);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openEditModal = (prod) => {
    const offer = prod.scheduledOffer || {};
    setEditing(prod);
    setForm({
      sellingPrice: String(prod.sellingPrice),
      discount: String(prod.discount || 0),
      reason: '',
      offerEnabled: Boolean(offer.isActive),
      offerLabel: offer.label || '',
      offerDiscount: String(offer.discountPercent || 0),
      offerStart: offer.startDate ? new Date(offer.startDate).toISOString().slice(0, 10) : '',
      offerEnd: offer.endDate ? new Date(offer.endDate).toISOString().slice(0, 10) : '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await adminAPI.updatePrice(editing._id, {
        sellingPrice: Number(form.sellingPrice),
        discount: Number(form.discount),
        reason: form.reason || 'Admin pricing adjustment',
        scheduledOffer: form.offerEnabled
          ? {
              isActive: true,
              label: form.offerLabel || 'Seasonal Builder Offer',
              discountPercent: Number(form.offerDiscount),
              startDate: form.offerStart || new Date().toISOString(),
              endDate: form.offerEnd || null,
            }
          : { isActive: false },
      });
      toast.success(res.message, 'Pricing Updated');
      setEditing(null);
      await loadData();
    } catch (err) {
      toast.error(err.message, 'Price Update Failed');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveExpired = async () => {
    setCleaning(true);
    try {
      const res = await adminAPI.removeExpiredOffers();
      toast.success(res.message, 'Offers Cleaned');
      await loadData();
    } catch (err) {
      toast.error(err.message, 'Operation Failed');
    } finally {
      setCleaning(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Price &amp; Offer Management
        </h1>

        <Button
          variant="outline"
          size="sm"
          leftIcon={Trash2}
          loading={cleaning}
          onClick={handleRemoveExpired}
        >
          Remove Expired Offers ({expiredCount})
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-xl bg-white border border-concrete-200">
          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'pricing' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Active Pricing Table</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'history' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Price History Log ({history.length})</span>
          </button>
        </div>

        {activeTab === 'pricing' && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-concrete-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product..."
                className="rounded-xl border border-concrete-200 bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={offerFilter}
              onChange={(e) => setOfferFilter(e.target.value)}
              className="rounded-xl border border-concrete-200 bg-white px-3 py-2 text-sm"
            >
              <option value="All">All Products</option>
              <option value="Active Offers">Active Discounts / Offers</option>
              <option value="Expired Offers">Expired Offers</option>
            </select>
          </div>
        )}
      </div>

      {loading && products.length === 0 ? (
        <SkeletonBlock className="h-64" />
      ) : activeTab === 'pricing' ? (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Product ID</th>
                  <th className="py-3.5 px-4">Product Name</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Previous Price</th>
                  <th className="py-3.5 px-4">Current Price</th>
                  <th className="py-3.5 px-4">Discount / Offer</th>
                  <th className="py-3.5 px-4">Unit</th>
                  <th className="py-3.5 px-4">Last Updated</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {products.map((p) => (
                  <tr key={p._id} className="hover:bg-concrete-50">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900">{p.productId}</td>
                    <td className="py-3.5 px-4 font-bold text-navy-900">{p.name}</td>
                    <td className="py-3.5 px-4 text-xs text-concrete-600">{p.category?.name || '—'}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-concrete-500">
                      {p.previousPrice != null ? formatCurrencyINR(p.previousPrice) : '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-navy-900">
                      {formatCurrencyINR(p.sellingPrice)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-xs font-semibold">
                          {p.effectiveDiscount}% off ({formatCurrencyINR(p.effectiveSellingPrice)})
                        </span>
                        {p.isOfferLive && (
                          <Badge tone="gold">{p.scheduledOffer?.label || 'Live Offer'}</Badge>
                        )}
                        {p.isOfferExpired && <Badge tone="error">Offer Expired</Badge>}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">{p.unit}</td>
                    <td className="py-3.5 px-4 text-xs text-concrete-500">{formatDateShort(p.updatedAt)}</td>
                    <td className="py-3.5 px-4 text-right">
                      <Button variant="outline" size="sm" leftIcon={Edit3} onClick={() => openEditModal(p)}>
                        Update
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Change Type</th>
                  <th className="py-3.5 px-4">Previous → New Price</th>
                  <th className="py-3.5 px-4">Discount</th>
                  <th className="py-3.5 px-4">Reason</th>
                  <th className="py-3.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {history.map((h) => (
                  <tr key={h._id} className="hover:bg-concrete-50">
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-bold text-gold-700">{h.productId}</span>
                      <p className="font-semibold text-navy-900">{h.productName}</p>
                    </td>
                    <td className="py-3 px-4"><Badge tone="navy">{h.changeType}</Badge></td>
                    <td className="py-3 px-4 font-mono text-xs font-bold">
                      {formatCurrencyINR(h.previousPrice)} → {formatCurrencyINR(h.newPrice)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">{h.previousDiscount}% → {h.newDiscount}%</td>
                    <td className="py-3 px-4 text-xs text-concrete-600">{h.reason}</td>
                    <td className="py-3 px-4 text-xs text-concrete-500">{formatDateShort(h.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Update Price & Scheduled Offer Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setEditing(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-elevated overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-gold-300">{editing.productId}</p>
                <h2 className="text-base font-extrabold">{editing.name}</h2>
              </div>
              <button type="button" onClick={() => !saving && setEditing(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Current Selling Price (INR)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.sellingPrice}
                  onChange={(e) => setForm((p) => ({ ...p, sellingPrice: e.target.value }))}
                  required
                />
                <Input
                  label="Base Discount (%)"
                  type="number"
                  min="0"
                  max="90"
                  value={form.discount}
                  onChange={(e) => setForm((p) => ({ ...p, discount: e.target.value }))}
                />
              </div>

              <Input
                label="Adjustment Reason"
                placeholder="e.g., Steel mill monthly rate revision"
                value={form.reason}
                onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
              />

              <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-3">
                <label className="flex items-center gap-2 text-xs font-bold text-navy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.offerEnabled}
                    onChange={(e) => setForm((p) => ({ ...p, offerEnabled: e.target.checked }))}
                  />
                  <Sparkles className="w-4 h-4 text-gold-600" />
                  <span>Schedule Promotional Offer</span>
                </label>

                {form.offerEnabled && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <Input
                      label="Offer Label"
                      placeholder="Monsoon Builder Deal"
                      value={form.offerLabel}
                      onChange={(e) => setForm((p) => ({ ...p, offerLabel: e.target.value }))}
                    />
                    <Input
                      label="Offer Discount (%)"
                      type="number"
                      min="1"
                      max="90"
                      value={form.offerDiscount}
                      onChange={(e) => setForm((p) => ({ ...p, offerDiscount: e.target.value }))}
                    />
                    <Input
                      label="Start Date"
                      type="date"
                      value={form.offerStart}
                      onChange={(e) => setForm((p) => ({ ...p, offerStart: e.target.value }))}
                    />
                    <Input
                      label="End Date"
                      type="date"
                      value={form.offerEnd}
                      onChange={(e) => setForm((p) => ({ ...p, offerEnd: e.target.value }))}
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button variant="outline" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving} leftIcon={CalendarClock}>
                  Save &amp; Sync Catalog
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
