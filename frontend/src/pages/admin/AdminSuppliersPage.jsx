import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  Edit3,
  Eye,
  Factory,
  Link2,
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
import { ConfirmModal } from '../../components/common/ConfirmModal';
import { SkeletonBlock, Spinner } from '../../components/common/Loader';
import { formatDateShort } from '../../utils/exportUtils';

const EMPTY_SUPPLIER = {
  name: '',
  companyName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  pincode: '',
  suppliedCategories: [],
  status: 'Active',
  notes: '',
};

export function AdminSuppliersPage() {
  const toast = useToast();
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_SUPPLIER);
  const [saving, setSaving] = useState(false);

  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [assocSupplier, setAssocSupplier] = useState(null);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [savingAssoc, setSavingAssoc] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const [supRes, catRes, prodRes] = await Promise.all([
        adminAPI.listSuppliers({ search: search.trim() || undefined }),
        adminAPI.listCategories(),
        adminAPI.listProducts({ limit: 100 }),
      ]);
      setSuppliers(supRes.data?.suppliers || []);
      setCategories(catRes.data?.categories || []);
      setAllProducts(prodRes.data?.products || []);
    } catch (err) {
      toast.error(err.message, 'Supplier Load Error');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const timer = setTimeout(loadSuppliers, 200);
    return () => clearTimeout(timer);
  }, [loadSuppliers]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_SUPPLIER);
    setModalOpen(true);
  };

  const openEdit = (sup) => {
    setEditing(sup);
    setForm({
      name: sup.name || '',
      companyName: sup.companyName || '',
      email: sup.email || '',
      phone: sup.phone || '',
      address: sup.address || '',
      city: sup.city || '',
      pincode: sup.pincode || '',
      suppliedCategories: (sup.suppliedCategories || []).map((c) => c._id || c),
      status: sup.status || 'Active',
      notes: sup.notes || '',
    });
    setModalOpen(true);
  };

  const toggleCategory = (catId) => {
    setForm((prev) => ({
      ...prev,
      suppliedCategories: prev.suppliedCategories.includes(catId)
        ? prev.suppliedCategories.filter((id) => id !== catId)
        : [...prev.suppliedCategories, catId],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        const res = await adminAPI.updateSupplier(editing._id, form);
        toast.success(res.message, 'Supplier Updated');
      } else {
        const res = await adminAPI.createSupplier(form);
        toast.success(res.message, 'Supplier Added');
      }
      setModalOpen(false);
      await loadSuppliers();
    } catch (err) {
      toast.error(err.message, 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  const openDetails = async (sup) => {
    setDetailLoading(true);
    setDetailData({ supplier: sup, suppliedProducts: [], supplierHistory: [] });
    try {
      const res = await adminAPI.getSupplierById(sup._id);
      setDetailData(res.data);
    } catch (err) {
      toast.error(err.message, 'Details Error');
    } finally {
      setDetailLoading(false);
    }
  };

  const openAssociate = (sup) => {
    setAssocSupplier(sup);
    const linked = allProducts
      .filter((p) => String(p.supplier?._id || p.supplier) === String(sup._id))
      .map((p) => p._id);
    setSelectedProducts(linked);
  };

  const saveAssociations = async () => {
    if (!assocSupplier) return;
    setSavingAssoc(true);
    try {
      const res = await adminAPI.associateSupplierProducts(assocSupplier._id, selectedProducts);
      toast.success(res.message, 'Products Associated');
      setAssocSupplier(null);
      await loadSuppliers();
    } catch (err) {
      toast.error(err.message, 'Association Failed');
    } finally {
      setSavingAssoc(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await adminAPI.deleteSupplier(deleteTarget._id);
      toast.success(res.message, 'Supplier Deleted');
      setDeleteTarget(null);
      await loadSuppliers();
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
          Suppliers
        </h1>

        <Button variant="gold" leftIcon={Plus} onClick={openAdd}>
          Add Supplier
        </Button>
      </div>

      <Card padding="p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Supplier ID, company, contact, or city..."
            className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2.5 text-sm focus:bg-white focus:border-navy-700 focus:outline-none"
          />
        </div>
      </Card>

      {loading && suppliers.length === 0 ? (
        <SkeletonBlock className="h-64" />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-900 text-white text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Supplier ID</th>
                  <th className="py-3.5 px-4">Company &amp; Contact</th>
                  <th className="py-3.5 px-4">Email &amp; Mobile</th>
                  <th className="py-3.5 px-4">City / Pincode</th>
                  <th className="py-3.5 px-4">Supplied Categories</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-concrete-200">
                {suppliers.map((s) => (
                  <tr key={s._id} className="hover:bg-concrete-50">
                    <td className="py-3.5 px-4 font-mono text-xs font-bold text-navy-900">{s.supplierId}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-navy-900">{s.companyName}</p>
                      <p className="text-xs text-concrete-500">{s.name} • {s.suppliedProductsCount || 0} product(s)</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p>{s.email}</p>
                      <p className="font-mono text-concrete-500">{s.phone}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {s.city} – <span className="font-mono">{s.pincode}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {(s.suppliedCategories || []).map((c) => (
                          <Badge key={c._id || c} tone="neutral">{c.name || c}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge tone={s.status === 'Active' ? 'success' : 'neutral'} dot>{s.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button type="button" onClick={() => openDetails(s)} title="View Supplier" className="p-2 rounded-lg border border-concrete-200 hover:bg-navy-900 hover:text-white">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => openAssociate(s)} title="Associate Products" className="p-2 rounded-lg border border-concrete-200 hover:bg-navy-800 hover:text-white">
                          <Link2 className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => openEdit(s)} title="Edit Supplier" className="p-2 rounded-lg border border-concrete-200 hover:bg-[#B58A4A] hover:text-white">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => setDeleteTarget(s)} title="Delete Supplier" className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">
                {editing ? `Edit Supplier (${editing.supplierId})` : 'Register Construction Supplier'}
              </h2>
              <button type="button" onClick={() => !saving && setModalOpen(false)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Supplier Contact Name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
                <Input label="Company Name" value={form.companyName} onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))} required />
                <Input label="Email Address" type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} required />
                <Input label="Mobile Number" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} required />
                <div className="sm:col-span-2">
                  <Input label="Address" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} required />
                </div>
                <Input label="City" value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} required />
                <Input label="Pincode" maxLength={6} value={form.pincode} onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))} required />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                  Supplied Categories
                </label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const selected = form.suppliedCategories.includes(cat._id);
                    return (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => toggleCategory(cat._id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                          selected
                            ? 'bg-navy-900 text-white border-navy-900'
                            : 'bg-concrete-50 text-concrete-700 border-concrete-200'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">Supplier Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="pt-2 border-t border-concrete-200 flex justify-end gap-2">
                <Button variant="outline" disabled={saving} onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving}>Save Supplier</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Supplier + History Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setDetailData(null)} />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs text-gold-300">{detailData.supplier?.supplierId}</span>
                <h2 className="text-lg font-extrabold">{detailData.supplier?.companyName}</h2>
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
                  <div className="p-4 rounded-xl bg-concrete-50 border border-concrete-200 text-xs space-y-1">
                    <p><span className="font-bold">Contact:</span> {detailData.supplier?.name} ({detailData.supplier?.phone})</p>
                    <p><span className="font-bold">Address:</span> {detailData.supplier?.address}, {detailData.supplier?.city} – {detailData.supplier?.pincode}</p>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase text-navy-900">Supplied Products ({detailData.suppliedProducts?.length || 0})</h3>
                    {(detailData.suppliedProducts || []).map((p) => (
                      <div key={p._id} className="p-3 rounded-xl border border-concrete-200 flex items-center justify-between text-xs">
                        <span className="font-bold text-navy-900">{p.productId} — {p.name}</span>
                        <Badge tone="neutral">{p.availableQuantity} {p.unit}</Badge>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase text-navy-900">Supplier Stock History</h3>
                    {(detailData.supplierHistory || []).slice(0, 8).map((h) => (
                      <div key={h._id} className="p-2.5 rounded-lg bg-concrete-50 flex justify-between text-xs">
                        <span>{h.productName} ({h.type})</span>
                        <span className="font-mono">{formatDateShort(h.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Associate Products Modal */}
      {assocSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !savingAssoc && setAssocSupplier(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white shadow-elevated overflow-hidden max-h-[85vh] flex flex-col">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">Associate Products — {assocSupplier.companyName}</h2>
              <button type="button" onClick={() => !savingAssoc && setAssocSupplier(null)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-2">
              {allProducts.map((p) => {
                const checked = selectedProducts.includes(p._id);
                return (
                  <label
                    key={p._id}
                    className="flex items-center justify-between p-3 rounded-xl border border-concrete-200 hover:bg-concrete-50 cursor-pointer text-xs"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedProducts((prev) =>
                            checked ? prev.filter((id) => id !== p._id) : [...prev, p._id]
                          )
                        }
                      />
                      <span className="font-bold text-navy-900">{p.productId} — {p.name}</span>
                    </span>
                    <Badge tone="neutral">{p.category?.name}</Badge>
                  </label>
                );
              })}
            </div>
            <div className="p-4 border-t border-concrete-200 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setAssocSupplier(null)}>Cancel</Button>
              <Button variant="gold" size="sm" loading={savingAssoc} onClick={saveAssociations}>Save Product Links</Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Supplier?"
        message={`Delete "${deleteTarget?.companyName}" (${deleteTarget?.supplierId})? Linked products will be unassigned.`}
        confirmLabel="Delete Supplier"
        loading={deleting}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
