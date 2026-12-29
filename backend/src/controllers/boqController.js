import BOQ from '../models/BOQ.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Quotation from '../models/Quotation.js';
import Notification from '../models/Notification.js';
import CompanySetting from '../models/CompanySetting.js';
import { generateSequenceId } from '../utils/idGenerator.js';
import {
  VALID_BOQ_STATUSES,
  calculateServerBoq,
  enrichProductWithLiveOffer,
  getMergedEstimationConfig,
  validateProjectDetails,
} from '../utils/estimationEngine.js';

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function loadCalculationContext() {
  let companySettings = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
  if (!companySettings) {
    companySettings = await CompanySetting.create({ key: 'thulasy_settings' });
  }

  const [categories, liveProducts] = await Promise.all([
    Category.find({ status: 'Active' }).sort({ name: 1 }).lean(),
    Product.find({ status: 'Active' }).populate('category', 'name categoryId').lean(),
  ]);

  return { companySettings, categories, liveProducts };
}

function validateItemOverrides(items) {
  if (items === undefined || items === null) return { valid: true, normalized: [] };
  if (!Array.isArray(items)) {
    return { valid: false, message: 'Material item overrides must be an array.' };
  }

  const normalized = [];
  for (const row of items) {
    if (!row || !row.materialKey) continue;
    if (
      row.manualQuantity !== undefined &&
      row.manualQuantity !== null &&
      row.manualQuantity !== ''
    ) {
      const q = Number(row.manualQuantity);
      if (!Number.isFinite(q) || q < 0 || q > 10000000) {
        return {
          valid: false,
          message: `Invalid manual quantity for ${row.materialKey}. Must be 0 or greater.`,
        };
      }
    }
    normalized.push({
      materialKey: String(row.materialKey),
      selectedProductId: row.selectedProductId || null,
      manualQuantity: row.manualQuantity,
    });
  }
  return { valid: true, normalized };
}

function stripAlternativesForStorage(computedItems = []) {
  return computedItems.map(({ alternatives: _alt, ...stored }) => stored);
}

/**
 * GET /api/customer/boq/config
 * Return admin-configured estimation assumptions + active products for customer UI.
 */
