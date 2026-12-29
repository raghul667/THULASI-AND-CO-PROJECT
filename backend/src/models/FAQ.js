import mongoose from 'mongoose';

const faqSchema = new mongoose.Schema(
  {
    faqId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    question: {
      type: String,
      required: [true, 'FAQ question is required'],
      trim: true,
      maxlength: [400, 'Question cannot exceed 400 characters'],
    },
    answer: {
      type: String,
      required: [true, 'FAQ answer is required'],
      trim: true,
      maxlength: [2000, 'Answer cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      enum: ['Materials', 'Pricing', 'Delivery', 'Orders', 'Consultancy', 'Company Info', 'General'],
      default: 'General',
    },
    botScope: {
      type: String,
      enum: ['Customer Support', 'AI Assistant', 'Both'],
      default: 'Both',
    },
    keywords: {
      type: [String],
      default: [],
    },
    isApprovedCompanyInfo: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    usageCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

faqSchema.index({ botScope: 1, isActive: 1 });
faqSchema.index({ category: 1 });

const FAQ = mongoose.model('FAQ', faqSchema);

export default FAQ;
