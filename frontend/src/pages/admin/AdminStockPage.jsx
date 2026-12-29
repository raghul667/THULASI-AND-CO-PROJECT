import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  History,
  Package,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { SkeletonBlock } from '../../components/common/Loader';
import { SafeImage } from '../../components/common/SafeImage';
import { formatDateShort } from '../../utils/exportUtils';

const STOCK_TONE = {
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'error',
};

export function AdminStockPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [counts, setCounts] = useState({ total: 0, inStock: 0, lowStock: 0, outOfStock: 0 });
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('All');
  const [activeTab, setActiveTab] = useState('stock');
  const [loading, setLoading] = useState(true);

  // Stock Adjustment Modal
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({
    type: 'Add',
    quantity: '',
    minStockLevel: '',
    reason: '',
  });
  const [saving, setSaving] = useState(false);

  const loadStock = useCallback(async () => {
    setLoading(true);
    try {
      const [stockRes, histRes] = await Promise.all([
        adminAPI.listStock({ search: search.trim() || undefined, stockStatus: stockFilter }),
        adminAPI.getStockHistory(),
      ]);
      setProducts(stockRes.data?.products || []);
      setCounts(stockRes.data?.counts || { total: 0, inStock: 0, lowStock: 0, outOfStock: 0 });
      setMovements(histRes.data?.movements || []);
    } catch (err) {
      toast.error(err.message, 'Inventory Load Error');
    } finally {
      setLoading(false);
    }
  }, [search, stockFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(loadStock, 200);
    return () => clearTimeout(timer);
  }, [loadStock]);

  const openAdjust = (prod, defaultType = 'Add') => {
    setAdjustTarget(prod);
    setAdjustForm({
      type: defaultType,
      quantity: defaultType === 'Set' ? String(prod.availableQuantity) : '',
      minStockLevel: String(prod.minStockLevel ?? 10),
      reason: '',
    });
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setSaving(true);
    try {
      const res = await adminAPI.adjustStock(adjustTarget._id, {
        type: adjustForm.type,
        quantity: Number(adjustForm.quantity),
        minStockLevel: adjustForm.minStockLevel !== '' ? Number(adjustForm.minStockLevel) : undefined,
        reason: adjustForm.reason,
      });
      toast.success(res.message, 'Stock Adjusted');
      setAdjustTarget(null);
      await loadStock();
    } catch (err) {
      toast.error(err.message, 'Adjustment Error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Stock Management
        </h1>
      </div>

      {/* Threshold Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Total SKUs</p>
          <p className="text-2xl font-extrabold text-navy-900 mt-1 font-mono">{counts.total}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">In Stock</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 font-mono">{counts.inStock}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Low Stock</p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1 font-mono">{counts.lowStock}</p>
        </Card>
        <Card padding="p-4">
          <p className="text-xs font-bold uppercase text-concrete-500">Out of Stock</p>
          <p className="text-2xl font-extrabold text-red-700 mt-1 font-mono">{counts.outOfStock}</p>
        </Card>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="inline-flex p-1 rounded-xl bg-white border border-concrete-200 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'stock' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Current Inventory</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              activeTab === 'history' ? 'bg-navy-900 text-white' : 'text-concrete-600'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Stock Movement History ({movements.length})</span>
          </button>
        </div>

        {activeTab === 'stock' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-concrete-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU or name..."
                className="rounded-xl border border-concrete-200 bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>
            {['All', 'In Stock', 'Low Stock', 'Out of Stock'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStockFilter(st)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                  stockFilter === st
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-white text-concrete-600 border-concrete-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && products.length === 0 ? (
        <SkeletonBlock className="h-64" />
      ) : activeTab === 'stock' ? (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Product ID</th>
                  <th className="py-3.5 px-4">Available Qty</th>
                  <th className="py-3.5 px-4">Min Stock Level</th>
                  <th className="py-3.5 px-4">Stock Status</th>
                  <th className="py-3.5 px-4">Last Updated</th>
                  <th className="py-3.5 px-4 text-right">Stock Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {products.map((p) => (
                  <tr key={p._id} className="hover:bg-concrete-50">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg border border-[#DED9CE] bg-[#F8F6F1] overflow-hidden flex-shrink-0 flex items-center justify-center">
                          {p.image ? (
                            <SafeImage
                              src={p.image}
                              alt={p.name}
                              className="w-full h-full object-cover"
                              fallbackLabel={p.name}
                            />
                          ) : (
                            <Package className="w-4 h-4 text-[#737373]" />
                          )}
                        </div>
                        <span className="font-bold text-navy-900">{p.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-bold">{p.productId}</td>
                    <td className="py-3.5 px-4 font-mono font-extrabold text-navy-900">
                      {p.availableQuantity} {p.unit}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-concrete-600">
                      {p.minStockLevel} {p.unit}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={STOCK_TONE[p.stockStatus] || 'neutral'} dot>
                        {p.stockStatus}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-concrete-500">
                      {formatDateShort(p.updatedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button size="sm" variant="outline" leftIcon={ArrowUpCircle} onClick={() => openAdjust(p, 'Add')}>
                          Add
                        </Button>
                        <Button size="sm" variant="outline" leftIcon={ArrowDownCircle} onClick={() => openAdjust(p, 'Reduce')}>
                          Reduce
                        </Button>
                        <Button size="sm" variant="primary" leftIcon={SlidersHorizontal} onClick={() => openAdjust(p, 'Set')}>
                          Update
                        </Button>
                      </div>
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
                  <th className="py-3.5 px-4">Movement Type</th>
                  <th className="py-3.5 px-4">Change</th>
                  <th className="py-3.5 px-4">Prev → New</th>
                  <th className="py-3.5 px-4">Reason</th>
                  <th className="py-3.5 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {movements.map((m) => (
                  <tr key={m._id} className="hover:bg-concrete-50">
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-bold text-gold-700">{m.productId}</span>
                      <p className="font-semibold text-navy-900">{m.productName}</p>
                    </td>
                    <td className="py-3 px-4">
                      <Badge tone={m.quantityChange >= 0 ? 'success' : 'warning'}>{m.type}</Badge>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold">
                      {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {m.previousQuantity} → {m.newQuantity}
                    </td>
                    <td className="py-3 px-4 text-xs text-concrete-600">{m.reason}</td>
                    <td className="py-3 px-4 text-xs text-concrete-500">{formatDateShort(m.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Stock Adjustment Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setAdjustTarget(null)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-elevated overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-gold-300">{adjustTarget.productId}</p>
                <h2 className="text-base font-extrabold">{adjustTarget.name}</h2>
              </div>
              <button type="button" onClick={() => !saving && setAdjustTarget(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdjust} className="p-6 space-y-4">
              <div className="p-3 rounded-xl bg-concrete-50 border border-concrete-200 text-xs flex justify-between">
                <span>Current Stock:</span>
                <span className="font-mono font-bold text-navy-900">
                  {adjustTarget.availableQuantity} {adjustTarget.unit}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['Add', 'Reduce', 'Set'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAdjustForm((p) => ({ ...p, type: t }))}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      adjustForm.type === t
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-white text-concrete-600 border-concrete-200'
                    }`}
                  >
                    {t} Stock
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Input
                  label={adjustForm.type === 'Set' ? 'New Total Qty' : 'Quantity'}
                  type="number"
                  min={adjustForm.type === 'Set' ? '0' : '1'}
                  value={adjustForm.quantity}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, quantity: e.target.value }))}
                  required
                />
                <Input
                  label="Min Stock Level"
                  type="number"
                  min="0"
                  value={adjustForm.minStockLevel}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, minStockLevel: e.target.value }))}
                />
              </div>

              <Input
                label="Adjustment Reason"
                placeholder="e.g., Fresh mill consignment received / Damaged bags"
                value={adjustForm.reason}
                onChange={(e) => setAdjustForm((p) => ({ ...p, reason: e.target.value }))}
                required
              />

              <div className="pt-2 flex justify-end gap-2">
                <Button variant="outline" disabled={saving} onClick={() => setAdjustTarget(null)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving}>Confirm Adjustment</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