export async function getEstimationMeta(_req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const { companySettings, categories, liveProducts } = await loadCalculationContext();
    const now = new Date();

    res.status(200).json({
      success: true,
      data: {
        estimationConfig: getMergedEstimationConfig(companySettings),
        company: {
          companyName: companySettings.companyName,
          ownerName: companySettings.ownerName || 'V. K. Karthik',
          subtitle: companySettings.subtitle,
          logoUrl: companySettings.logoUrl,
          contactEmail: companySettings.contactEmail,
          contactPhone: companySettings.contactPhone,
          gstNumber: companySettings.gstNumber,
          address: companySettings.address,
          city: companySettings.city,
          state: companySettings.state,
          pincode: companySettings.pincode,
        },
        categories,
        products: liveProducts.map((p) => enrichProductWithLiveOffer(p, now)),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/boq/calculate
 * Server-validated real-time estimation & BOQ calculation (no database write).
 */
export async function calculateCustomerBoq(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const projectCheck = validateProjectDetails(req.body.projectDetails || req.body);
    if (!projectCheck.valid) {
      return res.status(400).json({
        success: false,
        message: projectCheck.errors[0],
        errors: projectCheck.errors,
      });
    }

    const overrideCheck = validateItemOverrides(req.body.items);
    if (!overrideCheck.valid) {
      return res.status(400).json({
        success: false,
        message: overrideCheck.message,
      });
    }

    const { companySettings, categories, liveProducts } = await loadCalculationContext();
    const boqPreview = calculateServerBoq({
      projectDetails: projectCheck.cleaned,
      companySettings,
      itemOverrides: overrideCheck.normalized,
      liveProducts,
      categories,
    });

    res.status(200).json({
      success: true,
      data: {
        boq: boqPreview,
        company: {
          companyName: companySettings.companyName,
          ownerName: companySettings.ownerName || 'V. K. Karthik',
          subtitle: companySettings.subtitle,
          logoUrl: companySettings.logoUrl,
          contactEmail: companySettings.contactEmail,
          contactPhone: companySettings.contactPhone,
          gstNumber: companySettings.gstNumber,
          address: companySettings.address,
          city: companySettings.city,
          state: companySettings.state,
          pincode: companySettings.pincode,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/boqs
 * List ONLY the logged-in customer's saved BOQs (historical price snapshots intact).
 */
export async function getMyBoqs(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const boqs = await BOQ.find({ customer: req.user._id })
      .populate('convertedQuotation', 'quotationId status totalAmount validUntil')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: { boqs },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/boqs/:id
 * Fetch single saved BOQ owned by the authenticated customer.
 */
export async function getMyBoqById(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const boq = await BOQ.findById(req.params.id)
      .populate('convertedQuotation', 'quotationId status totalAmount validUntil')
      .lean();

    if (!boq) {
      return res.status(404).json({ success: false, message: 'BOQ not found.' });
    }

    if (String(boq.customer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own BOQs.',
      });
    }

    res.status(200).json({
      success: true,
      data: { boq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/boqs
 * Calculate all prices/totals strictly on backend from live MongoDB products and save BOQ.
 */
export async function saveCustomerBoq(req, res, next) {
  try {
    const projectCheck = validateProjectDetails(req.body.projectDetails || req.body);
    if (!projectCheck.valid) {
      return res.status(400).json({
        success: false,
        message: projectCheck.errors[0],
        errors: projectCheck.errors,
      });
    }

    const overrideCheck = validateItemOverrides(req.body.items);
    if (!overrideCheck.valid) {
      return res.status(400).json({
        success: false,
        message: overrideCheck.message,
      });
    }

    const submitForQuotation = Boolean(req.body.submitForQuotation);
    const { companySettings, categories, liveProducts } = await loadCalculationContext();

    const calculated = calculateServerBoq({
      projectDetails: projectCheck.cleaned,
      companySettings,
      itemOverrides: overrideCheck.normalized,
      liveProducts,
      categories,
    });

    const boqId = await generateSequenceId({
      counterKey: 'boqId',
      prefix: 'THC-BOQ-',
      model: BOQ,
      field: 'boqId',
    });

    const boq = await BOQ.create({
      boqId,
      customer: req.user._id,
      customerId: req.user.customerId || '',
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerPhone: req.user.phone || '',
      projectDetails: calculated.projectDetails,
      items: stripAlternativesForStorage(calculated.items),
      subtotal: calculated.subtotal,
      deliveryCharges: calculated.deliveryCharges,
      taxPercent: calculated.taxPercent,
      taxAmount: calculated.taxAmount,
      grandTotal: calculated.grandTotal,
      assumptionsSnapshot: calculated.assumptionsSnapshot,
      disclaimer: calculated.disclaimer,
      customerNotes: String(req.body.customerNotes || '').trim(),
      status: submitForQuotation ? 'Submitted' : 'Draft',
      quotationRequestedAt: submitForQuotation ? new Date() : null,
    });

    if (submitForQuotation) {
      await Notification.create({
        recipient: req.user._id,
        recipientRole: 'customer',
        title: `BOQ ${boq.boqId} Submitted for Quotation`,
        message: `Your project BOQ "${boq.projectDetails.projectName}" has been submitted for admin review and formal quotation.`,
        type: 'Quotation',
        referenceId: boq.boqId,
      });
    }

    res.status(201).json({
      success: true,
      message: submitForQuotation
        ? `BOQ ${boq.boqId} saved and submitted for quotation.`
        : `BOQ ${boq.boqId} saved to your account.`,
      data: { boq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/customer/boqs/:id
 * Update customer's own Draft/Submitted BOQ while preserving historical unit prices unless refreshPrices=true.
 */
export async function updateCustomerBoq(req, res, next) {
  try {
    const boq = await BOQ.findById(req.params.id);
    if (!boq) {
      return res.status(404).json({ success: false, message: 'BOQ not found.' });
    }

    if (String(boq.customer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You cannot modify another customer’s BOQ.',
      });
    }

    if (['Quotation Sent', 'Accepted', 'Rejected'].includes(boq.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot edit BOQ in "${boq.status}" status.`,
      });
    }

    const refreshPrices = Boolean(req.body.refreshPrices);
    const submitForQuotation = Boolean(req.body.submitForQuotation);

    if (req.body.customerNotes !== undefined) {
      boq.customerNotes = String(req.body.customerNotes).trim();
    }

    if (refreshPrices || req.body.projectDetails) {
      const projectCheck = validateProjectDetails(
        req.body.projectDetails || boq.projectDetails.toObject()
      );
      if (!projectCheck.valid) {
        return res.status(400).json({
          success: false,
          message: projectCheck.errors[0],
          errors: projectCheck.errors,
        });
      }

      const overrideCheck = validateItemOverrides(
        req.body.items ||
          boq.items.map((i) => ({
            materialKey: i.materialKey,
            selectedProductId: i.product,
            manualQuantity: i.requiredQuantity,
          }))
      );
      if (!overrideCheck.valid) {
        return res.status(400).json({ success: false, message: overrideCheck.message });
      }

      if (refreshPrices) {
        const { companySettings, categories, liveProducts } = await loadCalculationContext();
        const recalculated = calculateServerBoq({
          projectDetails: projectCheck.cleaned,
          companySettings,
          itemOverrides: overrideCheck.normalized,
          liveProducts,
          categories,
        });
        boq.projectDetails = recalculated.projectDetails;
        boq.items = stripAlternativesForStorage(recalculated.items);
        boq.subtotal = recalculated.subtotal;
        boq.deliveryCharges = recalculated.deliveryCharges;
        boq.taxPercent = recalculated.taxPercent;
        boq.taxAmount = recalculated.taxAmount;
        boq.grandTotal = recalculated.grandTotal;
        boq.assumptionsSnapshot = recalculated.assumptionsSnapshot;
        boq.disclaimer = recalculated.disclaimer;
      } else {
        // Keep historical recorded unit prices intact while updating manual quantities
        const overrideMap = new Map(
          overrideCheck.normalized.map((o) => [String(o.materialKey), o])
        );
        boq.items = boq.items.map((item) => {
          const obj = item.toObject();
          const ov = overrideMap.get(obj.materialKey);
          if (
            ov &&
            ov.manualQuantity !== undefined &&
            ov.manualQuantity !== null &&
            ov.manualQuantity !== ''
          ) {
            const qty = Math.round(Number(ov.manualQuantity));
            obj.requiredQuantity = qty;
            obj.isQuantityEdited = qty !== obj.recommendedQuantity;
            obj.lineTotal = obj.product ? Math.round(qty * obj.unitPrice * 100) / 100 : 0;
          }
          return obj;
        });

        const cfg = boq.assumptionsSnapshot?.chargesAndTax || {};
        const threshold = Number(cfg.freeDeliveryThreshold ?? 15000);
        const stdCharge = Number(cfg.standardDeliveryCharge ?? 450);
        const pct = Number(boq.taxPercent ?? 0);

        boq.subtotal = Math.round(boq.items.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
        boq.deliveryCharges = boq.subtotal > 0 && boq.subtotal < threshold ? stdCharge : 0;
        boq.taxAmount = Math.round(((boq.subtotal + boq.deliveryCharges) * pct) / 100 * 100) / 100;
        boq.grandTotal =
          Math.round((boq.subtotal + boq.deliveryCharges + boq.taxAmount) * 100) / 100;
      }
    } else if (Array.isArray(req.body.items)) {
      const overrideCheck = validateItemOverrides(req.body.items);
      if (!overrideCheck.valid) {
        return res.status(400).json({ success: false, message: overrideCheck.message });
      }
      const overrideMap = new Map(
        overrideCheck.normalized.map((o) => [String(o.materialKey), o])
      );
      boq.items = boq.items.map((item) => {
        const obj = item.toObject();
        const ov = overrideMap.get(obj.materialKey);
        if (
          ov &&
          ov.manualQuantity !== undefined &&
          ov.manualQuantity !== null &&
          ov.manualQuantity !== ''
        ) {
          const qty = Math.round(Number(ov.manualQuantity));
          obj.requiredQuantity = qty;
          obj.isQuantityEdited = qty !== obj.recommendedQuantity;
          obj.lineTotal = obj.product ? Math.round(qty * obj.unitPrice * 100) / 100 : 0;
        }
        return obj;
      });
      const cfg = boq.assumptionsSnapshot?.chargesAndTax || {};
      const threshold = Number(cfg.freeDeliveryThreshold ?? 15000);
      const stdCharge = Number(cfg.standardDeliveryCharge ?? 450);
      const pct = Number(boq.taxPercent ?? 0);

      boq.subtotal = Math.round(boq.items.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
      boq.deliveryCharges = boq.subtotal > 0 && boq.subtotal < threshold ? stdCharge : 0;
      boq.taxAmount = Math.round(((boq.subtotal + boq.deliveryCharges) * pct) / 100 * 100) / 100;
      boq.grandTotal =
        Math.round((boq.subtotal + boq.deliveryCharges + boq.taxAmount) * 100) / 100;
    }

    if (submitForQuotation && boq.status === 'Draft') {
      boq.status = 'Submitted';
      boq.quotationRequestedAt = new Date();
      await Notification.create({
        recipient: req.user._id,
        recipientRole: 'customer',
        title: `BOQ ${boq.boqId} Submitted for Quotation`,
        message: `Your BOQ "${boq.projectDetails.projectName}" has been submitted for quotation preparation.`,
        type: 'Quotation',
        referenceId: boq.boqId,
      });
    }

    await boq.save();

    res.status(200).json({
      success: true,
      message: `BOQ ${boq.boqId} updated.`,
      data: { boq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/boqs/:id/request-quotation
 * Submit a saved Draft BOQ for admin review & formal quotation conversion.
 */
export async function submitBoqForQuotation(req, res, next) {
  try {
    const boq = await BOQ.findById(req.params.id);
    if (!boq) {
      return res.status(404).json({ success: false, message: 'BOQ not found.' });
    }

    if (String(boq.customer) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You cannot submit another customer’s BOQ.',
      });
    }

    if (['Quotation Sent', 'Accepted', 'Rejected'].includes(boq.status)) {
      return res.status(400).json({
        success: false,
        message: `Quotation workflow already progressed (${boq.status}).`,
      });
    }

    boq.status = 'Submitted';
    boq.quotationRequestedAt = new Date();
    if (req.body.customerNotes !== undefined) {
      boq.customerNotes = String(req.body.customerNotes).trim();
    }
    await boq.save();

    await Notification.create({
      recipient: req.user._id,
      recipientRole: 'customer',
      title: `Quotation Requested for ${boq.boqId}`,
      message: `We received your quotation request for BOQ "${boq.projectDetails.projectName}". Our team will review and respond.`,
      type: 'Quotation',
      referenceId: boq.boqId,
    });

    res.status(200).json({
      success: true,
      message: `BOQ ${boq.boqId} submitted for formal quotation.`,
      data: { boq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/boqs
 * List all customer-generated BOQs with search, status, and date filters.
 */
export async function listAdminBoqs(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'All').trim();
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { boqId: regex },
        { customerId: regex },
        { customerName: regex },
        { 'projectDetails.projectName': regex },
        { 'projectDetails.projectLocation': regex },
      ];
    }
    if (status && status !== 'All') {
      filter.status = status;
    }
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        filter.createdAt.$gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = e;
      }
    }

    const boqs = await BOQ.find(filter)
      .populate('customer', 'customerId name email phone companyName')
      .populate('convertedQuotation', 'quotationId status totalAmount validUntil')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: { boqs },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/boqs/:id
 */
export async function getAdminBoqById(req, res, next) {
  try {
    const boq = await BOQ.findById(req.params.id)
      .populate('customer', 'customerId name email phone address city state pincode')
      .populate('convertedQuotation', 'quotationId status totalAmount validUntil')
      .lean();

    if (!boq) {
      return res.status(404).json({ success: false, message: 'BOQ not found.' });
    }

    res.status(200).json({
      success: true,
      data: { boq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/boqs/:id/status
 * Update BOQ status and admin review notes, notifying customer.
 */
export async function updateAdminBoqStatus(req, res, next) {
  try {
    const { status, adminNotes } = req.body;
    const boq = await BOQ.findById(req.params.id);
    if (!boq) {
      return res.status(404).json({ success: false, message: 'BOQ not found.' });
    }

    const prevStatus = boq.status;
    if (status !== undefined) {
      if (!VALID_BOQ_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `Invalid BOQ status. Must be one of: ${VALID_BOQ_STATUSES.join(', ')}.`,
        });
      }
      boq.status = status;
    }
    if (adminNotes !== undefined) {
      boq.adminNotes = String(adminNotes).trim();
    }

    await boq.save();

    if (boq.status !== prevStatus || adminNotes) {
      await Notification.create({
        recipient: boq.customer,
        recipientRole: 'customer',
        title: `BOQ ${boq.boqId} Status: ${boq.status}`,
        message: boq.adminNotes
          ? `Your BOQ "${boq.projectDetails.projectName}" is now "${boq.status}". Note: ${boq.adminNotes}`
          : `Your BOQ "${boq.projectDetails.projectName}" status was updated to "${boq.status}".`,
        type: 'Quotation',
        referenceId: boq.boqId,
      });
    }

    res.status(200).json({
      success: true,
      message: `BOQ ${boq.boqId} updated (${boq.status}).`,
      data: { boq },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/boqs/:id/convert-quotation
 * Convert a customer BOQ into a formal Quotation (THC-QUO-XXXX) and notify the customer.
 */
export async function convertBoqToQuotation(req, res, next) {
  try {
    const boq = await BOQ.findById(req.params.id).populate(
      'customer',
      'customerId name email phone address city state pincode'
    );
    if (!boq) {
      return res.status(404).json({ success: false, message: 'BOQ not found.' });
    }

    if (boq.convertedQuotation) {
      return res.status(409).json({
        success: false,
        message: `BOQ ${boq.boqId} is already converted to quotation ${boq.convertedQuotationId}.`,
      });
    }

    const {
      taxPercent = boq.taxPercent ?? 18,
      validDays = 14,
      additionalCharges,
      termsAndConditions,
      notes,
      adminNotes,
      sendImmediately = true,
      useLatestPrices = true,
    } = req.body;

    // Fetch latest product prices if requested so official quotation reflects current rates
    let productMap = new Map();
    if (useLatestPrices) {
      const prodIds = boq.items.map((i) => i.product).filter(Boolean);
      const products = await Product.find({ _id: { $in: prodIds }, status: 'Active' }).lean();
      const now = new Date();
      productMap = new Map(products.map((p) => [String(p._id), enrichProductWithLiveOffer(p, now)]));
    }

    const quoteItems = boq.items
      .filter((i) => i.requiredQuantity > 0 && (i.product || i.unitPrice > 0))
      .map((i) => {
        const liveProd = i.product ? productMap.get(String(i.product)) : null;
        const unitPrice = liveProd ? liveProd.effectivePrice : i.unitPrice;
        const qty = i.requiredQuantity;
        return {
          product: i.product || null,
          productId: liveProd?.productId || i.productId || '',
          productName: liveProd?.name || i.productName || i.materialLabel,
          unit: liveProd?.unit || i.unit || 'Unit',
          requestedQuantity: i.recommendedQuantity || qty,
          quotedQuantity: qty,
          unitPrice,
          lineTotal: Math.round(qty * unitPrice * 100) / 100,
        };
      });

    if (quoteItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No priced material items in this BOQ to convert into a quotation.',
      });
    }

    const normalizedCharges = Array.isArray(additionalCharges)
      ? additionalCharges.map((ch) => ({
          label: String(ch.label || 'Delivery & Handling').trim(),
          amount: Math.max(Number(ch.amount) || 0, 0),
        }))
      : boq.deliveryCharges > 0
        ? [{ label: 'Standard Site Delivery & Handling', amount: boq.deliveryCharges }]
        : [];

    const subtotal = Math.round(quoteItems.reduce((s, x) => s + x.lineTotal, 0) * 100) / 100;
    const chargesTotal = normalizedCharges.reduce((s, c) => s + c.amount, 0);
    const pct = Math.min(Math.max(Number(taxPercent) || 0, 0), 28);
    const taxAmount = Math.round(((subtotal + chargesTotal) * pct) / 100);
    const totalAmount = Math.round((subtotal + chargesTotal + taxAmount) * 100) / 100;

    const quotationId = await generateSequenceId({
      counterKey: 'quotationId',
      prefix: 'THC-QUO-',
      model: Quotation,
      field: 'quotationId',
    });

    const quoteStatus = sendImmediately ? 'Sent' : 'Prepared';
    const customerAddr = boq.customer
      ? [boq.customer.address, boq.customer.city, boq.customer.state, boq.customer.pincode]
          .filter(Boolean)
          .join(', ')
      : '';

    const quotation = await Quotation.create({
      quotationId,
      customer: boq.customer?._id || boq.customer,
      customerId: boq.customerId || '',
      customerName: boq.customerName,
      customerEmail: boq.customerEmail || '',
      customerPhone: boq.customerPhone || '',
      projectTitle: `${boq.projectDetails.projectName} (${boq.boqId})`,
      deliveryAddress: boq.projectDetails.projectLocation || customerAddr,
      items: quoteItems,
      additionalCharges: normalizedCharges,
      subtotal,
      taxPercent: pct,
      taxAmount,
      totalAmount,
      ...(termsAndConditions ? { termsAndConditions: String(termsAndConditions) } : {}),
      validUntil: new Date(Date.now() + Math.max(Number(validDays) || 14, 1) * 86400000),
      notes: String(notes || `Converted from Customer BOQ ${boq.boqId}`).trim(),
      boqRef: boq._id,
      status: quoteStatus,
      sentAt: sendImmediately ? new Date() : null,
    });

    boq.convertedQuotation = quotation._id;
    boq.convertedQuotationId = quotation.quotationId;
    boq.status = sendImmediately ? 'Quotation Sent' : 'Under Review';
    if (adminNotes !== undefined) {
      boq.adminNotes = String(adminNotes).trim();
    }
    await boq.save();

    await Notification.create({
      recipient: boq.customer?._id || boq.customer,
      recipientRole: 'customer',
      title: `Formal Quotation ${quotation.quotationId} Ready`,
      message: `Your BOQ ${boq.boqId} has been converted into formal quotation ${quotation.quotationId} (Total: INR ${quotation.totalAmount.toLocaleString('en-IN')}).`,
      type: 'Quotation',
      referenceId: quotation.quotationId,
    });

    res.status(201).json({
      success: true,
      message: `Converted BOQ ${boq.boqId} to Quotation ${quotation.quotationId}.`,
      data: { boq, quotation },
    });
  } catch (error) {
    next(error);
  }
}
