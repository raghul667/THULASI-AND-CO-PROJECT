import { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Eye,
  ImagePlus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { adminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { AlertBanner } from '../../components/common/AlertBanner';
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock, Spinner } from '../../components/common/Loader';
import { formatCurrencyINR, formatDateShort } from '../../utils/exportUtils';

const STOCK_TONE = {
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'error',
};

const EMPTY_FORM = {
  name: '',
  brand: '',
  category: '',
  description: '',
  unit: 'Bag',
  purchasePrice: '',
  sellingPrice: '',
  discount: '0',
  availableQuantity: '0',
  minStockLevel: '10',
  supplier: '',
  status: 'Active',
};

export function AdminProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  // Detail Modal
  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [catRes, supRes] = await Promise.all([
        adminAPI.listCategories(),
        adminAPI.listSuppliers(),
      ]);
      setCategories(catRes.data?.categories || []);
      setSuppliers(supRes.data?.suppliers || []);
    } catch {
      // handled on main fetch if needed
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await adminAPI.listProducts({
        search: search.trim() || undefined,
        category: categoryFilter,
        stockStatus: stockFilter,
        sortBy,
        page,
        limit: 12,
      });
      setProducts(res.data?.products || []);
      setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Products Load Failed');
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, stockFilter, sortBy, page, toast]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 220);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setModalError('');
    setFormData({
      ...EMPTY_FORM,
      category: categories[0]?._id || '',
    });
    setImageFile(null);
    setImagePreview('');
    setModalOpen(true);
  };

  const openEditModal = (prod) => {
    setEditingProduct(prod);
    setModalError('');
    setFormData({
      name: prod.name || '',
      brand: prod.brand || '',
      category: prod.category?._id || prod.category || '',
      description: prod.description || '',
      unit: prod.unit || 'Bag',
      purchasePrice: String(prod.purchasePrice ?? ''),
      sellingPrice: String(prod.sellingPrice ?? ''),
      discount: String(prod.discount ?? 0),
      availableQuantity: String(prod.availableQuantity ?? 0),
      minStockLevel: String(prod.minStockLevel ?? 10),
      supplier: prod.supplier?._id || prod.supplier || '',
      status: prod.status || 'Active',
    });
    setImageFile(null);
    setImagePreview(prod.image || '');
    setModalOpen(true);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setModalError('');
    try {
      const payload = new FormData();
      Object.entries(formData).forEach(([key, val]) => {
        if (val !== undefined && val !== null) payload.append(key, val);
      });
      if (imageFile) {
        payload.append('image', imageFile);
      }

      if (editingProduct) {
        const res = await adminAPI.updateProduct(editingProduct._id, payload);
        toast.success(res.message, 'Product Updated');
      } else {
        const res = await adminAPI.createProduct(payload);
        toast.success(res.message, 'Product Added');
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setModalError(err.message);
      toast.error(err.message, err.status === 409 ? 'Duplicate Product Prevented' : 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (prod) => {
    setDetailLoading(true);
    setDetailData({ product: prod, priceHistory: [], stockHistory: [] });
    try {
      const res = await adminAPI.getProductById(prod._id);
      setDetailData(res.data);
    } catch (err) {
      toast.error(err.message, 'Detail Error');
    } finally {
      setDetailLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await adminAPI.deleteProduct(deleteTarget._id);
      toast.success(res.message, 'Product Deleted');
      setDeleteTarget(null);
      await loadProducts();
    } catch (err) {
      toast.error(err.message, 'Delete Failed');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Products
        </h1>

        <Button variant="gold" leftIcon={Plus} onClick={openCreateModal}>
          Add Product
        </Button>
      </div>

      {/* Filters & Sorting Toolbar */}
      <Card padding="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search by Product ID or Name..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2.5 text-sm focus:bg-white focus:border-navy-700 focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setPage(1);
              setCategoryFilter(e.target.value);
            }}
            className="md:col-span-3 rounded-xl border border-concrete-200 bg-white px-3 py-2.5 text-sm text-navy-900"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>{cat.name}</option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => {
              setPage(1);
              setStockFilter(e.target.value);
            }}
            className="md:col-span-3 rounded-xl border border-concrete-200 bg-white px-3 py-2.5 text-sm text-navy-900"
          >
            <option value="All">All Stock Statuses</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="md:col-span-2 rounded-xl border border-concrete-200 bg-white px-3 py-2.5 text-sm text-navy-900"
          >
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low → High</option>
            <option value="price_desc">Price: High → Low</option>
            <option value="name_asc">Name: A → Z</option>
          </select>
        </div>
      </Card>

      {errorMsg && <AlertBanner type="error" title="Error" message={errorMsg} />}

      {/* Product Table */}
      <Card padding="p-0" className="overflow-hidden">
        {loading && products.length === 0 ? (
          <div className="p-6 space-y-3">
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
            <SkeletonBlock className="h-14" />
          </div>
        ) : products.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Package className="w-10 h-10 text-concrete-400 mx-auto" />
            <p className="text-base font-bold text-navy-900">No products match your filters</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Purchase / Selling</th>
                  <th className="py-3.5 px-4">Stock</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {products.map((p) => (
                  <tr key={p._id} className="hover:bg-concrete-50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-12 rounded-xl border border-[#DED9CE] bg-[#F8F6F1] overflow-hidden flex-shrink-0">
                          <SafeImage src={p.image} alt={p.name} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-[#263238]">
                              {p.productId}
                            </span>
                            {p.brand && (
                              <span className="text-[11px] font-semibold text-[#B58A4A]">
                                • {p.brand}
                              </span>
                            )}
                          </div>
                          <p className="font-bold text-[#263238] truncate max-w-xs">{p.name}</p>
                          <p className="text-xs text-[#737373]">Unit: {p.unit}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <Badge tone="neutral">{p.category?.name || 'Uncategorized'}</Badge>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono">
                      <p className="font-bold text-navy-900">{formatCurrencyINR(p.sellingPrice)}</p>
                      <p className="text-xs text-concrete-500">
                        Cost: {formatCurrencyINR(p.purchasePrice)}
                        {p.discount > 0 && ` • ${p.discount}% off`}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-bold text-navy-900 font-mono">
                        {p.availableQuantity} {p.unit}
                      </p>
                      <Badge tone={STOCK_TONE[p.stockStatus] || 'neutral'} dot className="mt-1">
                        {p.stockStatus}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <Badge tone={p.status === 'Active' ? 'success' : 'neutral'}>
                        {p.status}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetails(p)}
                          title="View Details"
                          className="p-2 rounded-lg border border-concrete-200 hover:bg-navy-900 hover:text-white transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          title="Edit Product"
                          className="p-2 rounded-lg border border-concrete-200 hover:bg-[#B58A4A] hover:text-white transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          title="Delete Product"
                          className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-concrete-200 flex items-center justify-between text-xs">
            <span className="text-concrete-600">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} products)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm"
            onClick={() => !saving && setModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">
                {editingProduct ? `Edit Product (${editingProduct.productId})` : 'Add New Construction Material'}
              </h2>
              <button
                type="button"
                onClick={() => !saving && setModalOpen(false)}
                className="p-1 rounded-lg text-concrete-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
              {modalError && (
                <AlertBanner
                  type="error"
                  title="Product Validation Notice"
                  message={modalError}
                  onClose={() => setModalError('')}
                />
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Product Name"
                  name="name"
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  required
                />

                <Input
                  label="Brand / Manufacturer"
                  name="brand"
                  placeholder="e.g., UltraShield, Apex TMT, THULASI Standard"
                  value={formData.brand}
                  onChange={(e) => setFormData((p) => ({ ...p, brand: e.target.value }))}
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                    Category *
                  </label>
                  <select
                    required
                    value={formData.category}
                    onChange={(e) => setFormData((p) => ({ ...p, category: e.target.value }))}
                    className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Unit"
                  name="unit"
                  placeholder="Bag, Ton, Brass, Piece..."
                  value={formData.unit}
                  onChange={(e) => setFormData((p) => ({ ...p, unit: e.target.value }))}
                  required
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                    Supplier
                  </label>
                  <select
                    value={formData.supplier}
                    onChange={(e) => setFormData((p) => ({ ...p, supplier: e.target.value }))}
                    className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {suppliers.map((s) => (
                      <option key={s._id} value={s._id}>{s.companyName}</option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Purchase Price (INR)"
                  name="purchasePrice"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.purchasePrice}
                  onChange={(e) => setFormData((p) => ({ ...p, purchasePrice: e.target.value }))}
                  required
                />

                <Input
                  label="Selling Price (INR)"
                  name="sellingPrice"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.sellingPrice}
                  onChange={(e) => setFormData((p) => ({ ...p, sellingPrice: e.target.value }))}
                  required
                />

                <Input
                  label="Discount (%)"
                  name="discount"
                  type="number"
                  min="0"
                  max="90"
                  value={formData.discount}
                  onChange={(e) => setFormData((p) => ({ ...p, discount: e.target.value }))}
                />

                <Input
                  label="Available Quantity"
                  name="availableQuantity"
                  type="number"
                  min="0"
                  value={formData.availableQuantity}
                  onChange={(e) => setFormData((p) => ({ ...p, availableQuantity: e.target.value }))}
                  required
                />

                <Input
                  label="Minimum Stock Level"
                  name="minStockLevel"
                  type="number"
                  min="0"
                  value={formData.minStockLevel}
                  onChange={(e) => setFormData((p) => ({ ...p, minStockLevel: e.target.value }))}
                  required
                />

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                    Product Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                    className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                  Product Description
                </label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Material specifications, IS/ASTM standards, dimensions..."
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                  Product Image Upload
                </label>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-navy-400 bg-concrete-50 hover:bg-navy-50 text-xs font-bold text-navy-900 cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-gold-600" />
                    <span>{imageFile ? imageFile.name : 'Choose Image File'}</span>
                    <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                  </label>
                  {imagePreview && (
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-16 h-12 rounded-lg object-cover border border-concrete-200"
                    />
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-concrete-200 flex justify-end gap-3">
                <Button variant="outline" disabled={saving} onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="gold" loading={saving}>
                  {editingProduct ? 'Save Product Updates' : 'Create Product'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Product Details Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setDetailData(null)} />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs text-gold-300">{detailData.product?.productId}</span>
                <h2 className="text-lg font-extrabold">{detailData.product?.name}</h2>
              </div>
              <button type="button" onClick={() => setDetailData(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {detailLoading ? (
                <div className="py-10 flex justify-center"><Spinner size="lg" /></div>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-5">
                    <div className="w-36 h-28 rounded-xl overflow-hidden border border-[#DED9CE] bg-[#F8F6F1] flex-shrink-0">
                      <SafeImage
                        src={detailData.product?.image}
                        alt={detailData.product?.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="space-y-2 text-sm">
                      <p className="text-[#263238]">{detailData.product?.description || 'No description provided.'}</p>
                      <div className="flex flex-wrap gap-2">
                        <Badge tone="gold">{detailData.product?.brand || 'THULASI Standard'}</Badge>
                        <Badge tone="navy">{detailData.product?.category?.name}</Badge>
                        <Badge tone={STOCK_TONE[detailData.product?.stockStatus] || 'neutral'}>
                          {detailData.product?.stockStatus} ({detailData.product?.availableQuantity} {detailData.product?.unit})
                        </Badge>
                      </div>
                      <p className="text-xs text-concrete-500">
                        Supplier: {detailData.product?.supplier?.companyName || 'Not assigned'} • Last updated: {formatDateShort(detailData.product?.updatedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-2">
                      <p className="font-bold text-navy-900 uppercase">Recent Price History</p>
                      {(detailData.priceHistory || []).slice(0, 4).map((h) => (
                        <div key={h._id} className="flex justify-between">
                          <span>{h.changeType}</span>
                          <span className="font-mono font-bold">₹{h.previousPrice} → ₹{h.newPrice}</span>
                        </div>
                      ))}
                    </div>
                    <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 space-y-2">
                      <p className="font-bold text-navy-900 uppercase">Recent Stock Movements</p>
                      {(detailData.stockHistory || []).slice(0, 4).map((m) => (
                        <div key={m._id} className="flex justify-between">
                          <span>{m.type}</span>
                          <span className="font-mono font-bold">{m.previousQuantity} → {m.newQuantity}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Product?"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.productId})?`}
        confirmLabel="Delete Product"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
