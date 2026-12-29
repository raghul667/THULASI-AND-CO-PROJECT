import mongoose from 'mongoose';
import User, { ACCOUNT_STATUSES } from '../models/User.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeMobile(rawPhone = '') {
  return String(rawPhone).replace(/[\s()-]/g, '').trim();
}

/**
 * Safely query optional future collections (orders / enquiries) for a customer
 * without failing when those business modules have not yet populated documents.
 */
async function fetchCustomerActivityHistory(customerObjectId) {
  const db = mongoose.connection.db;
  if (!db) {
    return { orderHistory: [], enquiryHistory: [] };
  }

  const collections = await db.listCollections().toArray();
  const names = new Set(collections.map((c) => c.name));

  let orderHistory = [];
  if (names.has('orders')) {
    orderHistory = await db
      .collection('orders')
      .find({ $or: [{ customer: customerObjectId }, { user: customerObjectId }] })
      .sort({ createdAt: -1 })
      .limit(25)
      .toArray();
  }

  let enquiryHistory = [];
  if (names.has('enquiries')) {
    enquiryHistory = await db
      .collection('enquiries')
      .find({ $or: [{ customer: customerObjectId }, { user: customerObjectId }] })
      .sort({ createdAt: -1 })
      .limit(25)
      .toArray();
  } else if (names.has('quotations')) {
    enquiryHistory = await db
      .collection('quotations')
      .find({ $or: [{ customer: customerObjectId }, { user: customerObjectId }] })
      .sort({ createdAt: -1 })
      .limit(25)
      .toArray();
  }

  return { orderHistory, enquiryHistory };
}

/**
 * GET /api/admin/customers
 * List and search registered customer accounts with status counts.
 */
export async function listCustomers(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const statusFilter = String(req.query.status || 'All').trim();
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);

    const filter = { role: 'customer' };

    if (search) {
      const safeRegex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { customerId: safeRegex },
        { name: safeRegex },
        { email: safeRegex },
        { phone: safeRegex },
      ];
    }

    if (statusFilter && statusFilter !== 'All' && ACCOUNT_STATUSES.includes(statusFilter)) {
      filter.status = statusFilter;
    }

    const [customers, filteredTotal, total, active, inactive, blocked] = await Promise.all([
      User.find(filter)
        .select('-password -resetPasswordTokenHash -resetPasswordExpiresAt')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'customer', status: 'Active' }),
      User.countDocuments({ role: 'customer', status: 'Inactive' }),
      User.countDocuments({ role: 'customer', status: 'Blocked' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        customers,
        pagination: {
          page,
          limit,
          total: filteredTotal,
          totalPages: Math.max(Math.ceil(filteredTotal / limit), 1),
        },
        counts: {
          total,
          active,
          inactive,
          blocked,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/customers/:id
 * Fetch complete customer profile (never password), order history, and enquiry history.
 */
export async function getCustomerById(req, res, next) {
  try {
    const customer = await User.findOne({ _id: req.params.id, role: 'customer' }).select(
      '-password -resetPasswordTokenHash -resetPasswordExpiresAt'
    );

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer record not found.',
      });
    }

    const { orderHistory, enquiryHistory } = await fetchCustomerActivityHistory(customer._id);

    res.status(200).json({
      success: true,
      data: {
        customer,
        orderHistory,
        enquiryHistory,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/customers/:id
 * Edit customer profile information. Role escalation and password edits are strictly prohibited.
 */
export async function updateCustomerInfo(req, res, next) {
  try {
    if (req.body.role && req.body.role !== 'customer') {
      return res.status(403).json({
        success: false,
        message: 'Customer roles cannot be escalated to administrator via customer management.',
      });
    }

    const customer = await User.findOne({ _id: req.params.id, role: 'customer' });
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
      });
    }

    const { name, email, phone, companyName, address, city, state, pincode } = req.body;

    if (name !== undefined) {
      if (String(name).trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Customer name must be at least 2 characters.',
        });
      }
      customer.name = String(name).trim();
    }

    if (email !== undefined) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid email address.',
        });
      }
      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: customer._id },
      });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'Another account already uses this email address.',
        });
      }
      customer.email = normalizedEmail;
    }

    if (phone !== undefined) customer.phone = normalizeMobile(phone);
    if (companyName !== undefined) customer.companyName = String(companyName).trim();
    if (address !== undefined) customer.address = String(address).trim();
    if (city !== undefined) customer.city = String(city).trim();
    if (state !== undefined) customer.state = String(state).trim();
    if (pincode !== undefined) {
      if (pincode && !/^\d{6}$/.test(String(pincode).trim())) {
        return res.status(400).json({
          success: false,
          message: 'Pincode must be a valid 6-digit postal code.',
        });
      }
      customer.pincode = String(pincode).trim();
    }

    await customer.save();

    res.status(200).json({
      success: true,
      message: `Updated profile for ${customer.customerId || customer.name}.`,
      data: {
        customer: customer.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/customers/:id/status
 * Activate, Deactivate, or Block a customer account.
 */
export async function updateCustomerStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!ACCOUNT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${ACCOUNT_STATUSES.join(', ')}.`,
      });
    }

    const customer = await User.findOne({ _id: req.params.id, role: 'customer' });
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
      });
    }

    customer.status = status;
    customer.isActive = status === 'Active';
    await customer.save();

    res.status(200).json({
      success: true,
      message: `Customer ${customer.customerId || customer.name} status set to ${status}.`,
      data: {
        customer: customer.toJSON(),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/customers/:id
 * Delete a customer account (admins cannot be deleted via this endpoint).
 */
export async function deleteCustomer(req, res, next) {
  try {
    const customer = await User.findOneAndDelete({
      _id: req.params.id,
      role: 'customer',
    });

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: `Deleted customer account ${customer.customerId || customer.email}.`,
    });
  } catch (error) {
    next(error);
  }
}
