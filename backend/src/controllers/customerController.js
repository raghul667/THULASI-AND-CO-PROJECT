import User from '../models/User.js';
import Cart from '../models/Cart.js';
import Product, { computeStockStatus } from '../models/Product.js';
import Category from '../models/Category.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Enquiry from '../models/Enquiry.js';
import Quotation from '../models/Quotation.js';
import Consultancy from '../models/Consultancy.js';
import Notification from '../models/Notification.js';
import CompanySetting from '../models/CompanySetting.js';
import StockMovement from '../models/StockMovement.js';
import BOQ from '../models/BOQ.js';
import { generateSequenceId } from '../utils/idGenerator.js';
import { enrichProductWithLiveOffer } from '../utils/estimationEngine.js';
import { appendOrderAudit, ensureAndBuildOrderInvoice } from '../utils/invoiceHelper.js';
import { restockCancelledOrderOnce } from './adminOrderController.js';

function normalizeMobile(rawPhone = '') {
  return String(rawPhone).replace(/[\s()-]/g, '').trim();
}

function isValidMobile(phone) {
  const cleaned = normalizeMobile(phone);
  return /^(\+91)?[6-9]\d{9}$|^\+?\d{10,15}$/.test(cleaned);
}

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build live-priced cart payload directly from MongoDB Product prices & stock.
 */
async function buildHydratedCartPayload(customerId) {
  const cartDoc = await Cart.findOne({ customer: customerId }).lean();
  const rawItems = cartDoc?.items || [];

  if (rawItems.length === 0) {
    return {
      items: [],
      itemCount: 0,
      subtotal: 0,
      applicableCharges: 0,
      gstAmount: 0,
      grandTotal: 0,
      removedUnavailableCount: 0,
    };
  }

  const productIds = rawItems.map((i) => i.product);
  const liveProducts = await Product.find({
    _id: { $in: productIds },
    status: 'Active',
  })
    .populate('category', 'name categoryId')
    .lean();

  const productMap = new Map(liveProducts.map((p) => [String(p._id), enrichProductWithLiveOffer(p)]));

  const hydratedItems = [];
  const cleanDbItems = [];
  let removedUnavailableCount = 0;

  for (const entry of rawItems) {
    const prod = productMap.get(String(entry.product));
    if (!prod || prod.availableQuantity <= 0) {
      removedUnavailableCount += 1;
      continue;
    }

    const clampedQty = Math.min(Math.max(Number(entry.quantity) || 1, 1), prod.availableQuantity);
    const lineTotal = Math.round(prod.effectivePrice * clampedQty * 100) / 100;

    cleanDbItems.push({ product: prod._id, quantity: clampedQty });
    hydratedItems.push({
      product: prod._id,
      productId: prod.productId,
      name: prod.name,
      category: prod.category?.name || 'Construction Material',
      image: prod.image || '',
      unit: prod.unit,
      sellingPrice: prod.sellingPrice,
      discount: prod.effectiveDiscount,
      unitPrice: prod.effectivePrice,
      quantity: clampedQty,
      availableQuantity: prod.availableQuantity,
      stockStatus: prod.stockStatus,
      lineTotal,
    });
  }

  if (removedUnavailableCount > 0 || cleanDbItems.length !== rawItems.length) {
    await Cart.findOneAndUpdate(
      { customer: customerId },
      { $set: { items: cleanDbItems } }
    );
  }

  const subtotal = Math.round(hydratedItems.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
  // Standard site handling & transport fee: ₹450 flat for orders under ₹15,000, free delivery above ₹15,000
  const applicableCharges = subtotal > 0 && subtotal < 15000 ? 450 : 0;
  const grandTotal = Math.round((subtotal + applicableCharges) * 100) / 100;

  return {
    items: hydratedItems,
    itemCount: hydratedItems.reduce((s, i) => s + i.quantity, 0),
    subtotal,
    applicableCharges,
    grandTotal,
    removedUnavailableCount,
  };
}

/**
 * GET /api/customer/profile
 */
export async function getMyProfile(req, res) {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

/**
 * PUT /api/customer/profile
 */
export async function updateMyProfile(req, res, next) {
  try {
    const { name, phone, companyName, address, city, state, pincode } = req.body;

    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Full name must be at least 2 characters long.',
      });
    }

    if (!phone || !isValidMobile(phone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit mobile number.',
      });
    }

    if (pincode && !/^\d{6}$/.test(String(pincode).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Pincode must be a valid 6-digit postal code.',
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          name: String(name).trim(),
          phone: normalizeMobile(phone),
          companyName: companyName !== undefined ? String(companyName).trim() : req.user.companyName,
          address: address !== undefined ? String(address).trim() : req.user.address,
          city: city !== undefined ? String(city).trim() : req.user.city,
          state: state !== undefined ? String(state).trim() : req.user.state,
          pincode: pincode !== undefined ? String(pincode).trim() : req.user.pincode,
        },
      },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/customer/change-password
 */
