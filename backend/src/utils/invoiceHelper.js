import CompanySetting from '../models/CompanySetting.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import { generateSequenceId } from './idGenerator.js';

/**
 * Append a structured audit entry to an Order document (mutates in-memory array before save).
 */
export function appendOrderAudit(order, { action, detail, previousState = '', newState = '', user }) {
  if (!Array.isArray(order.auditLogs)) {
    order.auditLogs = [];
  }
  order.auditLogs.push({
    action,
    detail,
    previousState: String(previousState || ''),
    newState: String(newState || ''),
    actorId: user?._id || null,
    actorName: user?.name || 'System',
    actorRole: user?.role || 'system',
    timestamp: new Date(),
  });
}

/**
 * Generate (if absent) and assemble a server-validated Invoice payload for an Order.
 */
export async function ensureAndBuildOrderInvoice(orderIdOrDoc, { actor = null, notifyCustomer = false } = {}) {
  const order =
    typeof orderIdOrDoc === 'string'
      ? await Order.findById(orderIdOrDoc).populate(
          'customer',
          'name email phone customerId address city state pincode'
        )
      : orderIdOrDoc;

  if (!order) return null;

  let company = await CompanySetting.findOne({ key: 'thulasy_settings' }).lean();
  if (!company) {
    company = await CompanySetting.create({ key: 'thulasy_settings' });
  }

  let freshlyGenerated = false;
  if (!order.invoice?.invoiceNumber) {
    const invoiceNumber = await generateSequenceId({
      counterKey: 'invoiceNumber',
      prefix: 'THC-INV-',
      model: Order,
      field: 'invoice.invoiceNumber',
    });

    const billingParts = order.customer
      ? [
          order.customer.address,
          order.customer.city,
          order.customer.state,
          order.customer.pincode,
        ].filter(Boolean)
      : [];
    const shippingParts = [
      order.shippingAddress?.address,
      order.shippingAddress?.city,
      order.shippingAddress?.state,
      order.shippingAddress?.pincode,
    ].filter(Boolean);

    order.invoice = {
      invoiceNumber,
      generatedAt: new Date(),
      billingAddress: billingParts.join(', ') || shippingParts.join(', ') || 'Registered Address',
    };

    appendOrderAudit(order, {
      action: 'INVOICE_GENERATED',
      detail: `Generated invoice ${invoiceNumber}`,
      newState: invoiceNumber,
      user: actor,
    });
    await order.save();
    freshlyGenerated = true;

    if (notifyCustomer) {
      await Notification.create({
        recipient: order.customer?._id || order.customer,
        recipientRole: 'customer',
        title: `Invoice ${invoiceNumber} Available`,
        message: `Tax invoice ${invoiceNumber} for Order ${order.orderId} is now ready to view and download.`,
        type: 'Order',
        referenceId: order.orderId,
      });
    }
  }

  const payment = await Payment.findOne({ order: order._id }).sort({ createdAt: -1 }).lean();

  // Compute server-verified subtotal, delivery charge, and tax totals
  const itemsSubtotal =
    Math.round(
      (order.items || []).reduce(
        (sum, it) => sum + (Number(it.lineTotal) || Number(it.quantity) * Number(it.unitPrice)),
        0
      ) * 100
    ) / 100;

  const subtotal = order.subtotal > 0 ? order.subtotal : itemsSubtotal;
  const taxPercent = Number(order.taxPercent || 0);
  const taxAmount = Number(order.taxAmount || 0);
  const deliveryCharges =
    order.deliveryCharges > 0
      ? order.deliveryCharges
      : Math.max(Math.round((order.totalAmount - subtotal - taxAmount) * 100) / 100, 0);
  const grandTotal =
    Math.round((subtotal + deliveryCharges + taxAmount) * 100) / 100 || order.totalAmount;

  const shippingAddressText = [
    order.shippingAddress?.address,
    order.shippingAddress?.city,
    order.shippingAddress?.state,
    order.shippingAddress?.pincode,
  ]
    .filter(Boolean)
    .join(', ');

  return {
    freshlyGenerated,
    invoice: {
      invoiceNumber: order.invoice.invoiceNumber,
      invoiceDate: order.invoice.generatedAt || order.orderDate,
      orderMongoId: order._id,
      orderId: order.orderId,
      orderDate: order.orderDate,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod: payment?.paymentMethod || 'Manual / Bank Settlement',
      transactionReference: payment?.transactionReference || '',
      isDemoWorkflow: payment?.isDemoWorkflow !== false,
      company: {
        companyName: company.companyName,
        ownerName: company.ownerName || 'V. K. Karthik',
        subtitle: company.subtitle,
        logoUrl: company.logoUrl || '',
        contactEmail: company.contactEmail,
        supportEmail: company.supportEmail,
        contactPhone: company.contactPhone,
        gstNumber: company.gstNumber,
        address: [company.address, company.city, company.state, company.pincode]
          .filter(Boolean)
          .join(', '),
      },
      customer: {
        customerId: order.customerId || order.customer?.customerId || '',
        name: order.customerName || order.customer?.name || 'Customer',
        email: order.customer?.email || '',
        phone: order.shippingAddress?.phone || order.customer?.phone || '',
        billingAddress: order.invoice.billingAddress || shippingAddressText,
        deliveryAddress: shippingAddressText || order.invoice.billingAddress,
      },
      items: (order.items || []).map((it) => ({
        productId: it.productId,
        productName: it.productName,
        unit: it.unit,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discount: it.discount || 0,
        lineTotal: it.lineTotal,
      })),
      subtotal,
      deliveryCharges,
      taxPercent,
      taxAmount,
      grandTotal,
      deliveryRef: order.delivery?.deliveryRef || '',
    },
  };
}
