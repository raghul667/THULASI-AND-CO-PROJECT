import Payment from '../models/Payment.js';
import Order from '../models/Order.js';
import Notification from '../models/Notification.js';
import { appendOrderAudit } from '../utils/invoiceHelper.js';

const VALID_PAYMENT_STATUSES = [
  'Pending',
  'Successful',
  'Failed',
  'Refunded',
  'Partially Refunded',
];

const FORBIDDEN_CREDENTIAL_KEYS = [
  'cardNumber',
  'cvv',
  'cardCvv',
  'pin',
  'bankPassword',
  'netbankingPassword',
];

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasForbiddenCardData(body = {}) {
  return FORBIDDEN_CREDENTIAL_KEYS.some((k) => body[k] !== undefined && String(body[k]).trim() !== '');
}

/**
 * GET /api/admin/payments
 */
export async function listPayments(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || 'All').trim();
    const paymentMethod = String(req.query.paymentMethod || 'All').trim();
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 200);

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { paymentId: regex },
        { orderId: regex },
        { customerId: regex },
        { customerName: regex },
        { transactionReference: regex },
        { refundReference: regex },
      ];
    }
    if (status && status !== 'All') {
      filter.status = status;
    }
    if (paymentMethod && paymentMethod !== 'All') {
      filter.paymentMethod = paymentMethod;
    }
    if (startDate || endDate) {
      filter.paymentDate = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        filter.paymentDate.$gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        filter.paymentDate.$lte = e;
      }
    }

    const [payments, total, statusStats] = await Promise.all([
      Payment.find(filter)
        .populate('order', 'orderId orderStatus totalAmount orderDate delivery invoice')
        .populate('customer', 'customerId name email phone')
        .sort({ paymentDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Payment.countDocuments(filter),
      Payment.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            amount: { $sum: '$amount' },
            refunded: { $sum: '$refundAmount' },
          },
        },
      ]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        payments,
        statusStats,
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
 * PATCH /api/admin/payments/:id/status
 * Strictly forbids storing raw card/CVV data and requires verified transaction reference before Successful.
 */
export async function updatePaymentStatus(req, res, next) {
  try {
    if (hasForbiddenCardData(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Security violation: Card numbers, CVV, PINs, and banking passwords must never be submitted or stored.',
      });
    }

    const { status, transactionReference, verifiedPaymentRecord, reconciliationNote } = req.body;

    if (!VALID_PAYMENT_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid payment status. Allowed: ${VALID_PAYMENT_STATUSES.join(', ')}.`,
      });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment record not found.',
      });
    }

    if ((status === 'Refunded' || status === 'Partially Refunded') && payment.refundStatus === 'Refunded') {
      return res.status(409).json({
        success: false,
        message: 'Payment is already fully refunded. Duplicate refunds are strictly prevented.',
      });
    }

    const nextRef =
      transactionReference !== undefined
        ? String(transactionReference).trim()
        : payment.transactionReference;
    const isVerified = Boolean(verifiedPaymentRecord) || payment.isVerifiedRecord;

    if (status === 'Successful' && (!isVerified || !nextRef || nextRef.length < 5)) {
      return res.status(400).json({
        success: false,
        message:
          'Payments cannot be marked Successful without an authorized verified payment record and valid transaction reference (min 5 characters).',
      });
    }

    if ((status === 'Refunded' || status === 'Partially Refunded') && !['Successful', 'Partially Refunded'].includes(payment.status)) {
      return res.status(400).json({
        success: false,
        message: 'Only Successful payments can be marked Refunded.',
      });
    }

    const prevStatus = payment.status;
    payment.status = status;
    if (transactionReference !== undefined) payment.transactionReference = nextRef;
    if (status === 'Successful') {
      payment.isVerifiedRecord = true;
      payment.verifiedBy = req.user._id;
      payment.verifiedAt = new Date();
    }
    if (status === 'Refunded') {
      payment.refundAmount = payment.amount;
      payment.refundStatus = 'Refunded';
      payment.refundedAt = new Date();
    }
    if (reconciliationNote !== undefined) {
      payment.reconciliationNote = String(reconciliationNote).trim();
    }

    payment.auditLogs.push({
      action: 'PAYMENT_STATUS_UPDATED',
      detail: `Payment transitioned from ${prevStatus} to ${status}${nextRef ? ` (Ref: ${nextRef})` : ''}`,
      actorId: req.user._id,
      actorName: req.user.name,
    });
    await payment.save();

    const orderDoc = await Order.findById(payment.order);
    if (orderDoc) {
      orderDoc.paymentStatus = status;
      appendOrderAudit(orderDoc, {
        action: 'PAYMENT_UPDATED',
        detail: `Payment ${payment.paymentId} updated to ${status}`,
        previousState: prevStatus,
        newState: status,
        user: req.user,
      });
      await orderDoc.save();
    }

    await Notification.create({
      recipient: payment.customer,
      recipientRole: 'customer',
      title: `Payment Update (${payment.orderId})`,
      message: `Payment ${payment.paymentId} status updated to ${status}.`,
      type: 'Order',
      referenceId: payment.orderId,
    });

    res.status(200).json({
      success: true,
      message: `Payment ${payment.paymentId} updated to ${status}.`,
      data: { payment },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/payments/:id/refund
 * Process full or partial refunds with strict atomic duplicate-refund protection.
 */
export async function processPaymentRefund(req, res, next) {
  try {
    if (hasForbiddenCardData(req.body)) {
      return res.status(400).json({
        success: false,
        message: 'Sensitive card/banking details are prohibited.',
      });
    }

    const { refundAmount, refundReference, refundReason } = req.body;
    const requestedAmount = Number(refundAmount);

    if (!Number.isFinite(requestedAmount) || requestedAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Refund amount must be a positive number.',
      });
    }

    if (!refundReference || String(refundReference).trim().length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Refund transaction reference is required (min 3 characters).',
      });
    }

    const existing = await Payment.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    if (existing.refundStatus === 'Refunded' || existing.status === 'Refunded') {
      return res.status(409).json({
        success: false,
        message: `Payment ${existing.paymentId} is already fully refunded. Duplicate refunds are blocked.`,
      });
    }

    if (!['Successful', 'Partially Refunded'].includes(existing.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot process refund for payment in "${existing.status}" status.`,
      });
    }

    const alreadyRefunded = Number(existing.refundAmount || 0);
    const remaining = Math.round((existing.amount - alreadyRefunded) * 100) / 100;

    if (requestedAmount > remaining) {
      return res.status(400).json({
        success: false,
        message: `Refund amount (INR ${requestedAmount}) exceeds remaining refundable balance (INR ${remaining}).`,
      });
    }

    const newRefundTotal = Math.round((alreadyRefunded + requestedAmount) * 100) / 100;
    const nextStatus = newRefundTotal >= existing.amount ? 'Refunded' : 'Partially Refunded';
    const cleanRef = String(refundReference).trim();
    const cleanReason = String(refundReason || 'Order cancellation / settlement adjustment').trim();

    // Atomic compare-and-set to block concurrent duplicate refund race conditions
    const updatedPayment = await Payment.findOneAndUpdate(
      {
        _id: existing._id,
        refundAmount: alreadyRefunded,
        status: { $in: ['Successful', 'Partially Refunded'] },
      },
      {
        $set: {
          refundAmount: newRefundTotal,
          refundStatus: nextStatus,
          status: nextStatus,
          refundReference: cleanRef,
          refundReason: cleanReason,
          refundedAt: new Date(),
        },
        $push: {
          auditLogs: {
            action: 'REFUND_ISSUED',
            detail: `Refunded INR ${requestedAmount} (Total refunded: INR ${newRefundTotal}) • Ref: ${cleanRef} • ${cleanReason}`,
            actorId: req.user._id,
            actorName: req.user.name,
          },
        },
      },
      { new: true }
    );

    if (!updatedPayment) {
      return res.status(409).json({
        success: false,
        message: 'Concurrent refund detected or payment already updated. Duplicate refund blocked.',
      });
    }

    const orderDoc = await Order.findById(updatedPayment.order);
    if (orderDoc) {
      orderDoc.paymentStatus = nextStatus;
      appendOrderAudit(orderDoc, {
        action: 'PAYMENT_REFUNDED',
        detail: `Refund INR ${requestedAmount} (${nextStatus}), Ref: ${cleanRef}`,
        previousState: existing.status,
        newState: nextStatus,
        user: req.user,
      });
      await orderDoc.save();
    }

    await Notification.create({
      recipient: updatedPayment.customer,
      recipientRole: 'customer',
      title: `Refund ${nextStatus} (${updatedPayment.orderId})`,
      message: `A refund of INR ${requestedAmount.toLocaleString('en-IN')} (${nextStatus}) for Order ${updatedPayment.orderId} has been processed (Ref: ${cleanRef}).`,
      type: 'Order',
      referenceId: updatedPayment.orderId,
    });

    res.status(200).json({
      success: true,
      message: `Refund of INR ${requestedAmount.toLocaleString('en-IN')} processed (${nextStatus}).`,
      data: { payment: updatedPayment },
    });
  } catch (error) {
    next(error);
  }
}
