import { useCallback, useEffect, useState } from 'react';
import { Check, GitCompare, Search, ShoppingCart, X } from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AlertBanner } from '../../components/common/AlertBanner';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock } from '../../components/common/Loader';
import { formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

const STOCK_TONE = {
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'error',
};

export function CustomerPriceComparisonPage() {
  const { addToCart } = useCart();
  const toast = useToast();

  const [products, setProducts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerAPI.getLiveCatalog({ limit: 100 });
      const list = res.data?.products || [];
      setProducts(list);
      setSelectedIds(list.slice(0, 3).map((p) => p._id));
    } catch (err) {
      toast.error(err.message, 'Comparison Load Error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const toggleProduct = (id) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 5) {
        toast.info('You can compare up to 5 materials side by side.', 'Comparison Limit');
        return prev;
      }
      return [...prev, id];
    });
  };

  const selectedProducts = products.filter((p) => selectedIds.includes(p._id));
  const filteredCatalog = products.filter(
    (p) =>
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.productId.toLowerCase().includes(search.toLowerCase()) ||
      (p.category?.name || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Price Comparison
        </h1>
      </div>

      <AlertBanner
        type="info"
        title="Srii Thulasi Trader's Listed Pricing"
        message="Prices reflect current rates and discounts listed directly by Srii Thulasi Trader's."
      />

      {/* Product Selector Chips */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-900">
            <GitCompare className="w-4 h-4 text-gold-600" />
            <span>Select Materials to Compare ({selectedProducts.length}/5 selected)</span>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter material list..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <SkeletonBlock className="h-24" />
        ) : (
          <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto p-1">
            {filteredCatalog.map((p) => {
              const active = selectedIds.includes(p._id);
              return (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => toggleProduct(p._id)}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                    active
                      ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                      : 'bg-white text-concrete-700 border-concrete-200 hover:border-navy-400'
                  }`}
                >
                  {active && <Check className="w-3.5 h-3.5 text-gold-400" />}
                  <span>{p.name}</span>
                  <span className="font-mono text-[10px] opacity-75">
                    {formatCurrencyINR(p.effectivePrice)}/{p.unit}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Side-by-Side Comparison Matrix */}
      {selectedProducts.length === 0 ? (
        <Card className="py-12 text-center text-sm text-concrete-500">
          Select at least one material above to view the side-by-side comparison table.
        </Card>
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-navy-900 text-white">
                  <th className="py-4 px-5 text-xs uppercase tracking-wider w-44">Specification</th>
                  {selectedProducts.map((p) => (
                    <th key={p._id} className="py-4 px-5 min-w-[220px]">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] text-gold-300">{p.productId}</span>
                          <p className="text-sm font-bold text-white leading-snug">{p.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleProduct(p._id)}
                          aria-label="Remove from comparison"
                          className="p-1 rounded hover:bg-navy-800 text-concrete-300"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200 text-xs sm:text-sm">
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Preview</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5">
                      <div className="w-24 h-16 rounded-xl overflow-hidden border border-[#DED9CE] bg-[#F8F6F1]">
                        <SafeImage src={p.image} alt={p.name} fallbackLabel={p.name} />
                      </div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Category</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5">
                      <Badge tone="neutral">{p.category?.name || 'Material'}</Badge>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Unit</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5 font-medium">{p.unit}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Current Price</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5 font-mono text-base font-extrabold text-navy-900">
                      {formatCurrencyINR(p.effectivePrice)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Previous Price</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5 font-mono text-concrete-500">
                      {p.previousPrice != null ? formatCurrencyINR(p.previousPrice) : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Discount</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5">
                      {p.effectiveDiscount > 0 ? (
                        <Badge tone="gold">{p.effectiveDiscount}% OFF</Badge>
                      ) : (
                        <span className="text-concrete-400">No active discount</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Availability</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5">
                      <Badge tone={STOCK_TONE[p.stockStatus] || 'neutral'} dot>
                        {p.stockStatus} ({p.availableQuantity})
                      </Badge>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-5 font-bold text-navy-900 bg-concrete-50">Price Last Updated</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-3 px-5 text-xs font-mono text-concrete-600">
                      {formatDateShort(p.updatedAt)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-4 px-5 font-bold text-navy-900 bg-concrete-50">Action</td>
                  {selectedProducts.map((p) => (
                    <td key={p._id} className="py-4 px-5">
                      <Button
                        size="sm"
                        variant="gold"
                        leftIcon={ShoppingCart}
                        disabled={p.availableQuantity <= 0}
                        onClick={() => addToCart(p._id, 1)}
                      >
                        {p.availableQuantity <= 0 ? 'Out of Stock' : 'Add to Cart'}
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
