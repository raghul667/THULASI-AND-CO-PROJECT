import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

export const ACCOUNT_STATUSES = ['Active', 'Inactive', 'Blocked'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    customerId: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    adminId: {
      type: String,
      trim: true,
      uppercase: true,
      unique: true,
      sparse: true,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['customer', 'admin'],
      default: 'customer',
    },
    status: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'Active',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    companyName: {
      type: String,
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters'],
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, 'Phone number cannot exceed 20 characters'],
      default: '',
    },
    address: {
      type: String,
      trim: true,
      maxlength: [240, 'House address cannot exceed 240 characters'],
      default: '',
    },
    city: {
      type: String,
      trim: true,
      maxlength: [80, 'City cannot exceed 80 characters'],
      default: '',
    },
    state: {
      type: String,
      trim: true,
      maxlength: [80, 'State cannot exceed 80 characters'],
      default: '',
    },
    pincode: {
      type: String,
      trim: true,
      maxlength: [12, 'Pincode cannot exceed 12 characters'],
      default: '',
    },
    resetPasswordTokenHash: {
      type: String,
      select: false,
    },
    resetPasswordExpiresAt: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre('save', async function onUserSave(next) {
  if (!this.status) {
    this.status = this.isActive === false ? 'Inactive' : 'Active';
  }
  this.isActive = this.status === 'Active';

  if (!this.isModified('password')) {
    return next();
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.password;
    delete ret.resetPasswordTokenHash;
    delete ret.resetPasswordExpiresAt;
    delete ret.__v;
    if (!ret.status) {
      ret.status = ret.isActive === false ? 'Inactive' : 'Active';
    }
    return ret;
  },
});

const User = mongoose.model('User', userSchema);

export default User;
