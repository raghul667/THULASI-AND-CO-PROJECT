import Quotation from '../models/Quotation.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { generateSequenceId } from '../utils/idGenerator.js';

const VALID_QUOTATION_STATUSES = [
  'Pending',
  'Prepared',
  'Sent',
  'Accepted',
  'Rejected',
  'Expired',
];

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function recalculateTotals(items = [], additionalCharges = [], taxPercent = 18) {
  const normalizedItems = items.map((item) => {
    const qty = Math.max(Number(item.quotedQuantity || item.requestedQuantity) || 1, 1);
    const price = Math.max(Number(item.unitPrice) || 0, 0);
    return {
      ...item,
      requestedQuantity: Number(item.requestedQuantity) || qty,
      quotedQuantity: qty,
      unitPrice: price,
      lineTotal: Math.round(qty * price * 100) / 100,
    };
  });

  const normalizedCharges = additionalCharges.map((ch) => ({
    label: String(ch.label || 'Additional Charge').trim(),
    amount: Math.max(Number(ch.amount) || 0, 0),
  }));

  const subtotal = normalizedItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const chargesSum = normalizedCharges.reduce((sum, c) => sum + c.amount, 0);
  const pct = Math.min(Math.max(Number(taxPercent) || 0, 0), 28);
  const taxAmount = Math.round(((subtotal + chargesSum) * pct) / 100);
  const totalAmount = Math.round((subtotal + chargesSum + taxAmount) * 100) / 100;

  return {
    items: normalizedItems,
    additionalCharges: normalizedCharges,
    subtotal,
    taxPercent: pct,
    taxAmount,
    totalAmount,
  };
}

/**
 * GET /api/admin/quotations
 */
export async function listQuotations(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'All').trim();

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { quotationId: regex },
        { customerId: regex },
        { customerName: regex },
        { projectTitle: regex },
      ];
    }
    if (status && status !== 'All') filter.status = status;

    const quotations = await Quotation.find(filter)
      .populate('customer', 'customerId name email phone companyName')
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: { quotations },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/quotations
 */
export async function createQuotation(req, res, next) {
  try {
    const {
      customerId,
      projectTitle,
      deliveryAddress,
      items,
      additionalCharges,
      taxPercent,
      termsAndConditions,
      validUntil,
      notes,
      status,
    } = req.body;

    if (!customerId || !projectTitle || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Customer, project title, and at least one material line item are required.',
      });
    }

    const customer = await User.findOne({ _id: customerId, role: 'customer' });
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
      });
    }

    const quotationId = await generateSequenceId({
      counterKey: 'quotationId',
      prefix: 'THC-QUO-',
      model: Quotation,
      field: 'quotationId',
    });

    const totals = recalculateTotals(items, additionalCharges, taxPercent);
    const chosenStatus = VALID_QUOTATION_STATUSES.includes(status) ? status : 'Prepared';

    const quotation = await Quotation.create({
      quotationId,
      customer: customer._id,
      customerId: customer.customerId || '',
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone || '',
      projectTitle: String(projectTitle).trim(),
      deliveryAddress: String(deliveryAddress || customer.address || '').trim(),
      ...totals,
      ...(termsAndConditions ? { termsAndConditions } : {}),
      ...(validUntil ? { validUntil: new Date(validUntil) } : {}),
      notes: String(notes || '').trim(),
      status: chosenStatus,
      sentAt: chosenStatus === 'Sent' ? new Date() : null,
    });

    if (chosenStatus === 'Sent') {
      await Notification.create({
        recipient: customer._id,
        recipientRole: 'customer',
        title: `New Quotation ${quotation.quotationId}`,
        message: `Quotation for "${quotation.projectTitle}" (Total: ₹${quotation.totalAmount.toLocaleString('en-IN')}) has been sent.`,
        type: 'Quotation',
        referenceId: quotation.quotationId,
      });
    }

    res.status(201).json({
      success: true,
      message: `Quotation ${quotation.quotationId} created.`,
      data: { quotation },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/admin/quotations/:id
 */
export async function updateQuotation(req, res, next) {
  try {
    const quotation = await Quotation.findById(req.params.id);
    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: 'Quotation not found.',
      });
    }

    const {
      projectTitle,
      deliveryAddress,
      items,
      additionalCharges,
      taxPercent,
      termsAndConditions,
      validUntil,
      notes,
      status,
    } = req.body;

    if (projectTitle !== undefined) quotation.projectTitle = String(projectTitle).trim();
    if (deliveryAddress !== undefined) quotation.deliveryAddress = String(deliveryAddress).trim();
    if (termsAndConditions !== undefined) quotation.termsAndConditions = String(termsAndConditions);
    if (validUntil) quotation.validUntil = new Date(validUntil);
    if (notes !== undefined) quotation.notes = String(notes).trim();

    if (Array.isArray(items) || Array.isArray(additionalCharges) || taxPercent !== undefined) {
      const totals = recalculateTotals(
        Array.isArray(items) ? items : quotation.items.map((x) => x.toObject()),
        Array.isArray(additionalCharges)
          ? additionalCharges
          : quotation.additionalCharges.map((x) => x.toObject()),
        taxPercent !== undefined ? taxPercent : quotation.taxPercent
      );
      quotation.items = totals.items;
      quotation.additionalCharges = totals.additionalCharges;
      quotation.subtotal = totals.subtotal;
      quotation.taxPercent = totals.taxPercent;
      quotation.taxAmount = totals.taxAmount;
      quotation.totalAmount = totals.totalAmount;
    }

    const prevStatus = quotation.status;
    if (status && VALID_QUOTATION_STATUSES.includes(status)) {
      quotation.status = status;
      if (status === 'Sent' && !quotation.sentAt) {
        quotation.sentAt = new Date();
      }
    }

    await quotation.save();

    if (quotation.status === 'Sent' && prevStatus !== 'Sent') {
      await Notification.create({
        recipient: quotation.customer,
        recipientRole: 'customer',
        title: `Quotation ${quotation.quotationId} Sent`,
        message: `Your quotation for "${quotation.projectTitle}" is ready for review.`,
        type: 'Quotation',
        referenceId: quotation.quotationId,
      });
    }

    res.status(200).json({
      success: true,
      message: `Quotation ${quotation.quotationId} updated.`,
      data: { quotation },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/quotations/:id/send
 */
export async function sendQuotation(req, res, next) {
  try {
    const quotation = await Quotation.findById(req.params.id);
    if (!quotation) {
      return res.status(404).json({
        success: false,
        message: 'Quotation not found.',
      });
    }

    quotation.status = 'Sent';
    quotation.sentAt = new Date();
    await quotation.save();

    await Notification.create({
      recipient: quotation.customer,
      recipientRole: 'customer',
      title: `Quotation ${quotation.quotationId} Received`,
      message: `Srii Thulasi Trader's has sent your quotation (${quotation.quotationId}) totaling ₹${quotation.totalAmount.toLocaleString('en-IN')}.`,
      type: 'Quotation',
      referenceId: quotation.quotationId,
    });

    res.status(200).json({
      success: true,
      message: `Quotation ${quotation.quotationId} sent to customer.`,
      data: { quotation },
    });
  } catch (error) {
    next(error);
  }
}
