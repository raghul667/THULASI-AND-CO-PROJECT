import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, FolderTree, Package } from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SafeImage } from '../../components/common/SafeImage';
import { SkeletonBlock } from '../../components/common/Loader';
import { ProductCard } from '../../components/customer/ProductCard';

export function CustomerCategoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCatId, setSelectedCatId] = useState(searchParams.get('selected') || '');
  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerAPI.getLiveCatalog({ limit: 100 });
      const cats = res.data?.categories || [];
      setCategories(cats);
      if (!selectedCatId && cats.length > 0) {
        setSelectedCatId(cats[0]._id);
      }
      setProducts(res.data?.products || []);
    } catch (err) {
      toast.error(err.message, 'Categories Load Error');
    } finally {
      setLoading(false);
    }
  }, [selectedCatId, toast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const handleSelectCategory = async (catId) => {
    setSelectedCatId(catId);
    setSearchParams({ selected: catId });
    setLoadingProducts(true);
    try {
      const res = await customerAPI.getLiveCatalog({ category: catId, limit: 50 });
      setProducts(res.data?.products || []);
    } finally {
      setLoadingProducts(false);
    }
  };

  const selectedCategory = categories.find((c) => c._id === selectedCatId);
  const categoryProducts = products.filter(
    (p) => !selectedCatId || String(p.category?._id || p.category) === selectedCatId
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Categories
        </h1>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonBlock className="h-52" />
          <SkeletonBlock className="h-52" />
          <SkeletonBlock className="h-52" />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => {
            const isSelected = cat._id === selectedCatId;
            return (
              <Card
                key={cat._id}
                hoverable
                className={`flex flex-col justify-between gap-4 border-2 ${
                  isSelected ? 'border-gold-500 bg-gold-50/30' : 'border-concrete-200'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#DED9CE] bg-[#F8F6F1] flex-shrink-0">
                    <SafeImage src={cat.image} alt={cat.name} label={cat.name} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-gold-700">{cat.categoryId}</span>
                      <Badge tone="navy">{cat.productCount || 0} Products</Badge>
                    </div>
                    <h2 className="text-base font-extrabold text-navy-900">{cat.name}</h2>
                    <p className="text-xs text-concrete-600 line-clamp-2">
                      {cat.description || 'Certified construction material supplies.'}
                    </p>
                  </div>
                </div>

                <Button
                  variant={isSelected ? 'gold' : 'outline'}
                  size="sm"
                  rightIcon={ArrowRight}
                  onClick={() => handleSelectCategory(cat._id)}
                  className="w-full"
                >
                  {isSelected ? 'Viewing Category' : 'Explore Category'}
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {/* Related Products for Selected Category */}
      {selectedCategory && (
        <section className="space-y-5 pt-4 border-t border-concrete-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <FolderTree className="w-5 h-5 text-gold-600" />
              <h2 className="text-xl sm:text-2xl font-extrabold text-navy-900">
                {selectedCategory.name} Products ({categoryProducts.length})
              </h2>
            </div>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <SkeletonBlock className="h-80" />
              <SkeletonBlock className="h-80" />
            </div>
          ) : categoryProducts.length === 0 ? (
            <Card className="py-12 text-center space-y-2">
              <Package className="w-10 h-10 text-concrete-400 mx-auto" />
              <p className="font-bold text-navy-900">No active products in {selectedCategory.name} yet.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categoryProducts.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
