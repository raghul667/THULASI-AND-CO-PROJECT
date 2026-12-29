import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  FolderTree,
  ImagePlus,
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
import { SkeletonBlock } from '../../components/common/Loader';
import { SafeImage } from '../../components/common/SafeImage';

export function AdminCategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', status: 'Active' });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete & Reassign Modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignTo, setReassignTo] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await adminAPI.listCategories({ search: search.trim() || undefined });
      setCategories(res.data?.categories || []);
    } catch (err) {
      setErrorMsg(err.message);
      toast.error(err.message, 'Categories Error');
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const timer = setTimeout(loadCategories, 200);
    return () => clearTimeout(timer);
  }, [loadCategories]);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', description: '', status: 'Active' });
    setImageFile(null);
    setImagePreview('');
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({ name: cat.name, description: cat.description || '', status: cat.status || 'Active' });
    setImageFile(null);
    setImagePreview(cat.image || '');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append('name', form.name);
      payload.append('description', form.description);
      payload.append('status', form.status);
      if (imageFile) payload.append('image', imageFile);

      if (editing) {
        const res = await adminAPI.updateCategory(editing._id, payload);
        toast.success(res.message, 'Category Updated');
      } else {
        const res = await adminAPI.createCategory(payload);
        toast.success(res.message, 'Category Created');
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      toast.error(err.message, 'Save Failed');
    } finally {
      setSaving(false);
    }
  };

  const openDelete = (cat) => {
    setDeleteTarget(cat);
    const firstAlternative = categories.find((c) => c._id !== cat._id);
    setReassignTo(firstAlternative?._id || '');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const hasProducts = (deleteTarget.productCount || 0) > 0;
      const res = await adminAPI.deleteCategory(
        deleteTarget._id,
        hasProducts ? reassignTo : undefined
      );
      toast.success(res.message, 'Category Deleted');
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      toast.error(err.message, 'Deletion Blocked');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Categories
        </h1>

        <Button variant="gold" leftIcon={Plus} onClick={openAdd}>
          Add Category
        </Button>
      </div>

      <Card padding="p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search categories..."
            className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2.5 text-sm focus:bg-white focus:border-navy-700 focus:outline-none"
          />
        </div>
      </Card>

      {errorMsg && <AlertBanner type="error" title="Error" message={errorMsg} />}

      {loading && categories.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonBlock className="h-48" />
          <SkeletonBlock className="h-48" />
          <SkeletonBlock className="h-48" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => (
            <Card key={cat._id} hoverable className="flex flex-col justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-xl border border-[#DED9CE] bg-[#F8F6F1] overflow-hidden flex-shrink-0 flex items-center justify-center">
                  {cat.image ? (
                    <SafeImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-full h-full object-cover"
                      fallbackLabel={cat.name}
                    />
                  ) : (
                    <FolderTree className="w-6 h-6 text-[#B58A4A]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-gold-700">{cat.categoryId}</span>
                    <Badge tone={cat.status === 'Active' ? 'success' : 'neutral'}>{cat.status}</Badge>
                  </div>
                  <h2 className="text-base font-extrabold text-navy-900 truncate mt-0.5">{cat.name}</h2>
                  <p className="text-xs text-concrete-600 line-clamp-2 mt-1">
                    {cat.description || 'No description'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-concrete-200 flex items-center justify-between">
                <Badge tone="navy">{cat.productCount || 0} Product(s)</Badge>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="p-2 rounded-lg border border-concrete-200 hover:bg-[#B58A4A] hover:text-white transition-colors"
                    title="Edit Category"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDelete(cat)}
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                    title="Delete Category"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !saving && setModalOpen(false)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-elevated overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 border-b-2 border-gold-500 flex items-center justify-between">
              <h2 className="text-base font-extrabold">
                {editing ? `Edit Category (${editing.categoryId})` : 'Add Construction Category'}
              </h2>
              <button type="button" onClick={() => !saving && setModalOpen(false)} className="p-1 text-concrete-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <Input
                label="Category Name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                  Category Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm focus:border-navy-700 focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-dashed border-navy-400 bg-concrete-50 text-xs font-bold text-navy-900 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-gold-600" />
                  <span>{imageFile ? imageFile.name : 'Upload Category Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setImageFile(f);
                        setImagePreview(URL.createObjectURL(f));
                      }
                    }}
                    className="hidden"
                  />
                </label>
                {imagePreview && (
                  <img src={imagePreview} alt="Preview" className="w-12 h-12 rounded-lg object-cover border" />
                )}
              </div>
              <div className="pt-3 border-t border-concrete-200 flex justify-end gap-2">
                <Button variant="outline" disabled={saving} onClick={() => setModalOpen(false)}>Cancel</Button>
                <Button type="submit" variant="gold" loading={saving}>Save Category</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete & Product Reassignment Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => !deleting && setDeleteTarget(null)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white shadow-elevated p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 border border-red-200 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-navy-900">
                  Delete Category "{deleteTarget.name}"?
                </h3>
                <p className="text-xs text-concrete-600 mt-1">
                  {deleteTarget.productCount > 0
                    ? `This category currently contains ${deleteTarget.productCount} product(s). Select another category to reassign those products before deleting.`
                    : 'No products are linked to this category. It can be deleted safely.'}
                </p>
              </div>
            </div>

            {deleteTarget.productCount > 0 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-navy-800">
                  Reassign Products To *
                </label>
                <select
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                  className="w-full rounded-xl border border-concrete-200 px-3.5 py-2.5 text-sm"
                >
                  <option value="">Select target category</option>
                  {categories
                    .filter((c) => c._id !== deleteTarget._id)
                    .map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                </select>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="outline" size="sm" disabled={deleting} onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={deleting}
                disabled={deleteTarget.productCount > 0 && !reassignTo}
                onClick={handleDelete}
              >
                {deleteTarget.productCount > 0 ? 'Reassign & Delete' : 'Delete Category'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
