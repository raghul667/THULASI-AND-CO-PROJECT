import Product, { computeStockStatus } from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/stock
 */
export async function listStock(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const stockStatus = String(req.query.stockStatus || 'All').trim();

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { productId: regex }];
    }
    if (stockStatus && stockStatus !== 'All') {
      filter.stockStatus = stockStatus;
    }

    const [products, inStockCount, lowStockCount, outOfStockCount] = await Promise.all([
      Product.find(filter)
        .populate('category', 'name')
        .sort({ availableQuantity: 1, name: 1 })
        .lean(),
      Product.countDocuments({ stockStatus: 'In Stock' }),
      Product.countDocuments({ stockStatus: 'Low Stock' }),
      Product.countDocuments({ stockStatus: 'Out of Stock' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        products,
        counts: {
          total: inStockCount + lowStockCount + outOfStockCount,
          inStock: inStockCount,
          lowStock: lowStockCount,
          outOfStock: outOfStockCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/stock/:id/adjust
 * Atomic stock adjustment preventing negative inventory and logging StockMovement.
 */
export async function adjustStock(req, res, next) {
  try {
    const { type, quantity, reason, minStockLevel } = req.body;
    const validTypes = ['Add', 'Reduce', 'Set'];

    if (!validTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Adjustment type must be Add, Reduce, or Set.',
      });
    }

    const parsedQty = Number(quantity);
    if (Number.isNaN(parsedQty) || parsedQty < 0 || (type !== 'Set' && parsedQty <= 0)) {
      return res.status(400).json({
        success: false,
        message:
          type === 'Set'
            ? 'Stock quantity must be a non-negative number.'
            : 'Adjustment quantity must be greater than zero.',
      });
    }

    if (!reason || !String(reason).trim()) {
      return res.status(400).json({
        success: false,
        message: 'A reason is required for every stock adjustment.',
      });
    }

    const existing = await Product.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    const nextMinLevel =
      minStockLevel !== undefined && minStockLevel !== ''
        ? Math.max(Number(minStockLevel) || 0, 0)
        : existing.minStockLevel;

    const previousQty = existing.availableQuantity;
    let updatedProduct = null;

    if (type === 'Add') {
      updatedProduct = await Product.findOneAndUpdate(
        { _id: existing._id },
        {
          $inc: { availableQuantity: parsedQty },
          $set: { minStockLevel: nextMinLevel },
        },
        { new: true }
      );
    } else if (type === 'Reduce') {
      updatedProduct = await Product.findOneAndUpdate(
        { _id: existing._id, availableQuantity: { $gte: parsedQty } },
        {
          $inc: { availableQuantity: -parsedQty },
          $set: { minStockLevel: nextMinLevel },
        },
        { new: true }
      );

      if (!updatedProduct) {
        return res.status(400).json({
          success: false,
          message: `Cannot reduce ${parsedQty} units. Only ${existing.availableQuantity} units are available.`,
        });
      }
    } else {
      updatedProduct = await Product.findOneAndUpdate(
        { _id: existing._id },
        {
          $set: {
            availableQuantity: parsedQty,
            minStockLevel: nextMinLevel,
          },
        },
        { new: true }
      );
    }

    const computedStatus = computeStockStatus(
      updatedProduct.availableQuantity,
      updatedProduct.minStockLevel
    );
    if (updatedProduct.stockStatus !== computedStatus) {
      updatedProduct.stockStatus = computedStatus;
      await updatedProduct.save();
    }

    const delta = updatedProduct.availableQuantity - previousQty;

    await StockMovement.create({
      product: updatedProduct._id,
      productId: updatedProduct.productId,
      productName: updatedProduct.name,
      type,
      quantityChange: delta,
      previousQuantity: previousQty,
      newQuantity: updatedProduct.availableQuantity,
      reason: String(reason).trim(),
      referenceType: 'Manual',
      performedBy: req.user._id,
    });

    res.status(200).json({
      success: true,
      message: `Stock updated for ${updatedProduct.name}: ${previousQty} → ${updatedProduct.availableQuantity} (${computedStatus}).`,
      data: { product: updatedProduct },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/stock/history
 */
export async function getStockHistory(req, res, next) {
  try {
    const productId = String(req.query.productId || '').trim();
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 200);

    const filter = productId ? { productId: productId.toUpperCase() } : {};

    const movements = await StockMovement.find(filter)
      .populate('performedBy', 'name adminId')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.status(200).json({
      success: true,
      data: { movements },
    });
  } catch (error) {
    next(error);
  }
}
