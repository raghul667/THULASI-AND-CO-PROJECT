import mongoose from 'mongoose';

export function computeStockStatus(availableQuantity, minStockLevel) {
  const qty = Number(availableQuantity) || 0;
  const minLevel = Number(minStockLevel) || 0;
  if (qty <= 0) return 'Out of Stock';
  if (qty <= minLevel) return 'Low Stock';
  return 'In Stock';
}

export function normalizeProductNameForKey(rawName = '') {
  return String(rawName)
    .toLowerCase()
    .replace(/[-_/,]+/g, ' ')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const scheduledOfferSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: '' },
    discountPercent: { type: Number, min: 0, max: 90, default: 0 },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    isActive: { type: Boolean, default: false },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    productId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [140, 'Product name cannot exceed 140 characters'],
    },
    normalizedName: {
      type: String,
      trim: true,
      lowercase: true,
    },
    brand: {
      type: String,
      trim: true,
      maxlength: [80, 'Brand cannot exceed 80 characters'],
      default: 'THULASI Standard',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Product category is required'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1200, 'Product description cannot exceed 1200 characters'],
      default: '',
    },
    image: {
      type: String,
      trim: true,
      default: '',
    },
    unit: {
      type: String,
      required: [true, 'Measurement unit is required'],
      trim: true,
      maxlength: [40, 'Unit cannot exceed 40 characters'],
    },
    purchasePrice: {
      type: Number,
      required: [true, 'Purchase price is required'],
      min: [0, 'Purchase price cannot be negative'],
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative'],
    },
    previousPrice: {
      type: Number,
      min: 0,
      default: null,
    },
    discount: {
      type: Number,
      min: [0, 'Discount cannot be negative'],
      max: [90, 'Discount cannot exceed 90%'],
      default: 0,
    },
    scheduledOffer: {
      type: scheduledOfferSchema,
      default: () => ({}),
    },
    availableQuantity: {
      type: Number,
      required: true,
      min: [0, 'Available quantity cannot be negative'],
      default: 0,
    },
    minStockLevel: {
      type: Number,
      required: true,
      min: [0, 'Minimum stock level cannot be negative'],
      default: 10,
    },
    stockStatus: {
      type: String,
      enum: ['In Stock', 'Low Stock', 'Out of Stock'],
      default: 'In Stock',
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      default: null,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
    },
  },
  {
    timestamps: true,
  }
);

productSchema.pre('validate', function syncProductComputedFields(next) {
  if (this.name) {
    this.normalizedName = normalizeProductNameForKey(this.name);
  }
  this.stockStatus = computeStockStatus(this.availableQuantity, this.minStockLevel);
  next();
});

productSchema.index({ category: 1, status: 1 });
productSchema.index({ stockStatus: 1 });
productSchema.index({ sellingPrice: 1 });
productSchema.index({ supplier: 1 });
productSchema.index(
  { normalizedName: 1, category: 1, unit: 1 },
  { unique: true, sparse: true }
);

const Product = mongoose.model('Product', productSchema);

export default Product;
