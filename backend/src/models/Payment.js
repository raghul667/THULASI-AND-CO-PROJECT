import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    orderId: {
      type: String,
      required: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerId: {
      type: String,
      default: '',
    },
    customerName: {
      type: String,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'NEFT/RTGS', 'Bank Transfer', 'Card', 'Cash on Delivery', 'Credit Terms'],
      required: true,
    },
    transactionReference: {
      type: String,
      trim: true,
      default: '',
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentDate: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['Pending', 'Successful', 'Failed', 'Refunded', 'Partially Refunded'],
      default: 'Pending',
    },
    isDemoWorkflow: {
      type: Boolean,
      default: true,
    },
    isVerifiedRecord: {
      type: Boolean,
      default: false,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    refundStatus: {
      type: String,
      enum: ['None', 'Pending', 'Partially Refunded', 'Refunded'],
      default: 'None',
    },
    refundReference: {
      type: String,
      trim: true,
      default: '',
    },
    refundReason: {
      type: String,
      trim: true,
      default: '',
    },
    refundedAt: {
      type: Date,
      default: null,
    },
    reconciliationNote: {
      type: String,
      trim: true,
      default: '',
    },
    auditLogs: {
      type: [
        {
          action: { type: String, required: true },
          detail: { type: String, required: true },
          actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
          actorName: { type: String, default: 'System' },
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.index({ status: 1, paymentDate: -1 });
paymentSchema.index({ order: 1 });
paymentSchema.index({ customer: 1 });

const Payment = mongoose.model('Payment', paymentSchema);

export default Payment;
