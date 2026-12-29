import mongoose from 'mongoose';

const consultancySchema = new mongoose.Schema(
  {
    bookingId: {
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
    customerEmail: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    projectType: {
      type: String,
      required: [true, 'Project type is required'],
      trim: true,
    },
    siteLocation: { type: String, required: true, trim: true },
    estimatedAreaSqFt: { type: Number, default: 0, min: 0 },
    projectDetails: {
      type: String,
      required: [true, 'Project details are required'],
      trim: true,
    },
    preferredDate: { type: Date, required: true },
    scheduledDate: { type: Date, default: null },
    assignedConsultant: { type: String, default: '', trim: true },
    consultancyNotes: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected', 'Rescheduled', 'Completed'],
      default: 'Pending',
    },
  },
  {
    timestamps: true,
  }
);

consultancySchema.index({ status: 1, preferredDate: 1 });
consultancySchema.index({ customer: 1 });

const Consultancy = mongoose.model('Consultancy', consultancySchema);

export default Consultancy;