export async function changeMyPassword(req, res, next) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password, new password, and confirmation are required.',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'New password and confirmation do not match.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
      });
    }

    const isCurrentValid = await user.comparePassword(currentPassword);
    if (!isCurrentValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/cart
 */
export async function getMyCart(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const cart = await buildHydratedCartPayload(req.user._id);
    res.status(200).json({ success: true, data: cart });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/cart/items
 * Add product or increment quantity if already in cart, strictly checking live stock.
 */
export async function addToCart(req, res, next) {
  try {
    const { productId, quantity = 1 } = req.body;
    const requestedQty = Math.max(Number.parseInt(quantity, 10) || 1, 1);

    const product = await Product.findOne({ _id: productId, status: 'Active' });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'This product is no longer available.',
      });
    }

    if (product.availableQuantity <= 0) {
      return res.status(400).json({
        success: false,
        message: `"${product.name}" is currently out of stock.`,
      });
    }

    let cart = await Cart.findOne({ customer: req.user._id });
    if (!cart) {
      cart = new Cart({ customer: req.user._id, items: [] });
    }

    const existingIdx = cart.items.findIndex(
      (item) => String(item.product) === String(product._id)
    );

    const currentQtyInCart = existingIdx >= 0 ? cart.items[existingIdx].quantity : 0;
    const targetQty = currentQtyInCart + requestedQty;

    if (targetQty > product.availableQuantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.availableQuantity} ${product.unit}(s) available for "${product.name}".`,
      });
    }

    if (existingIdx >= 0) {
      cart.items[existingIdx].quantity = targetQty;
    } else {
      cart.items.push({ product: product._id, quantity: targetQty });
    }

    await cart.save();
    const payload = await buildHydratedCartPayload(req.user._id);

    res.status(200).json({
      success: true,
      message: `Added ${requestedQty} ${product.unit}(s) of "${product.name}" to cart.`,
      data: payload,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/customer/cart/items/:productId
 * Set exact cart item quantity while validating live MongoDB stock.
 */
export async function updateCartItemQuantity(req, res, next) {
  try {
    const { productId } = req.params;
    const nextQty = Number.parseInt(req.body.quantity, 10);

    if (Number.isNaN(nextQty)) {
      return res.status(400).json({ success: false, message: 'Valid quantity is required.' });
    }

    const cart = await Cart.findOne({ customer: req.user._id });
    if (!cart) {
      return res.status(404).json({ success: false, message: 'Cart not found.' });
    }

    if (nextQty <= 0) {
      cart.items = cart.items.filter((i) => String(i.product) !== String(productId));
      await cart.save();
      const payload = await buildHydratedCartPayload(req.user._id);
      return res.status(200).json({ success: true, message: 'Item removed from cart.', data: payload });
    }

    const product = await Product.findOne({ _id: productId, status: 'Active' });
    if (!product) {
      cart.items = cart.items.filter((i) => String(i.product) !== String(productId));
      await cart.save();
      return res.status(404).json({ success: false, message: 'Product is no longer available.' });
    }

    if (nextQty > product.availableQuantity) {
      return res.status(400).json({
        success: false,
        message: `Requested quantity (${nextQty}) exceeds available stock (${product.availableQuantity}).`,
      });
    }

    const idx = cart.items.findIndex((i) => String(i.product) === String(productId));
    if (idx === -1) {
      cart.items.push({ product: product._id, quantity: nextQty });
    } else {
      cart.items[idx].quantity = nextQty;
    }

    await cart.save();
    const payload = await buildHydratedCartPayload(req.user._id);

    res.status(200).json({
      success: true,
      message: `Updated quantity for "${product.name}".`,
      data: payload,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/customer/cart/items/:productId
 */
export async function removeCartItem(req, res, next) {
  try {
    const cart = await Cart.findOne({ customer: req.user._id });
    if (cart) {
      cart.items = cart.items.filter(
        (i) => String(i.product) !== String(req.params.productId)
      );
      await cart.save();
    }
    const payload = await buildHydratedCartPayload(req.user._id);
    res.status(200).json({
      success: true,
      message: 'Removed item from cart.',
      data: payload,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/cart/checkout
 * Re-validates stock & live backend prices from MongoDB, creates Order + Payment, clears Cart.
 */
export async function checkoutCart(req, res, next) {
  try {
    const forbiddenKeys = ['cardNumber', 'cvv', 'cardCvv', 'pin', 'bankPassword', 'netbankingPassword'];
    if (forbiddenKeys.some((k) => req.body[k] !== undefined && String(req.body[k]).trim() !== '')) {
      return res.status(400).json({
        success: false,
        message: 'Security policy: Card numbers, CVV, PINs, or banking passwords are not accepted.',
      });
    }

    const {
      address,
      city,
      state,
      pincode,
      phone,
      paymentMethod = 'Cash on Delivery',
    } = req.body;

    const shippingAddress = {
      address: String(address || req.user.address || '').trim(),
      city: String(city || req.user.city || '').trim(),
      state: String(state || req.user.state || '').trim(),
      pincode: String(pincode || req.user.pincode || '').trim(),
      phone: String(phone || req.user.phone || '').trim(),
    };

    if (!shippingAddress.address || !shippingAddress.city || !shippingAddress.pincode) {
      return res.status(400).json({
        success: false,
        message: 'Delivery address, city, and pincode are required for checkout.',
      });
    }

    const cartDoc = await Cart.findOne({ customer: req.user._id }).lean();
    if (!cartDoc || cartDoc.items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Your shopping cart is empty.',
      });
    }

    const now = new Date();
    const orderItems = [];

    for (const item of cartDoc.items) {
      const product = await Product.findOne({ _id: item.product, status: 'Active' }).lean();
      if (!product) {
        return res.status(400).json({
          success: false,
          message: 'One or more products in your cart are no longer available. Please refresh your cart.',
        });
      }
      if (item.quantity > product.availableQuantity || product.availableQuantity <= 0) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product.name}". Available: ${product.availableQuantity} ${product.unit}.`,
        });
      }

      const enriched = enrichProductWithLiveOffer(product, now);
      const lineTotal = Math.round(enriched.effectivePrice * item.quantity * 100) / 100;
      orderItems.push({
        product: product._id,
        productId: product.productId,
        productName: product.name,
        unit: product.unit,
        quantity: item.quantity,
        unitPrice: product.sellingPrice,
        discount: enriched.effectiveDiscount,
        lineTotal,
      });
    }

    const subtotal = Math.round(orderItems.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
    const applicableCharges = subtotal < 15000 ? 450 : 0;
    const totalAmount = Math.round((subtotal + applicableCharges) * 100) / 100;

    const orderId = await generateSequenceId({
      counterKey: 'orderId',
      prefix: 'THC-ORD-',
      model: Order,
      field: 'orderId',
    });

    const order = await Order.create({
      orderId,
      customer: req.user._id,
      customerId: req.user.customerId || '',
      customerName: req.user.name,
      items: orderItems,
      subtotal,
      deliveryCharges: applicableCharges,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount,
      shippingAddress,
      paymentStatus: 'Pending',
      orderStatus: 'Pending',
      stockDeducted: false,
      stockRestored: false,
      internalNotes: applicableCharges
        ? [{ note: `Includes ₹${applicableCharges} delivery handling charge.`, addedByName: 'System Checkout' }]
        : [],
      auditLogs: [
        {
          action: 'ORDER_PLACED',
          detail: `Customer placed order ${orderId} (${paymentMethod})`,
          newState: 'Pending',
          actorId: req.user._id,
          actorName: req.user.name,
          actorRole: 'customer',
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
      customer: req.user._id,
      customerId: req.user.customerId || '',
      customerName: req.user.name,
      paymentMethod,
      amount: totalAmount,
      status: 'Pending',
      isDemoWorkflow: true,
      isVerifiedRecord: false,
      auditLogs: [
        {
          action: 'PAYMENT_INITIALIZED',
          detail: `Demo/Manual ${paymentMethod} payment record created in Pending status`,
          actorId: req.user._id,
          actorName: req.user.name,
        },
      ],
    });

    await Cart.findOneAndUpdate({ customer: req.user._id }, { $set: { items: [] } });

    await Notification.create({
      recipient: req.user._id,
      recipientRole: 'customer',
      title: `Order ${order.orderId} Placed`,
      message: `Your order ${order.orderId} totaling ₹${totalAmount.toLocaleString('en-IN')} is Pending confirmation.`,
      type: 'Order',
      referenceId: order.orderId,
    });

    res.status(201).json({
      success: true,
      message: `Order ${order.orderId} placed successfully!`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/orders
 * Return only orders belonging to the authenticated customer, paired with payment records.
 */
export async function getMyOrders(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const orders = await Order.find({ customer: req.user._id })
      .sort({ orderDate: -1, createdAt: -1 })
      .lean();

    const orderIds = orders.map((o) => o._id);
    const payments = await Payment.find({
      order: { $in: orderIds },
      customer: req.user._id,
    }).lean();

    const paymentMap = new Map(payments.map((p) => [String(p.order), p]));
    const enriched = orders.map((o) => ({
      ...o,
      payment: paymentMap.get(String(o._id)) || null,
    }));

    res.status(200).json({
      success: true,
      data: { orders: enriched },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/orders/:id
 */
export async function getMyOrderById(req, res, next) {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      customer: req.user._id,
    }).lean();

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const payments = await Payment.find({
      order: order._id,
      customer: req.user._id,
    }).lean();

    res.status(200).json({
      success: true,
      data: { order, payments },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/customer/orders/:id/cancel
 * Allow customer cancellation when order is Pending or Confirmed (before Dispatch/Delivery).
 */
export async function cancelMyOrder(req, res, next) {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      customer: req.user._id,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (!['Pending', 'Confirmed'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Orders in "${order.orderStatus}" stage cannot be cancelled online. Please submit a cancellation request or contact support.`,
      });
    }

    if (order.stockDeducted && !order.stockRestored) {
      await restockCancelledOrderOnce(
        order,
        req.user._id,
        `Restocked from customer-cancelled Order ${order.orderId}`
      );
    }

    const reasonText = String(req.body.reason || 'Cancelled by customer').trim();
    const prevOrderStatus = order.orderStatus;
    order.orderStatus = 'Cancelled';
    order.cancellation = {
      requestStatus: 'Approved',
      reason: reasonText,
      requestedAt: new Date(),
      reviewedAt: new Date(),
      reviewNote: 'Auto-approved pre-processing cancellation',
    };
    order.internalNotes.push({
      note: reasonText,
      addedBy: req.user._id,
      addedByName: req.user.name,
    });
    appendOrderAudit(order, {
      action: 'CUSTOMER_CANCELLED',
      detail: reasonText,
      previousState: prevOrderStatus,
      newState: 'Cancelled',
      user: req.user,
    });
    await order.save();

    await Notification.create({
      recipient: req.user._id,
      recipientRole: 'customer',
      title: `Order ${order.orderId} Cancelled`,
      message: `Your cancellation request for order ${order.orderId} has been processed.`,
      type: 'Order',
      referenceId: order.orderId,
    });

    res.status(200).json({
      success: true,
      message: `Order ${order.orderId} cancelled successfully.`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/orders/:id/cancel-request
 * Submit a customer cancellation request for admin review and refund processing.
 */
export async function requestOrderCancellation(req, res, next) {
  try {
    const reason = String(req.body.reason || '').trim();
    if (reason.length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a clear cancellation reason (at least 5 characters).',
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      customer: req.user._id,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (!['Pending', 'Confirmed', 'Processing', 'Ready for Dispatch'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Orders in "${order.orderStatus}" status cannot be requested for cancellation.`,
      });
    }

    if (order.cancellation?.requestStatus === 'Requested') {
      return res.status(409).json({
        success: false,
        message: 'A cancellation request is already pending admin review.',
      });
    }

    order.cancellation = {
      requestStatus: 'Requested',
      reason,
      requestedAt: new Date(),
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: '',
    };
    appendOrderAudit(order, {
      action: 'CANCELLATION_REQUESTED',
      detail: reason,
      previousState: order.orderStatus,
      newState: 'Requested',
      user: req.user,
    });
    await order.save();

    await Notification.create({
      recipient: req.user._id,
      recipientRole: 'customer',
      title: `Cancellation Requested (${order.orderId})`,
      message: `Your cancellation request for Order ${order.orderId} has been submitted for admin review.`,
      type: 'Order',
      referenceId: order.orderId,
    });

    res.status(200).json({
      success: true,
      message: `Cancellation request submitted for Order ${order.orderId}.`,
      data: { order },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/orders/:id/invoice
 * Generate or fetch customer's own verified Order Invoice (403/404 if owned by another user).
 */
export async function getMyOrderInvoice(req, res, next) {
  try {
    const order = await Order.findById(req.params.id).populate(
      'customer',
      'name email phone customerId address city state pincode'
    );
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const ownerId = order.customer?._id || order.customer;
    if (String(ownerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only download invoices for your own orders.',
      });
    }

    const result = await ensureAndBuildOrderInvoice(order, {
      actor: req.user,
      notifyCustomer: false,
    });

    res.status(200).json({
      success: true,
      data: { invoice: result.invoice },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/quotations
 */
export async function getMyQuotations(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const quotations = await Quotation.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ success: true, data: { quotations } });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/quotations
 * Allow customer to request a BOQ / material quotation.
 */
export async function requestQuotation(req, res, next) {
  try {
    const { projectTitle, deliveryAddress, items, notes } = req.body;
    if (!projectTitle || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Project title and at least one material item are required.',
      });
    }

    const quotationId = await generateSequenceId({
      counterKey: 'quotationId',
      prefix: 'THC-QUO-',
      model: Quotation,
      field: 'quotationId',
    });

    const mappedItems = [];
    for (const line of items) {
      const prod = line.product ? await Product.findById(line.product).lean() : null;
      const qty = Math.max(Number(line.requestedQuantity || line.quotedQuantity) || 1, 1);
      const unitPrice = prod ? prod.sellingPrice : Number(line.unitPrice) || 0;
      mappedItems.push({
        product: prod?._id || null,
        productId: prod?.productId || line.productId || '',
        productName: prod?.name || line.productName,
        unit: prod?.unit || line.unit || 'Unit',
        requestedQuantity: qty,
        quotedQuantity: qty,
        unitPrice,
        lineTotal: Math.round(qty * unitPrice * 100) / 100,
      });
    }

    const subtotal = mappedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const taxAmount = Math.round(subtotal * 0.18);
    const totalAmount = subtotal + taxAmount;

    const quotation = await Quotation.create({
      quotationId,
      customer: req.user._id,
      customerId: req.user.customerId || '',
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerPhone: req.user.phone || '',
      projectTitle: String(projectTitle).trim(),
      deliveryAddress: String(deliveryAddress || req.user.address || '').trim(),
      items: mappedItems,
      subtotal,
      taxPercent: 18,
      taxAmount,
      totalAmount,
      notes: String(notes || '').trim(),
      status: 'Pending',
    });

    res.status(201).json({
      success: true,
      message: `Quotation request ${quotation.quotationId} submitted.`,
      data: { quotation },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/customer/quotations/:id/respond
 */
export async function respondToQuotation(req, res, next) {
  try {
    const { decision } = req.body;
    if (!['Accepted', 'Rejected'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be Accepted or Rejected.',
      });
    }

    const quotation = await Quotation.findOne({
      _id: req.params.id,
      customer: req.user._id,
    });
    if (!quotation) {
      return res.status(404).json({ success: false, message: 'Quotation not found.' });
    }

    quotation.status = decision;
    await quotation.save();

    if (quotation.boqRef) {
      await BOQ.findByIdAndUpdate(quotation.boqRef, {
        $set: { status: decision },
      });
    }

    res.status(200).json({
      success: true,
      message: `Quotation ${quotation.quotationId} marked as ${decision}.`,
      data: { quotation },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/consultancy & POST /api/customer/consultancy
 */
export async function getMyConsultancies(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const bookings = await Consultancy.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ success: true, data: { bookings } });
  } catch (error) {
    next(error);
  }
}

export async function createConsultancyBooking(req, res, next) {
  try {
    const { projectType, siteLocation, estimatedAreaSqFt, projectDetails, preferredDate } =
      req.body;

    if (!projectType || !siteLocation || !projectDetails || !preferredDate) {
      return res.status(400).json({
        success: false,
        message: 'Project type, site location, details, and preferred date are required.',
      });
    }

    const bookingId = await generateSequenceId({
      counterKey: 'bookingId',
      prefix: 'THC-CON-',
      model: Consultancy,
      field: 'bookingId',
    });

    const booking = await Consultancy.create({
      bookingId,
      customer: req.user._id,
      customerId: req.user.customerId || '',
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerPhone: req.user.phone || '',
      projectType: String(projectType).trim(),
      siteLocation: String(siteLocation).trim(),
      estimatedAreaSqFt: Number(estimatedAreaSqFt) || 0,
      projectDetails: String(projectDetails).trim(),
      preferredDate: new Date(preferredDate),
      status: 'Pending',
    });

    await Notification.create({
      recipient: req.user._id,
      recipientRole: 'customer',
      title: `Consultancy Request ${booking.bookingId} Submitted`,
      message: `Your civil consultancy request for "${booking.projectType}" is Pending review.`,
      type: 'Consultancy',
      referenceId: booking.bookingId,
    });

    res.status(201).json({
      success: true,
      message: `Consultancy booking ${booking.bookingId} submitted.`,
      data: { booking },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/customer/enquiries & GET /api/customer/enquiries
 * Save customer enquiries / Contact Us form submissions into MongoDB.
 */
export async function submitCustomerEnquiry(req, res, next) {
  try {
    const { name, email, phone, materialCategory, subject, message } = req.body;
    const customerName = String(name || req.user?.name || '').trim();
    const customerEmail = String(email || req.user?.email || '').trim().toLowerCase();
    const customerPhone = String(phone || req.user?.phone || '').trim();

    if (!customerName || !customerEmail || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, subject, and message are required.',
      });
    }

    const enquiryId = await generateSequenceId({
      counterKey: 'enquiryId',
      prefix: 'THC-ENQ-',
      model: Enquiry,
      field: 'enquiryId',
    });

    const enquiry = await Enquiry.create({
      enquiryId,
      customer: req.user?._id || null,
      customerId: req.user?.customerId || '',
      customerName,
      customerEmail,
      customerPhone,
      materialCategory: String(materialCategory || 'General').trim(),
      subject: String(subject).trim(),
      message: String(message).trim(),
      status: 'New',
    });

    if (req.user?._id) {
      await Notification.create({
        recipient: req.user._id,
        recipientRole: 'customer',
        title: `Enquiry ${enquiry.enquiryId} Received`,
        message: `Thank you for contacting Srii Thulasi Trader's regarding "${enquiry.subject}".`,
        type: 'Enquiry',
        referenceId: enquiry.enquiryId,
      });
    }

    res.status(201).json({
      success: true,
      message: `Your enquiry (${enquiry.enquiryId}) has been received. Our team will respond shortly.`,
      data: { enquiry },
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyEnquiries(req, res, next) {
  try {
    const enquiries = await Enquiry.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.status(200).json({ success: true, data: { enquiries } });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/customer/notifications
 */
export async function getMyNotifications(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.status(200).json({ success: true, data: { notifications, unreadCount } });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/customer/notifications/:id/read
 */
export async function markNotificationRead(req, res, next) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { $set: { isRead: true } },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.status(200).json({ success: true, data: { notification } });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/customer/notifications/read-all
 */
export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/catalog/products
 * Live construction catalog with search, category, price range, stock, discount filters, sorting, and pagination.
 */
export async function getLiveCatalog(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const now = new Date();
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || 'All').trim();
    const stockStatus = String(req.query.stockStatus || 'All').trim();
    const discountedOnly = req.query.discountedOnly === 'true';
    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
    const sortBy = String(req.query.sortBy || 'latest').trim();
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 100, 1), 200);

    const [categories, productCounts, allActiveProducts] = await Promise.all([
      Category.find({ status: 'Active' }).sort({ name: 1 }).lean(),
      Product.aggregate([
        { $match: { status: 'Active' } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
      Product.find({ status: 'Active' })
        .populate('category', 'name categoryId')
        .populate('supplier', 'companyName')
        .lean(),
    ]);

    const countMap = new Map(productCounts.map((c) => [String(c._id), c.count]));
    const enrichedCategories = categories.map((cat) => ({
      ...cat,
      productCount: countMap.get(String(cat._id)) || 0,
    }));

    const searchRegex = search ? new RegExp(escapeRegex(search), 'i') : null;

    let filtered = allActiveProducts
      .map((p) => enrichProductWithLiveOffer(p, now))
      .filter((p) => {
        if (searchRegex) {
          const hit =
            searchRegex.test(p.name) ||
            searchRegex.test(p.brand || '') ||
            searchRegex.test(p.productId) ||
            searchRegex.test(p.category?.name || '') ||
            searchRegex.test(p.description || '');
          if (!hit) return false;
        }
        if (category && category !== 'All') {
          const catMatch =
            String(p.category?._id || p.category) === category ||
            (p.category?.name || '').toLowerCase() === category.toLowerCase();
          if (!catMatch) return false;
        }
        if (stockStatus && stockStatus !== 'All' && p.stockStatus !== stockStatus) {
          return false;
        }
        if (discountedOnly && p.effectiveDiscount <= 0) {
          return false;
        }
        if (minPrice !== null && !Number.isNaN(minPrice) && p.effectivePrice < minPrice) {
          return false;
        }
        if (maxPrice !== null && !Number.isNaN(maxPrice) && p.effectivePrice > maxPrice) {
          return false;
        }
        return true;
      });

    if (sortBy === 'price_asc') {
      filtered.sort((a, b) => a.effectivePrice - b.effectivePrice);
    } else if (sortBy === 'price_desc') {
      filtered.sort((a, b) => b.effectivePrice - a.effectivePrice);
    } else if (sortBy === 'name_asc') {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    const total = filtered.length;
    const totalPages = Math.max(Math.ceil(total / limit), 1);
    const safePage = Math.min(page, totalPages);
    const pagedProducts = filtered.slice((safePage - 1) * limit, safePage * limit);

    res.status(200).json({
      success: true,
      data: {
        categories: enrichedCategories,
        products: pagedProducts,
        pagination: {
          page: safePage,
          limit,
          total,
          totalPages,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/catalog/products/:id
 * Single product detail with live pricing & related products from the same category.
 */
export async function getLiveProductDetail(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    const now = new Date();
    const product = await Product.findOne({ _id: req.params.id, status: 'Active' })
      .populate('category', 'name categoryId description')
      .populate('supplier', 'companyName city')
      .lean();

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found or currently unavailable.',
      });
    }

    const relatedRaw = await Product.find({
      _id: { $ne: product._id },
      status: 'Active',
      category: product.category?._id || product.category,
    })
      .populate('category', 'name categoryId')
      .limit(4)
      .lean();

    const fallbackRaw =
      relatedRaw.length < 4
        ? await Product.find({
            _id: { $nin: [product._id, ...relatedRaw.map((r) => r._id)] },
            status: 'Active',
          })
            .populate('category', 'name categoryId')
            .limit(4 - relatedRaw.length)
            .lean()
        : [];

    res.status(200).json({
      success: true,
      data: {
        product: enrichProductWithLiveOffer(product, now),
        relatedProducts: [...relatedRaw, ...fallbackRaw].map((p) =>
          enrichProductWithLiveOffer(p, now)
        ),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/catalog/company
 * Expose admin-configured public company contact & branding settings.
 */
export async function getPublicCompanyInfo(_req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    let settings = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
    if (!settings) {
      settings = await CompanySetting.create({ key: 'thulasy_settings' });
    }

    res.status(200).json({
      success: true,
      data: {
        companyName: settings.companyName,
        ownerName: settings.ownerName || 'V. K. Karthik',
        subtitle: settings.subtitle,
        logoUrl: settings.logoUrl,
        contactEmail: settings.contactEmail,
        supportEmail: settings.supportEmail,
        contactPhone: settings.contactPhone,
        alternatePhone: settings.alternatePhone,
        gstNumber: settings.gstNumber,
        address: settings.address,
        city: settings.city,
        state: settings.state,
        pincode: settings.pincode,
      },
    });
  } catch (error) {
    next(error);
  }
}
