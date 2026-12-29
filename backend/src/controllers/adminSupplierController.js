import Supplier from '../models/Supplier.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import { generateSequenceId } from '../utils/idGenerator.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/suppliers
 */
export async function listSuppliers(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'All').trim();

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { supplierId: regex },
        { name: regex },
        { companyName: regex },
        { email: regex },
        { city: regex },
      ];
    }
    if (status && status !== 'All') filter.status = status;

    const [suppliers, productCounts] = await Promise.all([
      Supplier.find(filter)
        .populate('suppliedCategories', 'name categoryId')
        .sort({ createdAt: -1 })
        .lean(),
      Product.aggregate([
        { $match: { supplier: { $ne: null } } },
        { $group: { _id: '$supplier', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map(productCounts.map((item) => [String(item._id), item.count]));
    const enriched = suppliers.map((s) => ({
      ...s,
      suppliedProductsCount: countMap.get(String(s._id)) || 0,
    }));

    res.status(200).json({
      success: true,
      data: { suppliers: enriched },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/suppliers/:id
 */
export async function getSupplierById(req, res, next) {
  try {
    const supplier = await Supplier.findById(req.params.id)
      .populate('suppliedCategories', 'name categoryId')
      .lean();

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found.',
      });
    }

    const suppliedProducts = await Product.find({ supplier: supplier._id })
      .populate('category', 'name')
      .lean();

    const productIds = suppliedProducts.map((p) => p._id);
    const supplierHistory = productIds.length
      ? await StockMovement.find({ product: { $in: productIds } })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean()
      : [];

    res.status(200).json({
      success: true,
      data: {
        supplier,
        suppliedProducts,
        supplierHistory,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/suppliers
 */
export async function createSupplier(req, res, next) {
  try {
    const {
      name,
      companyName,
      email,
      phone,
      address,
      city,
      pincode,
      suppliedCategories,
      status,
      notes,
    } = req.body;

    if (!name || !companyName || !email || !phone || !address || !city || !pincode) {
      return res.status(400).json({
        success: false,
        message: 'All supplier contact and address fields are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingEmail = await Supplier.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'A supplier with this email already exists.',
      });
    }

    const supplierId = await generateSequenceId({
      counterKey: 'supplierId',
      prefix: 'THC-SUP-',
      model: Supplier,
      field: 'supplierId',
    });

    const supplier = await Supplier.create({
      supplierId,
      name: String(name).trim(),
      companyName: String(companyName).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      address: String(address).trim(),
      city: String(city).trim(),
      pincode: String(pincode).trim(),
      suppliedCategories: Array.isArray(suppliedCategories) ? suppliedCategories : [],
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      notes: String(notes || '').trim(),
    });

    const populated = await Supplier.findById(supplier._id).populate(
      'suppliedCategories',
      'name categoryId'
    );

    res.status(201).json({
      success: true,
      message: `Supplier "${supplier.companyName}" registered (${supplier.supplierId}).`,
      data: { supplier: populated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/suppliers/:id
 */
export async function updateSupplier(req, res, next) {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found.',
      });
    }

    const {
      name,
      companyName,
      email,
      phone,
      address,
      city,
      pincode,
      suppliedCategories,
      status,
      notes,
    } = req.body;

    if (email !== undefined) {
      const normalized = String(email).trim().toLowerCase();
      const duplicate = await Supplier.findOne({ email: normalized, _id: { $ne: supplier._id } });
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: 'Another supplier already uses this email.',
        });
      }
      supplier.email = normalized;
    }

    if (name !== undefined) supplier.name = String(name).trim();
    if (companyName !== undefined) supplier.companyName = String(companyName).trim();
    if (phone !== undefined) supplier.phone = String(phone).trim();
    if (address !== undefined) supplier.address = String(address).trim();
    if (city !== undefined) supplier.city = String(city).trim();
    if (pincode !== undefined) supplier.pincode = String(pincode).trim();
    if (Array.isArray(suppliedCategories)) supplier.suppliedCategories = suppliedCategories;
    if (status === 'Active' || status === 'Inactive') supplier.status = status;
    if (notes !== undefined) supplier.notes = String(notes).trim();

    await supplier.save();

    const populated = await Supplier.findById(supplier._id).populate(
      'suppliedCategories',
      'name categoryId'
    );

    res.status(200).json({
      success: true,
      message: `Supplier "${supplier.companyName}" updated.`,
      data: { supplier: populated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/suppliers/:id/products
 * Associate selected products with this supplier.
 */
export async function associateSupplierProducts(req, res, next) {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found.',
      });
    }

    const productIds = Array.isArray(req.body.productIds) ? req.body.productIds : [];

    // Unassign products previously mapped to this supplier that are no longer selected
    await Product.updateMany(
      { supplier: supplier._id, _id: { $nin: productIds } },
      { $set: { supplier: null } }
    );

    if (productIds.length > 0) {
      await Product.updateMany(
        { _id: { $in: productIds } },
        { $set: { supplier: supplier._id } }
      );
    }

    res.status(200).json({
      success: true,
      message: `Associated ${productIds.length} product(s) with ${supplier.companyName}.`,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/suppliers/:id
 */
export async function deleteSupplier(req, res, next) {
  try {
    const supplier = await Supplier.findByIdAndDelete(req.params.id);
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found.',
      });
    }

    await Product.updateMany({ supplier: supplier._id }, { $set: { supplier: null } });

    res.status(200).json({
      success: true,
      message: `Deleted supplier "${supplier.companyName}".`,
    });
  } catch (error) {
    next(error);
  }
}
