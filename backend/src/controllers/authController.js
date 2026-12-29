import crypto from 'crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import PlatformMeta from '../models/PlatformMeta.js';
import { signToken } from '../utils/generateToken.js';
import { getDatabaseStatus } from '../config/db.js';
import { env } from '../config/env.js';
import { generateNextCustomerId } from '../utils/customerIdGenerator.js';
import { sendPasswordResetEmail } from '../utils/emailService.js';

function normalizeMobile(rawPhone = '') {
  return String(rawPhone).replace(/[\s()-]/g, '').trim();
}

function isValidMobile(phone) {
  const cleaned = normalizeMobile(phone);
  return /^(\+91)?[6-9]\d{9}$|^\+?\d{10,15}$/.test(cleaned);
}

function isValidPincode(pincode) {
  return /^\d{6}$/.test(String(pincode || '').trim());
}

function maskEmail(email = '') {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(local.length - 2, 2))}@${domain}`;
}

/**
 * Shared authentication helper supporting Email or Customer/Admin ID + role enforcement.
 */
async function authenticateAccount({ identifier, password, rememberMe = false, expectedRole = null }) {
  if (mongoose.connection.readyState !== 1) {
    return {
      statusCode: 503,
      body: {
        success: false,
        message: 'Database is currently unavailable. Please verify MongoDB is running.',
      },
    };
  }

  const trimmedIdentifier = String(identifier || '').trim();
  if (!trimmedIdentifier || !password) {
    return {
      statusCode: 400,
      body: {
        success: false,
        message: 'Account ID / Email and password are required.',
      },
    };
  }

  const normalizedEmail = trimmedIdentifier.toLowerCase();
  const normalizedCode = trimmedIdentifier.toUpperCase();

  const query = {
    $or: [
      { email: normalizedEmail },
      { customerId: normalizedCode },
      { adminId: normalizedCode },
    ],
  };

  const user = await User.findOne(query).select('+password');
  if (!user) {
    return {
      statusCode: 401,
      body: {
        success: false,
        message: 'Invalid credentials. Please check your ID/Email and password.',
      },
    };
  }

  if (expectedRole && user.role !== expectedRole) {
    return {
      statusCode: 403,
      body: {
        success: false,
        message:
          expectedRole === 'admin'
            ? 'Access denied. Customer accounts must use the Customer Login portal.'
            : 'Administrator accounts must sign in through the Admin Login portal.',
      },
    };
  }

  const effectiveStatus = user.status || (user.isActive === false ? 'Inactive' : 'Active');

  if (effectiveStatus === 'Blocked') {
    return {
      statusCode: 403,
      body: {
        success: false,
        message: 'Your account has been blocked by the administrator.',
      },
    };
  }

  if (effectiveStatus === 'Inactive' || !user.isActive) {
    return {
      statusCode: 403,
      body: {
        success: false,
        message: 'Your account is currently inactive. Please contact the administrator.',
      },
    };
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return {
      statusCode: 401,
      body: {
        success: false,
        message: 'Invalid credentials. Please check your ID/Email and password.',
      },
    };
  }

  const token = signToken(user, { rememberMe: Boolean(rememberMe) });

  return {
    statusCode: 200,
    body: {
      success: true,
      message: `Welcome back, ${user.name}.`,
      data: {
        token,
        rememberMe: Boolean(rememberMe),
        user: user.toJSON(),
      },
    },
  };
}

/**
 * POST /api/auth/register & POST /api/auth/customer/register
 * Register a new customer account with auto-generated THC-CUS-XXXX ID and bcrypt hashing.
 */
export async function register(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database is currently unavailable. Please verify MongoDB is running.',
      });
    }

    const {
      name,
      email,
      phone,
      password,
      confirmPassword,
      address,
      city,
      state,
      pincode,
      companyName,
    } = req.body;

    if (
      !name ||
      !email ||
      !phone ||
      !password ||
      !confirmPassword ||
      !address ||
      !city ||
      !state ||
      !pincode
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please complete all required registration fields.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    if (!isValidMobile(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit mobile number.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Password and Confirm Password do not match.',
      });
    }

    if (!isValidPincode(pincode)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 6-digit pincode.',
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const customerId = await generateNextCustomerId();

    const user = await User.create({
      name: String(name).trim(),
      customerId,
      email: normalizedEmail,
      phone: normalizeMobile(phone),
      password,
      role: 'customer',
      status: 'Active',
      isActive: true,
      companyName: companyName ? String(companyName).trim() : '',
      address: String(address).trim(),
      city: String(city).trim(),
      state: String(state).trim(),
      pincode: String(pincode).trim(),
    });

    res.status(201).json({
      success: true,
      message: `Registration successful! Your Customer ID is ${user.customerId}.`,
      data: {
        customerId: user.customerId,
        user: user.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/admin/login
 * Dedicated Administrator login endpoint accepting Admin ID or Email.
 */
export async function adminLogin(req, res, next) {
  try {
    const identifier = req.body.identifier || req.body.email || req.body.adminId;
    const { password, rememberMe } = req.body;
    const result = await authenticateAccount({
      identifier,
      password,
      rememberMe,
      expectedRole: 'admin',
    });
    res.status(result.statusCode).json(result.body);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/customer/login
 * Dedicated Customer login endpoint accepting Customer ID or Email.
 */
export async function customerLogin(req, res, next) {
  try {
    const identifier = req.body.identifier || req.body.email || req.body.customerId;
    const { password, rememberMe } = req.body;
    const result = await authenticateAccount({
      identifier,
      password,
      rememberMe,
      expectedRole: 'customer',
    });
    res.status(result.statusCode).json(result.body);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/login
 * Backwards-compatible login endpoint accepting Email or ID.
 */
export async function login(req, res, next) {
  try {
    const identifier =
      req.body.identifier || req.body.email || req.body.customerId || req.body.adminId;
    const { password, rememberMe } = req.body;
    const result = await authenticateAccount({
      identifier,
      password,
      rememberMe,
      expectedRole: null,
    });
    res.status(result.statusCode).json(result.body);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 * Stateless JWT logout acknowledgement for audit/client session cleanup.
 */
export function logout(_req, res) {
  res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
}

/**
 * POST /api/auth/forgot-password
 * Generate a single-use SHA-256 hashed reset token and send recovery link.
 */
export async function forgotPassword(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database is currently unavailable.',
      });
    }

    const { email, portal } = req.body;
    if (!email || !/^\S+@\S+\.\S+$/.test(String(email).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid registered email address.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const query = { email: normalizedEmail };
    if (portal === 'admin' || portal === 'customer') {
      query.role = portal;
    }

    const user = await User.findOne(query);
    if (!user) {
      return res.status(404).json({
        success: false,
        message:
          portal === 'admin'
            ? 'No administrator account found with that email address.'
            : 'No customer account found with that email address.',
      });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresMinutes = env.passwordResetExpiresMinutes;
    const expiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = expiresAt;
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}&portal=${user.role}`;

    const delivery = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      role: user.role,
      resetUrl,
      expiresMinutes,
    });

    res.status(200).json({
      success: true,
      message: delivery.delivered
        ? `Password reset instructions sent to ${maskEmail(user.email)}.`
        : 'Development mode: SMTP not configured. Use the development reset link below.',
      data: {
        emailMasked: maskEmail(user.email),
        expiresMinutes,
        ...(delivery.devMode
          ? {
              devResetFlow: {
                enabled: true,
                resetUrl: delivery.resetUrl,
                token: rawToken,
                portal: user.role,
              },
            }
          : {}),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/verify-reset-token/:token
 * Validate that a password reset token exists and has not expired.
 */
export async function verifyResetToken(req, res, next) {
  try {
    const rawToken = String(req.params.token || '').trim();
    if (!rawToken) {
      return res.status(400).json({
        success: false,
        message: 'Reset token is required.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'This password reset link is invalid or has expired.',
      });
    }

    res.status(200).json({
      success: true,
      data: {
        valid: true,
        role: user.role,
        emailMasked: maskEmail(user.email),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/reset-password
 * Verify reset token, update hashed password, and invalidate the reset token immediately.
 */
export async function resetPassword(req, res, next) {
  try {
    const { token, password, confirmPassword } = req.body;

    if (!token || !password || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Reset token, new password, and confirmation are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match.',
      });
    }

    const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'This password reset link is invalid or has expired.',
      });
    }

    user.password = password;
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpiresAt = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Your password has been reset successfully. You may now sign in.',
      data: {
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/me
 * Return the authenticated user profile hydrated from MongoDB.
 */
export async function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

/**
 * GET /api/auth/customer-overview
 * Protected Customer Portal overview data.
 */
export async function getCustomerOverview(req, res, next) {
  try {
    const dbStatus = await getDatabaseStatus();
    const meta = await PlatformMeta.findOne({ key: 'platform_foundation' }).lean();

    res.status(200).json({
      success: true,
      data: {
        portal: 'Customer Portal',
        user: req.user,
        connectivity: dbStatus,
        foundationVersion: meta?.foundationVersion || '2.0.0-auth',
        upcomingCustomerModules: [
          {
            title: 'Materials Catalog & Specification Browser',
            description:
              'Browse graded cement, TMT steel, aggregates, bricks, and MEP supplies with live unit pricing.',
            status: 'Foundation Ready',
            route: '/customer/products',
          },
          {
            title: 'Shopping Cart & BOQ Quotation Builder',
            description:
              'Add materials to cart or submit site Bill of Quantities for contractor pricing.',
            status: 'Planned Next',
            route: '/customer/quotations',
          },
          {
            title: 'Active Order & Weighbridge Tracking',
            description:
              'Track dispatch status, vehicle numbers, and site delivery challans in real time.',
            status: 'Planned Next',
            route: '/customer/orders',
          },
          {
            title: 'Civil Consultancy & Site Alerts',
            description:
              'Request structural material guidance and review account notifications.',
            status: 'Planned Next',
            route: '/customer/consultancy',
          },
        ],
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/admin-overview
 * Protected Admin Command Center overview and live DB customer/user stats.
 */
export async function getAdminOverview(req, res, next) {
  try {
    const [
      dbStatus,
      totalUsers,
      adminUsers,
      customerUsers,
      activeCustomers,
      inactiveCustomers,
      blockedCustomers,
      meta,
    ] = await Promise.all([
      getDatabaseStatus(),
      User.countDocuments(),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'customer', status: 'Active' }),
      User.countDocuments({ role: 'customer', status: 'Inactive' }),
      User.countDocuments({ role: 'customer', status: 'Blocked' }),
      PlatformMeta.findOne({ key: 'platform_foundation' }).lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        portal: 'Admin Command Center',
        adminUser: req.user,
        connectivity: dbStatus,
        metrics: {
          totalUsers,
          adminUsers,
          customerUsers,
          activeCustomers,
          inactiveCustomers,
          blockedCustomers,
          plannedModulesCount: meta?.plannedModules?.length || 6,
        },
        foundationVersion: meta?.foundationVersion || '2.0.0-auth',
        lastVerifiedAt: meta?.lastVerifiedAt || null,
        upcomingAdminModules: [
          {
            title: 'Customer Control & Access Governance',
            description:
              'Search registered customers, view profiles, activate, deactivate, or block accounts.',
            status: 'Active Module',
            route: '/admin/users',
          },
          {
            title: 'Products, Categories & Stock Yard',
            description:
              'Centralized SKU catalog, category taxonomy, and warehouse reorder thresholds.',
            status: 'Planned Next',
            route: '/admin/products',
          },
          {
            title: 'Orders, Suppliers & Fleet Dispatch',
            description:
              'Approve customer quotations, manage mill procurement, and dispatch site deliveries.',
            status: 'Planned Next',
            route: '/admin/orders',
          },
          {
            title: 'Reports & Platform Settings',
            description:
              'Turnover analytics, GST reporting, and enterprise configuration controls.',
            status: 'Planned Next',
            route: '/admin/reports',
          },
        ],
      },
    });
  } catch (error) {
    next(error);
  }
}
