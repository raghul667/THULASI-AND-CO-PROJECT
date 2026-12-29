import Product, { normalizeProductNameForKey } from '../models/Product.js';
import Category from '../models/Category.js';
import Supplier from '../models/Supplier.js';
import PriceHistory from '../models/PriceHistory.js';
import StockMovement from '../models/StockMovement.js';
import { generateSequenceId } from '../utils/idGenerator.js';
import {
  normalizeProductNameStrict,
  normalizeProductNameLoose,
} from '../utils/productDuplicateAudit.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractNumericTokens(rawName = '') {
  return (normalizeProductNameStrict(rawName).match(/\d+(?:\.\d+)?/g) || []).join('|');
}

/**
 * Guard create & update endpoints against duplicate products by strict normalized name,
 * singular/plural variant match (with matching category/unit/numeric grade), or duplicate SKU.
 */
async function findDuplicateProduct({
  name,
  category,
  unit,
  brand,
  productId,
  excludeMongoId = null,
}) {
  if (productId) {
    const skuMatch = await Product.findOne({
      productId: String(productId).trim().toUpperCase(),
      ...(excludeMongoId ? { _id: { $ne: excludeMongoId } } : {}),
    })
      .select('productId name')
      .lean();
    if (skuMatch) {
      return `Product SKU "${skuMatch.productId}" is already assigned to "${skuMatch.name}".`;
    }
  }

  const strictNorm = normalizeProductNameStrict(name);
  const looseNorm = normalizeProductNameLoose(name);
  const numSig = extractNumericTokens(name);
  const normUnit = String(unit || '').trim().toLowerCase();
  const normBrand = String(brand || 'THULASI Standard').trim().toLowerCase();

  const candidates = await Product.find({
    ...(excludeMongoId ? { _id: { $ne: excludeMongoId } } : {}),
  })
    .select('_id productId name normalizedName brand category unit')
    .lean();

  for (const existing of candidates) {
    const existingStrict = existing.normalizedName || normalizeProductNameForKey(existing.name);
    const sameCategory = String(existing.category) === String(category);
    const sameUnit = String(existing.unit || '').trim().toLowerCase() === normUnit;
    const sameBrand =
      String(existing.brand || 'THULASI Standard').trim().toLowerCase() === normBrand;

    if (existingStrict === strictNorm && (sameCategory || sameBrand)) {
      return `Duplicate product detected: "${existing.name}" (${existing.productId}) already exists.`;
    }

    const existingLoose = normalizeProductNameLoose(existing.name);
    const existingNums = extractNumericTokens(existing.name);
    if (
      looseNorm === existingLoose &&
      numSig === existingNums &&
      sameCategory &&
      sameUnit &&
      sameBrand
    ) {
      return `Duplicate product variation detected: "${existing.name}" (${existing.productId}) already covers this specification and unit.`;
    }
  }

  return null;
}

/**
 * GET /api/admin/products
 */
