import Product from '../models/Product.js';
import PriceHistory from '../models/PriceHistory.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/admin/pricing
 */
export async function listPricing(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || 'All').trim();
    const filterMode = String(req.query.offerFilter || 'All').trim();

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { productId: regex }];
    }
    if (category && category !== 'All') filter.category = category;

    const now = new Date();
    if (filterMode === 'Active Offers') {
      filter.$or = [
        { discount: { $gt: 0 } },
        { 'scheduledOffer.isActive': true, 'scheduledOffer.endDate': { $gte: now } },
      ];
    } else if (filterMode === 'Expired Offers') {
      filter['scheduledOffer.isActive'] = true;
      filter['scheduledOffer.endDate'] = { $lt: now };
    }

    const products = await Product.find(filter)
      .populate('category', 'name')
      .sort({ updatedAt: -1 })
      .lean();

    const formatted = products.map((p) => {
      const offer = p.scheduledOffer || {};
      const isOfferExpired = Boolean(offer.isActive && offer.endDate && new Date(offer.endDate) < now);
      const isOfferLive = Boolean(
        offer.isActive &&
          (!offer.startDate || new Date(offer.startDate) <= now) &&
          (!offer.endDate || new Date(offer.endDate) >= now)
      );
      const effectiveDiscount = isOfferLive ? Math.max(p.discount || 0, offer.discountPercent || 0) : p.discount || 0;
      const effectiveSellingPrice = Math.round(p.sellingPrice * (1 - effectiveDiscount / 100) * 100) / 100;

      return {
        ...p,
        isOfferExpired,
        isOfferLive,
        effectiveDiscount,
        effectiveSellingPrice,
      };
    });

    res.status(200).json({
      success: true,
      data: {
        products: formatted,
        expiredOffersCount: formatted.filter((x) => x.isOfferExpired).length,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/pricing/:id
 * Update selling price, base discount, and optional scheduled promotional offer.
 */
export async function updateProductPrice(req, res, next) {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found.',
      });
    }

    const oldPrice = product.sellingPrice;
    const oldDiscount = product.discount;

    const { sellingPrice, discount, scheduledOffer, reason } = req.body;

    if (sellingPrice !== undefined) {
      const parsed = Number(sellingPrice);
      if (Number.isNaN(parsed) || parsed < 0) {
        return res.status(400).json({
          success: false,
          message: 'Selling price must be a non-negative number.',
        });
      }
      if (parsed !== oldPrice) {
        product.previousPrice = oldPrice;
      }
      product.sellingPrice = parsed;
    }

    if (discount !== undefined) {
      const parsedDisc = Number(discount);
      if (Number.isNaN(parsedDisc) || parsedDisc < 0 || parsedDisc > 90) {
        return res.status(400).json({
          success: false,
          message: 'Discount percentage must be between 0 and 90.',
        });
      }
      product.discount = parsedDisc;
    }

    let changeType =
      product.sellingPrice !== oldPrice ? 'Price Update' : 'Discount Update';

    if (scheduledOffer && scheduledOffer.isActive) {
      product.scheduledOffer = {
        label: String(scheduledOffer.label || 'Promotional Offer').trim(),
        discountPercent: Math.min(Math.max(Number(scheduledOffer.discountPercent) || 0, 0), 90),
        startDate: scheduledOffer.startDate ? new Date(scheduledOffer.startDate) : new Date(),
        endDate: scheduledOffer.endDate ? new Date(scheduledOffer.endDate) : null,
        isActive: true,
      };
      changeType = 'Offer Scheduled';
    } else if (scheduledOffer && scheduledOffer.isActive === false) {
      product.scheduledOffer = {
        label: '',
        discountPercent: 0,
        startDate: null,
        endDate: null,
        isActive: false,
      };
    }

    await product.save();

    await PriceHistory.create({
      product: product._id,
      productId: product.productId,
      productName: product.name,
      previousPrice: oldPrice,
      newPrice: product.sellingPrice,
      previousDiscount: oldDiscount,
      newDiscount: product.discount,
      changeType,
      reason: String(reason || 'Admin price/offer update').trim(),
      updatedBy: req.user._id,
    });

    const populated = await Product.findById(product._id).populate('category', 'name');

    res.status(200).json({
      success: true,
      message: `Updated pricing for ${product.name}.`,
      data: { product: populated },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/pricing/remove-expired
 * Deactivate all expired scheduled offers and record PriceHistory audit entries.
 */
export async function removeExpiredOffers(req, res, next) {
  try {
    const now = new Date();
    const expiredProducts = await Product.find({
      'scheduledOffer.isActive': true,
      'scheduledOffer.endDate': { $lt: now },
    });

    if (expiredProducts.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No expired offers found.',
        data: { removedCount: 0 },
      });
    }

    for (const product of expiredProducts) {
      const prevDiscount = product.scheduledOffer?.discountPercent || product.discount;
      product.scheduledOffer = {
        label: '',
        discountPercent: 0,
        startDate: null,
        endDate: null,
        isActive: false,
      };
      await product.save();

      await PriceHistory.create({
        product: product._id,
        productId: product.productId,
        productName: product.name,
        previousPrice: product.sellingPrice,
        newPrice: product.sellingPrice,
        previousDiscount: prevDiscount,
        newDiscount: product.discount,
        changeType: 'Expired Offer Removed',
        reason: 'Scheduled offer end date expired',
        updatedBy: req.user._id,
      });
    }

    res.status(200).json({
      success: true,
      message: `Removed ${expiredProducts.length} expired promotional offer(s).`,
      data: { removedCount: expiredProducts.length },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/pricing/history
 */
export async function getPriceHistory(req, res, next) {
  try {
    const productId = String(req.query.productId || '').trim();
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 40, 1), 200);

    const filter = productId ? { productId: productId.toUpperCase() } : {};

    const history = await PriceHistory.find(filter)
      .populate('updatedBy', 'name adminId')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.status(200).json({
      success: true,
      data: { history },
    });
  } catch (error) {
    next(error);
  }
}
