import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageSearch, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { customerAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { SkeletonBlock } from '../../components/common/Loader';
import { ProductCard } from '../../components/customer/ProductCard';

export function CustomerProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'All');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [stockStatus, setStockStatus] = useState('All');
  const [discountedOnly, setDiscountedOnly] = useState(
    searchParams.get('discountedOnly') === 'true'
  );
  const [sortBy, setSortBy] = useState('latest');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await customerAPI.getLiveCatalog({
        search: search.trim() || undefined,
        category,
        minPrice: minPrice !== '' ? minPrice : undefined,
        maxPrice: maxPrice !== '' ? maxPrice : undefined,
        stockStatus,
        discountedOnly: discountedOnly ? 'true' : undefined,
        sortBy,
        page,
        limit: 9,
      });
      setCategories(res.data?.categories || []);
      setProducts(res.data?.products || []);
      setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(err.message, 'Catalog Load Error');
    } finally {
      setLoading(false);
    }
  }, [search, category, minPrice, maxPrice, stockStatus, discountedOnly, sortBy, page, toast]);

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 220);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const clearFilters = () => {
    setSearch('');
    setCategory('All');
    setMinPrice('');
    setMaxPrice('');
    setStockStatus('All');
    setDiscountedOnly(false);
    setSortBy('latest');
    setPage(1);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900">
          Products
        </h1>

        <div className="text-xs font-bold text-navy-900 bg-white border border-concrete-200 px-3.5 py-2 rounded-xl shadow-sm">
          Showing {products.length} of {pagination.total} product(s)
        </div>
      </div>

      {/* Search, Filters & Sorting Bar */}
      <Card padding="p-5" className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy-900">
          <SlidersHorizontal className="w-4 h-4 text-gold-600" />
          <span>Search &amp; Filter Materials</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search by Product Name, ID, or Category */}
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-concrete-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search Product Name, ID, or Category..."
              className="w-full rounded-xl border border-concrete-200 bg-concrete-50 pl-10 pr-3 py-2.5 text-sm focus:bg-white focus:border-navy-700 focus:outline-none"
            />
          </div>

          {/* Category Filter */}
          <select
            value={category}
            onChange={(e) => {
              setPage(1);
              setCategory(e.target.value);
            }}
            className="md:col-span-3 rounded-xl border border-concrete-200 bg-white px-3 py-2.5 text-sm font-medium"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name} ({c.productCount || 0})
              </option>
            ))}
          </select>

          {/* Min & Max Price */}
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => {
              setPage(1);
              setMinPrice(e.target.value);
            }}
            placeholder="Min ₹"
            className="md:col-span-1 rounded-xl border border-concrete-200 bg-white px-3 py-2.5 text-sm font-mono"
          />
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => {
              setPage(1);
              setMaxPrice(e.target.value);
            }}
            placeholder="Max ₹"
            className="md:col-span-1 rounded-xl border border-concrete-200 bg-white px-3 py-2.5 text-sm font-mono"
          />

          {/* Stock Availability Filter */}
          <select
            value={stockStatus}
            onChange={(e) => {
              setPage(1);
              setStockStatus(e.target.value);
            }}
            className="md:col-span-3 rounded-xl border border-concrete-200 bg-white px-3 py-2.5 text-sm font-medium"
          >
            <option value="All">All Stock Availability</option>
            <option value="In Stock">In Stock</option>
            <option value="Low Stock">Low Stock</option>
            <option value="Out of Stock">Out of Stock</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-concrete-200">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-navy-900 cursor-pointer">
              <input
                type="checkbox"
                checked={discountedOnly}
                onChange={(e) => {
                  setPage(1);
                  setDiscountedOnly(e.target.checked);
                }}
              />
              <span>Discounted Products Only</span>
            </label>

            <Button variant="ghost" size="sm" leftIcon={RotateCcw} onClick={clearFilters}>
              Clear Filters
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-concrete-500 uppercase">Sort By:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-concrete-200 bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold"
            >
              <option value="latest">Latest Products</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-96" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <Card className="py-16 text-center space-y-3">
          <PackageSearch className="w-12 h-12 text-concrete-400 mx-auto" />
          <h2 className="text-lg font-extrabold text-navy-900">No Matching Products Found</h2>
          <p className="text-sm text-concrete-500">
            Adjust your search keywords, price range, or category filters to explore more items.
          </p>
          <div className="pt-2">
            <Button variant="gold" size="sm" onClick={clearFilters}>
              Reset All Filters
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-concrete-200 text-xs">
          <span className="text-concrete-600 font-medium">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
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
    </div>
  );
}
