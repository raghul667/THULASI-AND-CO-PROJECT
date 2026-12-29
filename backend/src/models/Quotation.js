import mongoose from 'mongoose';

const quotationItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    productId: { type: String, default: '' },
    productName: { type: String, required: true, trim: true },
    unit: { type: String, default: 'Unit', trim: true },
    requestedQuantity: { type: Number, default: 1, min: 0 },
    quotedQuantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const additionalChargeSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const quotationSchema = new mongoose.Schema(
  {
    quotationId: {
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
    projectTitle: { type: String, required: true, trim: true },
    deliveryAddress: { type: String, default: '', trim: true },
    items: {
      type: [quotationItemSchema],
      default: [],
    },
    additionalCharges: {
      type: [additionalChargeSchema],
      default: [],
    },
    subtotal: { type: Number, default: 0, min: 0 },
    taxPercent: { type: Number, default: 18, min: 0, max: 28 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, default: 0, min: 0 },
    termsAndConditions: {
      type: String,
      default:
        '1. Prices valid until specified validity date.\n2. Unloading at site is client responsibility.\n3. Standard 18% GST applies as per HSN.',
    },
    validUntil: {
      type: Date,
      default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    notes: { type: String, default: '', trim: true },
    boqRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BOQ',
      default: null,
    },
    status: {
      type: String,
      enum: ['Pending', 'Prepared', 'Sent', 'Accepted', 'Rejected', 'Expired'],
      default: 'Pending',
    },
    sentAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

quotationSchema.index({ customer: 1, createdAt: -1 });
quotationSchema.index({ status: 1 });

const Quotation = mongoose.model('Quotation', quotationSchema);

export default Quotation;
