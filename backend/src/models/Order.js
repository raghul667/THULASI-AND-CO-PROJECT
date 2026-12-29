import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    unit: { type: String, default: 'Unit' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0, max: 90 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderNoteSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, trim: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    addedByName: { type: String, default: 'Admin' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const orderAuditSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    detail: { type: String, required: true, trim: true },
    previousState: { type: String, default: '' },
    newState: { type: String, default: '' },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, default: 'System' },
    actorRole: { type: String, default: 'system' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: {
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
    customerName: { type: String, required: true },
    items: {
      type: [orderItemSchema],
      validate: [(arr) => arr.length > 0, 'Order must contain at least one product'],
    },
    subtotal: { type: Number, default: 0, min: 0 },
    deliveryCharges: { type: Number, default: 0, min: 0 },
    taxPercent: { type: Number, default: 0, min: 0, max: 28 },
    taxAmount: { type: Number, default: 0, min: 0 },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    shippingAddress: {
      address: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      pincode: { type: String, default: '' },
      phone: { type: String, default: '' },
    },
    paymentStatus: {
      type: String,
      enum: ['Pending', 'Successful', 'Failed', 'Refunded', 'Partially Refunded'],
      default: 'Pending',
    },
    orderStatus: {
      type: String,
      enum: [
        'Pending',
        'Confirmed',
        'Processing',
        'Ready for Dispatch',
        'Shipped',
        'Dispatched',
        'Delivered',
        'Cancelled',
      ],
      default: 'Pending',
    },
    delivery: {
      deliveryRef: { type: String, trim: true, default: '' },
      status: {
        type: String,
        enum: [
          'Not Assigned',
          'Assigned',
          'Preparing',
          'Dispatched',
          'In Transit',
          'Delivered',
          'Delivery Failed',
        ],
        default: 'Not Assigned',
      },
      personName: { type: String, trim: true, default: '' },
      personPhone: { type: String, trim: true, default: '' },
      vehicleDetails: { type: String, trim: true, default: '' },
      dispatchDate: { type: Date, default: null },
      expectedDeliveryDate: { type: Date, default: null },
      deliveredAt: { type: Date, default: null },
      instructions: { type: String, trim: true, default: '' },
      proofOfDeliveryNote: { type: String, trim: true, default: '' },
      proofConfirmedBy: { type: String, trim: true, default: '' },
      proofConfirmedAt: { type: Date, default: null },
    },
    invoice: {
      invoiceNumber: { type: String, trim: true, default: '' },
      generatedAt: { type: Date, default: null },
      billingAddress: { type: String, trim: true, default: '' },
    },
    cancellation: {
      requestStatus: {
        type: String,
        enum: ['None', 'Requested', 'Approved', 'Rejected'],
        default: 'None',
      },
      reason: { type: String, trim: true, default: '' },
      requestedAt: { type: Date, default: null },
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      reviewedAt: { type: Date, default: null },
      reviewNote: { type: String, trim: true, default: '' },
    },
    stockDeducted: {
      type: Boolean,
      default: false,
    },
    stockRestored: {
      type: Boolean,
      default: false,
    },
    internalNotes: {
      type: [orderNoteSchema],
      default: [],
    },
    auditLogs: {
      type: [orderAuditSchema],
      default: [],
    },
    orderDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ customer: 1, orderDate: -1 });
orderSchema.index({ orderStatus: 1, orderDate: -1 });
orderSchema.index({ paymentStatus: 1 });
orderSchema.index({ 'delivery.status': 1 });
orderSchema.index({ 'delivery.deliveryRef': 1 }, { sparse: true });
orderSchema.index({ 'invoice.invoiceNumber': 1 }, { sparse: true });
orderSchema.index({ 'cancellation.requestStatus': 1 });

const Order = mongoose.model('Order', orderSchema);

export default Order;
