import mongoose from 'mongoose';

const priceHistorySchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productId: {
      type: String,
      required: true,
      trim: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    previousPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    newPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    previousDiscount: {
      type: Number,
      default: 0,
    },
    newDiscount: {
      type: Number,
      default: 0,
    },
    changeType: {
      type: String,
      enum: ['Price Update', 'Discount Update', 'Offer Scheduled', 'Expired Offer Removed'],
      default: 'Price Update',
    },
    reason: {
      type: String,
      trim: true,
      default: 'Admin price adjustment',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

priceHistorySchema.index({ product: 1, createdAt: -1 });

const PriceHistory = mongoose.model('PriceHistory', priceHistorySchema);

export default PriceHistory;
