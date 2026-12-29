import Order from '../models/Order.js';
import Product, { computeStockStatus } from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { generateSequenceId } from '../utils/idGenerator.js';
import { appendOrderAudit, ensureAndBuildOrderInvoice } from '../utils/invoiceHelper.js';

const STOCK_CONSUMING_STATUSES = new Set([
  'Confirmed',
  'Processing',
  'Ready for Dispatch',
  'Shipped',
  'Dispatched',
  'Delivered',
]);

export const VALID_ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Ready for Dispatch',
  'Shipped',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

export const VALID_DELIVERY_STATUSES = [
  'Not Assigned',
  'Assigned',
  'Preparing',
  'Dispatched',
  'In Transit',
  'Delivered',
  'Delivery Failed',
];

const ALLOWED_ORDER_TRANSITIONS = {
  Pending: new Set(['Pending', 'Confirmed', 'Processing', 'Ready for Dispatch', 'Cancelled']),
  Confirmed: new Set(['Confirmed', 'Processing', 'Ready for Dispatch', 'Cancelled']),
  Processing: new Set(['Processing', 'Ready for Dispatch', 'Shipped', 'Dispatched', 'Cancelled']),
  'Ready for Dispatch': new Set(['Ready for Dispatch', 'Shipped', 'Dispatched', 'Cancelled']),
  Shipped: new Set(['Shipped', 'Delivered', 'Cancelled']),
  Dispatched: new Set(['Dispatched', 'Delivered', 'Cancelled']),
  Delivered: new Set(['Delivered']),
  Cancelled: new Set(['Cancelled']),
};

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Atomically deduct stock for every item in an order, rolling back on insufficiency.
 */
async function deductOrderStockAtomically(order, adminUserId) {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: { $ne: true } },
    { $set: { stockDeducted: true, stockRestored: false } },
    { new: true }
  );
  if (!claimed) return false;

  const deductedItems = [];

  for (const item of order.items) {
    const updatedProduct = await Product.findOneAndUpdate(
      { _id: item.product, availableQuantity: { $gte: item.quantity } },
      { $inc: { availableQuantity: -item.quantity } },
      { new: true }
    );

    if (!updatedProduct) {
      // Roll back already-deducted items and release stockDeducted claim
      for (const prev of deductedItems) {
        const restored = await Product.findByIdAndUpdate(
          prev.productId,
          { $inc: { availableQuantity: prev.quantity } },
          { new: true }
        );
        if (restored) {
          restored.stockStatus = computeStockStatus(
            restored.availableQuantity,
            restored.minStockLevel
          );
          await restored.save();
        }
      }
      await Order.findByIdAndUpdate(order._id, { $set: { stockDeducted: false } });

      const target = await Product.findById(item.product).lean();
      const avail = target ? target.availableQuantity : 0;
      const err = new Error(
        `Insufficient stock for "${item.productName}": requested ${item.quantity}, available ${avail}.`
      );
      err.statusCode = 400;
      throw err;
    }

    const previousQty = updatedProduct.availableQuantity + item.quantity;
    updatedProduct.stockStatus = computeStockStatus(
      updatedProduct.availableQuantity,
      updatedProduct.minStockLevel
    );
    await updatedProduct.save();

    deductedItems.push({
      productId: updatedProduct._id,
      productCode: updatedProduct.productId,
      productName: updatedProduct.name,
      quantity: item.quantity,
      previousQty,
      newQty: updatedProduct.availableQuantity,
    });
  }

  if (deductedItems.length > 0) {
    await StockMovement.create(
      deductedItems.map((entry) => ({
        product: entry.productId,
        productId: entry.productCode,
        productName: entry.productName,
        type: 'Order Deduct',
        quantityChange: -entry.quantity,
        previousQuantity: entry.previousQty,
        newQuantity: entry.newQty,
        reason: `Stock reserved/deducted for Order ${order.orderId}`,
        referenceType: 'Order',
        referenceId: order.orderId,
        performedBy: adminUserId,
      }))
    );
  }

  order.stockDeducted = true;
  order.stockRestored = false;
  return true;
}

/**
 * Atomically restock items exactly once when a stock-deducted order is cancelled.
 */
