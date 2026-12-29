import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, ShoppingCart, Sparkles } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { SafeImage } from '../common/SafeImage';
import { useCart } from '../../context/CartContext';
import { formatCurrencyINR } from '../../utils/exportUtils';

const STOCK_TONE = {
  'In Stock': 'success',
  'Low Stock': 'warning',
  'Out of Stock': 'error',
};

export function ProductCard({ product }) {
  const { addToCart } = useCart();
  const [adding, setAdding] = useState(false);

  const isOut = product.stockStatus === 'Out of Stock' || product.availableQuantity <= 0;
  const hasDiscount = (product.effectiveDiscount || 0) > 0;

  const handleAdd = async () => {
    setAdding(true);
    try {
      await addToCart(product._id, 1);
    } catch {
      // handled in CartContext toast
    } finally {
      setAdding(false);
    }
  };

  return (
    <Card hoverable padding="p-0" className="overflow-hidden flex flex-col justify-between h-full bg-[#FFFFFF] border border-[#DED9CE]">
      <div>
        {/* Product Image Studio Frame */}
        <Link
          to={`/customer/products/${product._id}`}
          className="block relative aspect-[4/3] bg-[#F8F6F1] border-b border-[#DED9CE] overflow-hidden group"
        >
          <SafeImage
            src={product.image}
            alt={product.name}
            label={product.category?.name || product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F8F6F1]/95 text-[#263238] border border-[#DED9CE] shadow-sm backdrop-blur-sm">
              {product.category?.name || 'Material'}
            </span>
            {hasDiscount && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#B58A4A] text-white shadow-sm">
                <Sparkles className="w-3 h-3" />
                {product.effectiveDiscount}% OFF
              </span>
            )}
          </div>
        </Link>

        <div className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#B58A4A] truncate">
              {product.brand || 'THULASI Standard'}
            </span>
            <Badge tone={STOCK_TONE[product.stockStatus] || 'neutral'} dot>
              {product.stockStatus}
            </Badge>
          </div>

          <Link to={`/customer/products/${product._id}`}>
            <h3 className="text-[15px] font-bold text-[#263238] hover:text-[#B58A4A] transition-colors line-clamp-2 min-h-[2.75rem] leading-snug">
              {product.name}
            </h3>
          </Link>

          {product.description && (
            <p className="text-xs text-[#737373] line-clamp-1">
              {product.description}
            </p>
          )}
        </div>
      </div>

      <div className="px-5 pb-5 pt-3 border-t border-[#DED9CE] space-y-3 bg-[#FFFFFF]">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold font-mono text-[#263238]">
                {formatCurrencyINR(product.effectivePrice ?? product.sellingPrice)}
              </span>
              <span className="text-xs font-medium text-[#737373]">/ {product.unit}</span>
            </div>
            {hasDiscount && (
              <p className="text-xs text-[#737373] line-through font-mono">
                {formatCurrencyINR(product.sellingPrice)}
              </p>
            )}
          </div>
          <span className="text-[11px] font-mono text-[#737373]">
            {product.productId}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link to={`/customer/products/${product._id}`}>
            <Button variant="outline" size="sm" leftIcon={Eye} className="w-full">
              View Details
            </Button>
          </Link>
          <Button
            variant="primary"
            size="sm"
            leftIcon={ShoppingCart}
            loading={adding}
            disabled={isOut}
            onClick={handleAdd}
            className="w-full"
          >
            {isOut ? 'Out of Stock' : 'Add to Cart'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
