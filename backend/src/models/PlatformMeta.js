import mongoose from 'mongoose';

const platformMetaSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'platform_foundation',
    },
    companyName: {
      type: String,
      required: true,
      default: "Srii Thulasi Trader's",
    },
    subtitle: {
      type: String,
      required: true,
      default: 'Construction Materials Management Platform',
    },
    foundationVersion: {
      type: String,
      default: '1.0.0-foundation',
    },
    lastVerifiedAt: {
      type: Date,
      default: Date.now,
    },
    plannedModules: {
      type: [String],
      default: [
        'Materials Catalog & Pricing',
        'Inventory & Warehouse Stock Control',
        'Supplier & Procurement Management',
        'Customer Quotations & Order Lifecycle',
        'Fleet Dispatch & Delivery Tracking',
        'Billing, GST Invoicing & Analytics',
      ],
    },
  },
  {
    timestamps: true,
  }
);

const PlatformMeta = mongoose.model('PlatformMeta', platformMetaSchema);

export default PlatformMeta;