export async function listProducts(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || 'All').trim();
    const stockStatus = String(req.query.stockStatus || 'All').trim();
    const status = String(req.query.status || 'All').trim();
    const sortBy = String(req.query.sortBy || 'newest').trim();
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { name: regex },
        { brand: regex },
        { productId: regex },
        { description: regex },
      ];
    }
    if (category && category !== 'All') filter.category = category;
    if (stockStatus && stockStatus !== 'All') filter.stockStatus = stockStatus;
    if (status && status !== 'All') filter.status = status;

    const sortMap = {
      newest: { createdAt: -1 },
      price_asc: { sellingPrice: 1 },
      price_desc: { sellingPrice: -1 },
      name_asc: { name: 1 },
    };

    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name categoryId')
        .populate('supplier', 'name companyName supplierId')
        .sort(sortMap[sortBy] || sortMap.newest)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: {
        products,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(Math.ceil(total / limit), 1),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/products/:id
 */
export async function getProductById(req, res, next) {
  try {
    const product = await Product.findById(req.params.id)
      .populate('category', 'name categoryId')
      .populate('supplier', 'name companyName supplierId phone email')
      .lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    const [priceHistory, stockHistory] = await Promise.all([
      PriceHistory.find({ product: product._id }).sort({ createdAt: -1 }).limit(15).lean(),
      StockMovement.find({ product: product._id }).sort({ createdAt: -1 }).limit(15).lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        product,
        priceHistory,
        stockHistory,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/products
 */
export async function createProduct(req, res, next) {
  try {
    const {
      name,
      brand,
      category,
      description,
      unit,
      purchasePrice,
      sellingPrice,
      discount,
      availableQuantity,
      minStockLevel,
      supplier,
      status,
    } = req.body;

    if (!name || !category || !unit || purchasePrice === undefined || sellingPrice === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Product name, category, unit, purchase price, and selling price are required.',
      });
    }

    const categoryDoc = await Category.findById(category);
    if (!categoryDoc) {
      return res.status(400).json({
        success: false,
        message: 'Selected product category does not exist.',
      });
    }

    const duplicateReason = await findDuplicateProduct({
      name,
      category,
      unit,
      brand,
      productId: req.body.productId,
    });
    if (duplicateReason) {
      return res.status(409).json({
        success: false,
        message: duplicateReason,
      });
    }

    if (supplier) {
      const supplierDoc = await Supplier.findById(supplier);
      if (!supplierDoc) {
        return res.status(400).json({
          success: false,
          message: 'Selected supplier does not exist.',
        });
      }
    }

    const productId = await generateSequenceId({
      counterKey: 'productId',
      prefix: 'THC-PRD-',
      model: Product,
      field: 'productId',
    });

    const parsedQty = Math.max(Number(availableQuantity) || 0, 0);
    const parsedMin = Math.max(Number(minStockLevel) || 0, 0);
    const parsedPurchase = Number(purchasePrice);
    const parsedSelling = Number(sellingPrice);
    const parsedDiscount = Math.min(Math.max(Number(discount) || 0, 0), 90);

    const imagePath = req.file
      ? `/uploads/products/${req.file.filename}`
      : String(req.body.image || '').trim();

    const product = await Product.create({
      productId,
      name: String(name).trim(),
      brand: brand ? String(brand).trim() : 'THULASI Standard',
      category,
      description: String(description || '').trim(),
      image: imagePath,
      unit: String(unit).trim(),
      purchasePrice: parsedPurchase,
      sellingPrice: parsedSelling,
      discount: parsedDiscount,
      availableQuantity: parsedQty,
      minStockLevel: parsedMin,
      supplier: supplier || null,
      status: status === 'Inactive' ? 'Inactive' : 'Active',
    });

    if (parsedQty > 0) {
      await StockMovement.create({
        product: product._id,
        productId: product.productId,
        productName: product.name,
        type: 'Add',
        quantityChange: parsedQty,
        previousQuantity: 0,
        newQuantity: parsedQty,
        reason: 'Initial product creation stock',
        referenceType: 'Manual',
        performedBy: req.user._id,
      });
    }

    await PriceHistory.create({
      product: product._id,
      productId: product.productId,
      productName: product.name,
      previousPrice: parsedSelling,
      newPrice: parsedSelling,
      previousDiscount: parsedDiscount,
      newDiscount: parsedDiscount,
      changeType: 'Price Update',
      reason: 'Initial catalog listing price',
      updatedBy: req.user._id,
    });

    const populated = await Product.findById(product._id)
      .populate('category', 'name categoryId')
      .populate('supplier', 'name companyName supplierId');

    res.status(201).json({
      success: true,
      message: `Product "${product.name}" added (${product.productId}).`,
      data: { product: populated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/products/:id
 */
export async function updateProduct(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    const oldSelling = product.sellingPrice;
    const oldDiscount = product.discount;
    const oldQty = product.availableQuantity;

    const {
      name,
      brand,
      category,
      description,
      unit,
      purchasePrice,
      sellingPrice,
      discount,
      availableQuantity,
      minStockLevel,
      supplier,
      status,
    } = req.body;

    const nextName = name !== undefined ? String(name).trim() : product.name;
    const nextBrand = brand !== undefined ? String(brand).trim() || 'THULASI Standard' : product.brand;
    const nextCategory = category !== undefined ? category : product.category;
    const nextUnit = unit !== undefined ? String(unit).trim() : product.unit;

    if (category !== undefined) {
      const exists = await Category.exists({ _id: category });
      if (!exists) {
        return res.status(400).json({ success: false, message: 'Invalid category ID.' });
      }
    }

    const updateDupReason = await findDuplicateProduct({
      name: nextName,
      category: nextCategory,
      unit: nextUnit,
      brand: nextBrand,
      excludeMongoId: product._id,
    });
    if (updateDupReason) {
      return res.status(409).json({
        success: false,
        message: updateDupReason,
      });
    }

    if (name !== undefined) product.name = nextName;
    if (brand !== undefined) product.brand = nextBrand;
    if (category !== undefined) product.category = nextCategory;
    if (description !== undefined) product.description = String(description).trim();
    if (unit !== undefined) product.unit = nextUnit;
    if (purchasePrice !== undefined) product.purchasePrice = Number(purchasePrice);
    if (sellingPrice !== undefined) {
      const nextPrice = Number(sellingPrice);
      if (nextPrice !== oldSelling) {
        product.previousPrice = oldSelling;
      }
      product.sellingPrice = nextPrice;
    }
    if (discount !== undefined) {
      product.discount = Math.min(Math.max(Number(discount) || 0, 0), 90);
    }
    if (availableQuantity !== undefined) {
      const nextQty = Number(availableQuantity);
      if (nextQty < 0) {
        return res.status(400).json({
          success: false,
          message: 'Available quantity cannot be negative.',
        });
      }
      product.availableQuantity = nextQty;
    }
    if (minStockLevel !== undefined) {
      product.minStockLevel = Math.max(Number(minStockLevel) || 0, 0);
    }
    if (supplier !== undefined) {
      product.supplier = supplier || null;
    }
    if (status === 'Active' || status === 'Inactive') {
      product.status = status;
    }

    if (req.file) {
      product.image = `/uploads/products/${req.file.filename}`;
    } else if (req.body.image !== undefined) {
      product.image = String(req.body.image).trim();
    }

    await product.save();

    if (product.sellingPrice !== oldSelling || product.discount !== oldDiscount) {
      await PriceHistory.create({
        product: product._id,
        productId: product.productId,
        productName: product.name,
        previousPrice: oldSelling,
        newPrice: product.sellingPrice,
        previousDiscount: oldDiscount,
        newDiscount: product.discount,
        changeType: product.sellingPrice !== oldSelling ? 'Price Update' : 'Discount Update',
        reason: 'Updated via Product Management',
        updatedBy: req.user._id,
      });
    }

    if (product.availableQuantity !== oldQty) {
      await StockMovement.create({
        product: product._id,
        productId: product.productId,
        productName: product.name,
        type: 'Set',
        quantityChange: product.availableQuantity - oldQty,
        previousQuantity: oldQty,
        newQuantity: product.availableQuantity,
        reason: 'Adjusted via Product edit',
        referenceType: 'Manual',
        performedBy: req.user._id,
      });
    }

    const populated = await Product.findById(product._id)
      .populate('category', 'name categoryId')
      .populate('supplier', 'name companyName supplierId');

    res.status(200).json({
      success: true,
      message: `Product "${product.name}" updated.`,
      data: { product: populated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/admin/products/:id
 */
export async function deleteProduct(req, res, next) {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    res.status(200).json({
      success: true,
      message: `Deleted product "${product.name}" (${product.productId}).`,
    });
  } catch (error) {
    next(error);
  }
}