export async function restockCancelledOrderOnce(order, adminUserId, noteReason = '') {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, stockDeducted: true, stockRestored: { $ne: true } },
    { $set: { stockDeducted: false, stockRestored: true } },
    { new: true }
  );
  if (!claimed) return false;

  const movementLogs = [];

  for (const item of order.items) {
    const updatedProduct = await Product.findByIdAndUpdate(
      item.product,
      { $inc: { availableQuantity: item.quantity } },
      { new: true }
    );

    if (updatedProduct) {
      const prevQty = updatedProduct.availableQuantity - item.quantity;
      updatedProduct.stockStatus = computeStockStatus(
        updatedProduct.availableQuantity,
        updatedProduct.minStockLevel
      );
      await updatedProduct.save();

      movementLogs.push({
        product: updatedProduct._id,
        productId: updatedProduct.productId,
        productName: updatedProduct.name,
        type: 'Order Restock',
        quantityChange: item.quantity,
        previousQuantity: prevQty,
        newQuantity: updatedProduct.availableQuantity,
        reason: noteReason || `Restocked from cancelled Order ${order.orderId}`,
        referenceType: 'Order',
        referenceId: order.orderId,
        performedBy: adminUserId,
      });
    }
  }

  if (movementLogs.length > 0) {
    await StockMovement.create(movementLogs);
  }

  order.stockDeducted = false;
  order.stockRestored = true;
  return true;
}

/**
 * GET /api/admin/orders
 * Supports search, date range, paymentStatus, orderStatus, deliveryStatus, cancellationStatus, and sorting.
 */
