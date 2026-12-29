import mongoose from 'mongoose';

const boqItemSchema = new mongoose.Schema(
  {
    materialKey: { type: String, required: true, trim: true },
    materialLabel: { type: String, required: true, trim: true },
    categoryName: { type: String, required: true, trim: true },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    productId: { type: String, default: '' },
    productName: { type: String, default: '', trim: true },
    productImage: { type: String, default: '' },
    unit: { type: String, default: 'Unit', trim: true },
    engineeringQuantity: { type: Number, default: 0, min: 0 },
    engineeringUnit: { type: String, default: 'Unit', trim: true },
    recommendedQuantity: { type: Number, default: 0, min: 0 },
    requiredQuantity: { type: Number, required: true, min: 0 },
    isQuantityEdited: { type: Boolean, default: false },
    originalUnitPrice: { type: Number, default: 0, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 95 },
    unitPrice: { type: Number, default: 0, min: 0 },
    lineTotal: { type: Number, default: 0, min: 0 },
    availabilityStatus: {
      type: String,
      enum: ['Available', 'Partial Stock', 'Out of Stock', 'Unavailable'],
      default: 'Unavailable',
    },
    availableStock: { type: Number, default: 0, min: 0 },
    conversionNote: { type: String, default: '' },
  },
  { _id: false }
);

const boqSchema = new mongoose.Schema(
  {
    boqId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerId: { type: String, default: '' },
    customerName: { type: String, required: true, trim: true },
    customerEmail: { type: String, default: '', trim: true },
    customerPhone: { type: String, default: '', trim: true },
    projectDetails: {
      projectName: { type: String, required: true, trim: true },
      constructionType: {
        type: String,
        enum: ['Residential', 'Commercial'],
        required: true,
      },
      buildingType: {
        type: String,
        enum: ['Individual House', 'Apartment', 'Other'],
        required: true,
      },
      builtUpAreaSqFt: { type: Number, required: true, min: 100 },
      floors: { type: Number, required: true, min: 1, max: 50 },
      quality: {
        type: String,
        enum: ['Basic', 'Standard', 'Premium'],
        required: true,
      },
      rooms: { type: Number, required: true, min: 1 },
      bathrooms: { type: Number, required: true, min: 1 },
      projectLocation: { type: String, required: true, trim: true },
      estimatedStartDate: { type: Date, required: true },
    },
    items: {
      type: [boqItemSchema],
      default: [],
    },
    subtotal: { type: Number, default: 0, min: 0 },
    deliveryCharges: { type: Number, default: 0, min: 0 },
    taxPercent: { type: Number, default: 18, min: 0, max: 28 },
    taxAmount: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, default: 0, min: 0 },
    assumptionsSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    disclaimer: {
      type: String,
      default: '',
    },
    customerNotes: { type: String, default: '', trim: true },
    adminNotes: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Under Review', 'Quotation Sent', 'Accepted', 'Rejected'],
      default: 'Draft',
    },
    quotationRequestedAt: { type: Date, default: null },
    convertedQuotation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quotation',
      default: null,
    },
    convertedQuotationId: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

boqSchema.index({ customer: 1, createdAt: -1 });
boqSchema.index({ status: 1, createdAt: -1 });

const BOQ = mongoose.model('BOQ', boqSchema);

export default BOQ;