export async function listOrders(req, res, next) {
  try {
    const search = String(req.query.search || '').trim();
    const orderStatus = String(req.query.orderStatus || 'All').trim();
    const paymentStatus = String(req.query.paymentStatus || 'All').trim();
    const deliveryStatus = String(req.query.deliveryStatus || 'All').trim();
    const cancellationStatus = String(req.query.cancellationStatus || 'All').trim();
    const startDate = req.query.startDate;
    const endDate = req.query.endDate;
    const sortBy = String(req.query.sortBy || 'newest').trim();
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 15, 1), 200);

    const filter = {};
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { orderId: regex },
        { customerId: regex },
        { customerName: regex },
        { 'delivery.deliveryRef': regex },
        { 'invoice.invoiceNumber': regex },
      ];
    }
    if (orderStatus && orderStatus !== 'All') filter.orderStatus = orderStatus;
    if (paymentStatus && paymentStatus !== 'All') filter.paymentStatus = paymentStatus;
    if (deliveryStatus && deliveryStatus !== 'All') filter['delivery.status'] = deliveryStatus;
    if (cancellationStatus && cancellationStatus !== 'All') {
      filter['cancellation.requestStatus'] = cancellationStatus;
    }

    if (startDate || endDate) {
      filter.orderDate = {};
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        filter.orderDate.$gte = s;
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        filter.orderDate.$lte = e;
      }
    }

    let sortObj = { orderDate: -1, createdAt: -1 };
    if (sortBy === 'oldest') sortObj = { orderDate: 1, createdAt: 1 };
    else if (sortBy === 'amount_desc') sortObj = { totalAmount: -1, orderDate: -1 };
    else if (sortBy === 'amount_asc') sortObj = { totalAmount: 1, orderDate: -1 };

    const [orders, total, statusCounts, pendingCancellations] = await Promise.all([
      Order.find(filter)
        .populate('customer', 'name email phone customerId companyName')
        .sort(sortObj)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
      Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
      Order.countDocuments({ 'cancellation.requestStatus': 'Requested' }),
    ]);

    const summary = {};
    for (const entry of statusCounts) {
      summary[entry._id] = entry.count;
    }

    res.status(200).json({
      success: true,
      data: {
        orders,
        summary,
        pendingCancellations,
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
 * GET /api/admin/orders/:id
 */
export async function getOrderById(req, res, next) {
  try {
    const order = await Order.findById(req.params.id)
      .populate('customer', 'name email phone customerId companyName address city state pincode')
      .lean();

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    const payments = await Payment.find({ order: order._id }).sort({ createdAt: -1 }).lean();

    res.status(200).json({
      success: true,
      data: {
        order,
        payments,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/orders
 */
export async function createOrder(req, res, next) {
  try {
    const { customerId, items, paymentMethod = 'NEFT/RTGS' } = req.body;
    if (!customerId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Customer and at least one product item are required.',
      });
    }

    const customer = await User.findOne({ _id: customerId, role: 'customer' });
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
      });
    }

    const resolvedItems = [];
    for (const line of items) {
      const prod = await Product.findById(line.product);
      if (!prod) {
        return res.status(404).json({
          success: false,
          message: 'One or more selected products were not found.',
        });
      }
      const qty = Math.max(Number(line.quantity) || 1, 1);
      const lineTotal = Math.round(qty * prod.sellingPrice * (1 - (prod.discount || 0) / 100));
      resolvedItems.push({
        product: prod._id,
        productId: prod.productId,
        productName: prod.name,
        unit: prod.unit,
        quantity: qty,
        unitPrice: prod.sellingPrice,
        discount: prod.discount || 0,
        lineTotal,
      });
    }

    const subtotal = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const totalAmount = subtotal;
    const orderId = await generateSequenceId({
      counterKey: 'orderId',
      prefix: 'THC-ORD-',
      model: Order,
      field: 'orderId',
    });

    const order = await Order.create({
      orderId,
      customer: customer._id,
      customerId: customer.customerId || '',
      customerName: customer.name,
      items: resolvedItems,
      subtotal,
      deliveryCharges: 0,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount,
      shippingAddress: {
        address: customer.address || '',
        city: customer.city || '',
        state: customer.state || '',
        pincode: customer.pincode || '',
        phone: customer.phone || '',
      },
      paymentStatus: 'Pending',
      orderStatus: 'Pending',
      stockDeducted: false,
      stockRestored: false,
      auditLogs: [
        {
          action: 'ORDER_CREATED',
          detail: `Order ${orderId} created by Admin (${req.user.name})`,
          newState: 'Pending',
          actorId: req.user._id,
          actorName: req.user.name,
          actorRole: 'admin',
        },
      ],
    });

    const paymentId = await generateSequenceId({
      counterKey: 'paymentId',
      prefix: 'THC-PAY-',
      model: Payment,
      field: 'paymentId',
    });

    await Payment.create({
      paymentId,
      order: order._id,
      orderId: order.orderId,
      customer: customer._id,
      customerId: customer.customerId || '',
      customerName: customer.name,
      paymentMethod,
      amount: totalAmount,
      status: 'Pending',
      isDemoWorkflow: true,
      isVerifiedRecord: false,
      auditLogs: [
        {
          action: 'PAYMENT_CREATED',
          detail: `Pending payment record ${paymentId} created`,
          actorId: req.user._id,
          actorName: req.user.name,
        },
      ],
    });

    res.status(201).json({
      success: true,
      message: `Order ${order.orderId} created.`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/orders/:id/status
 * Validates status transitions, atomically deducts/restocks once, records audit log & notifies customer.
 */
export async function updateOrderStatus(req, res, next) {
  try {
    const { orderStatus, note } = req.body;
    if (!VALID_ORDER_STATUSES.includes(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid order status. Allowed: ${VALID_ORDER_STATUSES.join(', ')}.`,
      });
    }

    const order = await Order.findById(req.params.id).populate(
      'customer',
      'name email phone customerId address city state pincode'
    );
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    const currentStatus = order.orderStatus;
    if (currentStatus === 'Delivered' && orderStatus === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Delivered orders cannot be cancelled.',
      });
    }
    if (currentStatus === 'Cancelled' && orderStatus !== 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cancelled orders cannot be reopened.',
      });
    }

    const allowedTargets = ALLOWED_ORDER_TRANSITIONS[currentStatus] || new Set([currentStatus]);
    if (!allowedTargets.has(orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from "${currentStatus}" to "${orderStatus}".`,
      });
    }

    if (STOCK_CONSUMING_STATUSES.has(orderStatus) && !order.stockDeducted) {
      await deductOrderStockAtomically(order, req.user._id);
    }

    if (orderStatus === 'Cancelled' && order.stockDeducted && !order.stockRestored) {
      await restockCancelledOrderOnce(
        order,
        req.user._id,
        `Restocked from Admin-cancelled Order ${order.orderId}`
      );
    }

    order.orderStatus = orderStatus;

    // Synchronize sub-delivery state smoothly
    if (!order.delivery) order.delivery = { status: 'Not Assigned' };
    if (orderStatus === 'Ready for Dispatch' && order.delivery.status === 'Assigned') {
      order.delivery.status = 'Preparing';
    } else if (orderStatus === 'Shipped' || orderStatus === 'Dispatched') {
      order.delivery.status = 'Dispatched';
      if (!order.delivery.dispatchDate) order.delivery.dispatchDate = new Date();
    } else if (orderStatus === 'Delivered') {
      order.delivery.status = 'Delivered';
      if (!order.delivery.deliveredAt) order.delivery.deliveredAt = new Date();
    }

    if (note && String(note).trim()) {
      order.internalNotes.push({
        note: String(note).trim(),
        addedBy: req.user._id,
        addedByName: req.user.name,
      });
    }

    appendOrderAudit(order, {
      action: 'ORDER_STATUS_UPDATED',
      detail: `Order transitioned from ${currentStatus} to ${orderStatus}${note ? `: ${String(note).trim()}` : ''}`,
      previousState: currentStatus,
      newState: orderStatus,
      user: req.user,
    });

    await order.save();

    // Auto-issue invoice when an order is Confirmed or Delivered if none generated yet
    if (['Confirmed', 'Ready for Dispatch', 'Delivered'].includes(orderStatus) && !order.invoice?.invoiceNumber) {
      await ensureAndBuildOrderInvoice(order, { actor: req.user, notifyCustomer: true });
    }

    await Notification.create({
      recipient: order.customer?._id || order.customer,
      recipientRole: 'customer',
      title: `Order ${order.orderId} — ${orderStatus}`,
      message: `Your order ${order.orderId} status has been updated to "${orderStatus}".`,
      type: 'Order',
      referenceId: order.orderId,
    });

    res.status(200).json({
      success: true,
      message: `Order ${order.orderId} updated to ${orderStatus}.`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/orders/:id/delivery
 * Assign driver/vehicle, set dispatch & expected dates, update delivery status & proof-of-delivery.
 */
export async function updateOrderDelivery(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).populate(
      'customer',
      'name email phone customerId address city state pincode'
    );
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (order.orderStatus === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Delivery cannot be assigned or updated for a cancelled order.',
      });
    }

    const {
      status,
      personName,
      personPhone,
      vehicleDetails,
      dispatchDate,
      expectedDeliveryDate,
      instructions,
      proofOfDeliveryNote,
      proofConfirmed,
    } = req.body;

    if (status && !VALID_DELIVERY_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid delivery status. Allowed: ${VALID_DELIVERY_STATUSES.join(', ')}.`,
      });
    }

    const delivery = order.delivery ? order.delivery.toObject() : { status: 'Not Assigned' };
    const prevDeliveryStatus = delivery.status || 'Not Assigned';

    if (personName !== undefined) delivery.personName = String(personName).trim();
    if (personPhone !== undefined) delivery.personPhone = String(personPhone).trim();
    if (vehicleDetails !== undefined) delivery.vehicleDetails = String(vehicleDetails).trim();
    if (instructions !== undefined) delivery.instructions = String(instructions).trim();
    if (dispatchDate) delivery.dispatchDate = new Date(dispatchDate);
    if (expectedDeliveryDate) delivery.expectedDeliveryDate = new Date(expectedDeliveryDate);

    // Assigning driver/vehicle requires valid name & contact
    if ((status && status !== 'Not Assigned') || personName) {
      if (!delivery.personName || !delivery.personPhone) {
        return res.status(400).json({
          success: false,
          message: 'Delivery person name and contact number are required when assigning delivery.',
        });
      }
    }

    // Generate unique delivery reference upon first assignment
    if (!delivery.deliveryRef && delivery.personName) {
      delivery.deliveryRef = await generateSequenceId({
        counterKey: 'deliveryRef',
        prefix: 'THC-DEL-',
        model: Order,
        field: 'delivery.deliveryRef',
      });
    }

    const nextDeliveryStatus = status || (delivery.personName && prevDeliveryStatus === 'Not Assigned' ? 'Assigned' : prevDeliveryStatus);
    delivery.status = nextDeliveryStatus;

    if (proofOfDeliveryNote !== undefined) {
      delivery.proofOfDeliveryNote = String(proofOfDeliveryNote).trim();
    }
    if (proofConfirmed || nextDeliveryStatus === 'Delivered') {
      delivery.deliveredAt = delivery.deliveredAt || new Date();
      delivery.proofConfirmedBy = req.user.name;
      delivery.proofConfirmedAt = new Date();
    }

    // Sync stock & Order status cleanly
    if (['Dispatched', 'In Transit', 'Delivered'].includes(nextDeliveryStatus)) {
      if (!order.stockDeducted) {
        await deductOrderStockAtomically(order, req.user._id);
      }
      if (!delivery.dispatchDate) delivery.dispatchDate = new Date();
      if (nextDeliveryStatus === 'Delivered') {
        order.orderStatus = 'Delivered';
      } else if (['Pending', 'Confirmed', 'Processing', 'Ready for Dispatch'].includes(order.orderStatus)) {
        order.orderStatus = 'Shipped';
      }
    } else if (nextDeliveryStatus === 'Preparing' && ['Pending', 'Confirmed'].includes(order.orderStatus)) {
      if (!order.stockDeducted) {
        await deductOrderStockAtomically(order, req.user._id);
      }
      order.orderStatus = 'Processing';
    }

    order.delivery = delivery;

    appendOrderAudit(order, {
      action: 'DELIVERY_UPDATED',
      detail: `Delivery ${delivery.deliveryRef || 'record'} updated to "${nextDeliveryStatus}" (Driver: ${delivery.personName || 'N/A'})`,
      previousState: prevDeliveryStatus,
      newState: nextDeliveryStatus,
      user: req.user,
    });

    await order.save();

    if (['Assigned', 'Dispatched', 'In Transit', 'Delivered', 'Delivery Failed'].includes(nextDeliveryStatus)) {
      await Notification.create({
        recipient: order.customer?._id || order.customer,
        recipientRole: 'customer',
        title: `Delivery ${nextDeliveryStatus} (${order.orderId})`,
        message: `Delivery Ref ${delivery.deliveryRef || 'Pending'} — Status: ${nextDeliveryStatus}. ${
          delivery.personName ? `Driver: ${delivery.personName} (${delivery.personPhone}).` : ''
        }`,
        type: 'Order',
        referenceId: order.orderId,
      });
    }

    res.status(200).json({
      success: true,
      message: `Delivery updated for Order ${order.orderId} (${nextDeliveryStatus}).`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/orders/:id/cancellation
 * Approve or Reject cancellation request, restore stock safely once, process validated refund, and log audit.
 */
export async function reviewOrderCancellation(req, res, next) {
  try {
    const { decision, reviewNote = '', refundAmount, refundReference = '' } = req.body;
    if (!['Approved', 'Rejected'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Cancellation decision must be Approved or Rejected.',
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (order.orderStatus === 'Delivered') {
      return res.status(400).json({
        success: false,
        message: 'Delivered orders cannot be cancelled.',
      });
    }

    if (order.cancellation?.requestStatus === 'Approved' || order.orderStatus === 'Cancelled') {
      return res.status(409).json({
        success: false,
        message: 'Order cancellation has already been approved and processed.',
      });
    }

    if (!order.cancellation) order.cancellation = {};
    const prevReqStatus = order.cancellation.requestStatus || 'None';

    if (decision === 'Rejected') {
      order.cancellation.requestStatus = 'Rejected';
      order.cancellation.reviewedBy = req.user._id;
      order.cancellation.reviewedAt = new Date();
      order.cancellation.reviewNote = String(reviewNote).trim();

      appendOrderAudit(order, {
        action: 'CANCELLATION_REJECTED',
        detail: `Cancellation request rejected: ${order.cancellation.reviewNote || 'No note'}`,
        previousState: prevReqStatus,
        newState: 'Rejected',
        user: req.user,
      });
      await order.save();

      await Notification.create({
        recipient: order.customer,
        recipientRole: 'customer',
        title: `Cancellation Rejected (${order.orderId})`,
        message: `Your cancellation request for Order ${order.orderId} was declined. ${
          order.cancellation.reviewNote ? `Reason: ${order.cancellation.reviewNote}` : ''
        }`,
        type: 'Order',
        referenceId: order.orderId,
      });

      return res.status(200).json({
        success: true,
        message: `Cancellation request for ${order.orderId} rejected.`,
        data: { order },
      });
    }

    // Approved -> Restore stock atomically ONCE
    let restocked = false;
    if (order.stockDeducted && !order.stockRestored) {
      restocked = await restockCancelledOrderOnce(
        order,
        req.user._id,
        `Restocked on approved cancellation for Order ${order.orderId}`
      );
    }

    order.orderStatus = 'Cancelled';
    order.cancellation.requestStatus = 'Approved';
    order.cancellation.reviewedBy = req.user._id;
    order.cancellation.reviewedAt = new Date();
    order.cancellation.reviewNote = String(reviewNote).trim();

    // Process linked refund safely if payment was Successful / Partially Refunded
    const payment = await Payment.findOne({ order: order._id }).sort({ createdAt: -1 });
    if (payment && ['Successful', 'Partially Refunded'].includes(payment.status)) {
      const remaining = Math.round((payment.amount - (payment.refundAmount || 0)) * 100) / 100;
      const requestedRefund =
        refundAmount !== undefined && refundAmount !== ''
          ? Math.min(Math.max(Number(refundAmount) || 0, 0), remaining)
          : remaining;

      if (requestedRefund > 0 && remaining > 0) {
        const nextTotalRefund = Math.round(((payment.refundAmount || 0) + requestedRefund) * 100) / 100;
        const nextPayStatus = nextTotalRefund >= payment.amount ? 'Refunded' : 'Partially Refunded';
        const refId =
          String(refundReference || '').trim() || `REF-${order.orderId}-${Date.now().toString().slice(-4)}`;

        const updatedPay = await Payment.findOneAndUpdate(
          {
            _id: payment._id,
            refundAmount: payment.refundAmount || 0,
            status: { $in: ['Successful', 'Partially Refunded'] },
          },
          {
            $set: {
              refundAmount: nextTotalRefund,
              refundStatus: nextPayStatus,
              status: nextPayStatus,
              refundReference: refId,
              refundReason: order.cancellation.reason || 'Approved order cancellation',
              refundedAt: new Date(),
            },
            $push: {
              auditLogs: {
                action: 'REFUND_PROCESSED',
                detail: `Refunded INR ${requestedRefund} (${nextPayStatus}), Ref: ${refId}`,
                actorId: req.user._id,
                actorName: req.user.name,
              },
            },
          },
          { new: true }
        );

        if (updatedPay) {
          order.paymentStatus = nextPayStatus;
        }
      }
    }

    appendOrderAudit(order, {
      action: 'CANCELLATION_APPROVED',
      detail: `Cancellation approved${restocked ? ' & inventory restored' : ''}. ${order.cancellation.reviewNote}`,
      previousState: prevReqStatus,
      newState: 'Cancelled',
      user: req.user,
    });

    await order.save();

    await Notification.create({
      recipient: order.customer,
      recipientRole: 'customer',
      title: `Cancellation Approved (${order.orderId})`,
      message: `Your cancellation for Order ${order.orderId} is approved${
        order.paymentStatus === 'Refunded' || order.paymentStatus === 'Partially Refunded'
          ? ` and refund status is ${order.paymentStatus}.`
          : '.'
      }`,
      type: 'Order',
      referenceId: order.orderId,
    });

    res.status(200).json({
      success: true,
      message: `Cancellation approved for Order ${order.orderId}.`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/orders/:id/invoice
 */
export async function getAdminOrderInvoice(req, res, next) {
  try {
    const result = await ensureAndBuildOrderInvoice(req.params.id, {
      actor: req.user,
      notifyCustomer: true,
    });

    if (!result) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    res.status(200).json({
      success: true,
      data: { invoice: result.invoice },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/admin/orders/:id/notes
 */
export async function addOrderNote(req, res, next) {
  try {
    const { note } = req.body;
    if (!note || !String(note).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Note text is required.',
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    order.internalNotes.push({
      note: String(note).trim(),
      addedBy: req.user._id,
      addedByName: req.user.name,
    });
    appendOrderAudit(order, {
      action: 'INTERNAL_NOTE_ADDED',
      detail: String(note).trim(),
      user: req.user,
    });
    await order.save();

    res.status(200).json({
      success: true,
      message: 'Internal note added.',
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}
