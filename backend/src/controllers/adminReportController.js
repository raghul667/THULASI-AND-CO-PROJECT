import Order from '../models/Order.js';
import User from '../models/User.js';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import Payment from '../models/Payment.js';
import Supplier from '../models/Supplier.js';
import Quotation from '../models/Quotation.js';
import Consultancy from '../models/Consultancy.js';
import BOQ from '../models/BOQ.js';

function resolveDateRange({ period = 'monthly', startDate, endDate }) {
  const now = new Date();
  let start = null;
  let end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (period === 'daily') {
    start = new Date(now);
    start.setHours(0, 0, 0, 0);
  } else if (period === 'weekly') {
    start = new Date(now);
    start.setDate(start.getDate() - 7);
    start.setHours(0, 0, 0, 0);
  } else if (period === 'monthly') {
    start = new Date(now);
    start.setDate(start.getDate() - 30);
    start.setHours(0, 0, 0, 0);
  } else if (period === 'custom') {
    if (startDate) {
      start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
    }
    if (endDate) {
      end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
    }
  }

  return start ? { $gte: start, $lte: end } : null;
}

function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatDateStr(val) {
  if (!val) return '—';
  return new Date(val).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * GET /api/admin/reports
 * Generate real MongoDB reports across all 9 business domains.
 */
export async function generateAdminReport(req, res, next) {
  try {
    const type = String(req.query.type || 'sales').toLowerCase();
    const period = String(req.query.period || 'all').toLowerCase();
    const search = String(req.query.search || '').trim();
    const dateRange = resolveDateRange({
      period,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    });
    const regex = search ? new RegExp(escapeRegex(search), 'i') : null;

    let reportTitle = 'Sales Report';
    let columns = [];
    let rows = [];
    let chartData = [];
    let summary = {};

    if (type === 'sales' || type === 'order') {
      reportTitle = type === 'sales' ? 'Sales Revenue Report' : 'Orders Fulfillment Report';
      const filter = {};
      if (dateRange) filter.orderDate = dateRange;
      if (type === 'sales') filter.orderStatus = { $ne: 'Cancelled' };
      if (regex) filter.$or = [{ orderId: regex }, { customerName: regex }, { customerId: regex }];

      const orders = await Order.find(filter).sort({ orderDate: -1 }).lean();
      columns = ['Order ID', 'Customer ID', 'Customer Name', 'Date', 'Items', 'Amount (INR)', 'Payment', 'Status'];
      rows = orders.map((o) => ({
        id: o.orderId,
        customerId: o.customerId || '—',
        customerName: o.customerName,
        date: formatDateStr(o.orderDate),
        itemsCount: o.items?.length || 0,
        amount: o.totalAmount,
        paymentStatus: o.paymentStatus,
        orderStatus: o.orderStatus,
      }));

      const totalAmount = orders.reduce((s, o) => s + (o.totalAmount || 0), 0);
      summary = {
        totalRecords: orders.length,
        totalValue: totalAmount,
        deliveredCount: orders.filter((o) => o.orderStatus === 'Delivered').length,
      };

      const grouped = new Map();
      for (const o of orders) {
        const key = o.orderStatus;
        grouped.set(key, (grouped.get(key) || 0) + (type === 'sales' ? o.totalAmount : 1));
      }
      chartData = Array.from(grouped.entries()).map(([label, value]) => ({ label, value }));
    } else if (type === 'customer') {
      reportTitle = 'Customer Registrations Report';
      const filter = { role: 'customer' };
      if (dateRange) filter.createdAt = dateRange;
      if (regex) {
        filter.$or = [{ customerId: regex }, { name: regex }, { email: regex }, { city: regex }];
      }
      const customers = await User.find(filter)
        .select('customerId name email phone city status createdAt')
        .sort({ createdAt: -1 })
        .lean();

      columns = ['Customer ID', 'Name', 'Email', 'Mobile', 'City', 'Status', 'Registered'];
      rows = customers.map((c) => ({
        customerId: c.customerId || '—',
        name: c.name,
        email: c.email,
        phone: c.phone || '—',
        city: c.city || '—',
        status: c.status || 'Active',
        registered: formatDateStr(c.createdAt),
      }));
      summary = {
        totalRecords: customers.length,
        active: customers.filter((c) => (c.status || 'Active') === 'Active').length,
      };
      chartData = ['Active', 'Inactive', 'Blocked'].map((st) => ({
        label: st,
        value: customers.filter((c) => (c.status || 'Active') === st).length,
      }));
    } else if (type === 'product') {
      reportTitle = 'Product Catalog & Margin Report';
      const filter = {};
      if (dateRange) filter.createdAt = dateRange;
      if (regex) filter.$or = [{ productId: regex }, { name: regex }];
      const products = await Product.find(filter)
        .populate('category', 'name')
        .sort({ name: 1 })
        .lean();

      columns = ['Product ID', 'Name', 'Category', 'Unit', 'Purchase (INR)', 'Selling (INR)', 'Stock', 'Status'];
      rows = products.map((p) => ({
        productId: p.productId,
        name: p.name,
        category: p.category?.name || '—',
        unit: p.unit,
        purchasePrice: p.purchasePrice,
        sellingPrice: p.sellingPrice,
        availableQuantity: p.availableQuantity,
        stockStatus: p.stockStatus,
      }));
      summary = {
        totalRecords: products.length,
        inventoryValuation: products.reduce(
          (sum, p) => sum + (p.purchasePrice || 0) * (p.availableQuantity || 0),
          0
        ),
      };
      const catAgg = new Map();
      for (const p of products) {
        const k = p.category?.name || 'Other';
        catAgg.set(k, (catAgg.get(k) || 0) + 1);
      }
      chartData = Array.from(catAgg.entries()).map(([label, value]) => ({ label, value }));
    } else if (type === 'inventory') {
      reportTitle = 'Inventory Stock Movement Report';
      const filter = {};
      if (dateRange) filter.createdAt = dateRange;
      if (regex) filter.$or = [{ productId: regex }, { productName: regex }, { reason: regex }];
      const movements = await StockMovement.find(filter).sort({ createdAt: -1 }).lean();

      columns = ['Product ID', 'Product Name', 'Type', 'Delta', 'Prev Qty', 'New Qty', 'Reason', 'Date'];
      rows = movements.map((m) => ({
        productId: m.productId,
        productName: m.productName,
        type: m.type,
        quantityChange: m.quantityChange,
        previousQuantity: m.previousQuantity,
        newQuantity: m.newQuantity,
        reason: m.reason,
        date: formatDateStr(m.createdAt),
      }));
      summary = { totalRecords: movements.length };
      const moveAgg = new Map();
      for (const m of movements) {
        moveAgg.set(m.type, (moveAgg.get(m.type) || 0) + 1);
      }
      chartData = Array.from(moveAgg.entries()).map(([label, value]) => ({ label, value }));
    } else if (type === 'payment') {
      reportTitle = 'Payments & Transactions Report';
      const filter = {};
      if (dateRange) filter.paymentDate = dateRange;
      if (regex) {
        filter.$or = [{ paymentId: regex }, { orderId: regex }, { customerName: regex }, { transactionReference: regex }];
      }
      const payments = await Payment.find(filter).sort({ paymentDate: -1 }).lean();
      columns = ['Payment ID', 'Order ID', 'Customer', 'Method', 'Reference', 'Amount (INR)', 'Date', 'Status'];
      rows = payments.map((p) => ({
        paymentId: p.paymentId,
        orderId: p.orderId,
        customerName: p.customerName,
        paymentMethod: p.paymentMethod,
        reference: p.transactionReference || '—',
        amount: p.amount,
        date: formatDateStr(p.paymentDate),
        status: p.status,
      }));
      summary = {
        totalRecords: payments.length,
        successfulTotal: payments
          .filter((p) => p.status === 'Successful')
          .reduce((s, p) => s + p.amount, 0),
      };
      chartData = ['Successful', 'Pending', 'Failed', 'Partially Refunded', 'Refunded'].map((st) => ({
        label: st,
        value: payments
          .filter((p) => p.status === st)
          .reduce((s, p) => s + p.amount, 0),
      }));
    } else if (type === 'supplier') {
      reportTitle = 'Supplier Network Report';
      const filter = {};
      if (dateRange) filter.createdAt = dateRange;
      if (regex) filter.$or = [{ supplierId: regex }, { companyName: regex }, { city: regex }];
      const suppliers = await Supplier.find(filter)
        .populate('suppliedCategories', 'name')
        .sort({ companyName: 1 })
        .lean();
      columns = ['Supplier ID', 'Company Name', 'Contact Name', 'Email', 'City', 'Categories', 'Status'];
      rows = suppliers.map((s) => ({
        supplierId: s.supplierId,
        companyName: s.companyName,
        name: s.name,
        email: s.email,
        city: s.city,
        categories: (s.suppliedCategories || []).map((c) => c.name).join(', ') || '—',
        status: s.status,
      }));
      summary = { totalRecords: suppliers.length };
      chartData = ['Active', 'Inactive'].map((st) => ({
        label: st,
        value: suppliers.filter((s) => s.status === st).length,
      }));
    } else if (type === 'quotation') {
      reportTitle = 'Quotations Pipeline Report';
      const filter = {};
      if (dateRange) filter.createdAt = dateRange;
      if (regex) filter.$or = [{ quotationId: regex }, { customerName: regex }, { projectTitle: regex }];
      const quotes = await Quotation.find(filter).sort({ createdAt: -1 }).lean();
      columns = ['Quotation ID', 'Customer', 'Project Title', 'Subtotal (INR)', 'Total (INR)', 'Valid Until', 'Status'];
      rows = quotes.map((q) => ({
        quotationId: q.quotationId,
        customerName: q.customerName,
        projectTitle: q.projectTitle,
        subtotal: q.subtotal,
        totalAmount: q.totalAmount,
        validUntil: formatDateStr(q.validUntil),
        status: q.status,
      }));
      summary = {
        totalRecords: quotes.length,
        totalQuotedValue: quotes.reduce((s, q) => s + (q.totalAmount || 0), 0),
      };
      const qAgg = new Map();
      for (const q of quotes) {
        qAgg.set(q.status, (qAgg.get(q.status) || 0) + 1);
      }
      chartData = Array.from(qAgg.entries()).map(([label, value]) => ({ label, value }));
    } else if (type === 'consultancy') {
      reportTitle = 'Consultancy Bookings Report';
      const filter = {};
      if (dateRange) filter.preferredDate = dateRange;
      if (regex) filter.$or = [{ bookingId: regex }, { customerName: regex }, { projectType: regex }];
      const bookings = await Consultancy.find(filter).sort({ preferredDate: -1 }).lean();
      columns = ['Booking ID', 'Customer', 'Project Type', 'Location', 'Preferred Date', 'Consultant', 'Status'];
      rows = bookings.map((b) => ({
        bookingId: b.bookingId,
        customerName: b.customerName,
        projectType: b.projectType,
        siteLocation: b.siteLocation,
        preferredDate: formatDateStr(b.preferredDate),
        consultant: b.assignedConsultant || 'Unassigned',
        status: b.status,
      }));
      summary = { totalRecords: bookings.length };
      const cAgg = new Map();
      for (const b of bookings) {
        cAgg.set(b.status, (cAgg.get(b.status) || 0) + 1);
      }
      chartData = Array.from(cAgg.entries()).map(([label, value]) => ({ label, value }));
    } else if (type === 'boq') {
      reportTitle = 'Construction BOQ & Estimates Report';
      const filter = {};
      if (dateRange) filter.createdAt = dateRange;
      if (regex) {
        filter.$or = [
          { boqId: regex },
          { customerName: regex },
          { 'projectDetails.projectName': regex },
          { 'projectDetails.projectLocation': regex },
        ];
      }
      const boqs = await BOQ.find(filter).sort({ createdAt: -1 }).lean();
      columns = ['BOQ ID', 'Customer', 'Project Name', 'Area (sq.ft)', 'Floors', 'Quality', 'Grand Total (INR)', 'Status'];
      rows = boqs.map((b) => ({
        boqId: b.boqId,
        customerName: b.customerName,
        projectName: b.projectDetails?.projectName || '—',
        area: b.projectDetails?.builtUpAreaSqFt || 0,
        floors: b.projectDetails?.floors || 1,
        quality: b.projectDetails?.quality || 'Standard',
        grandTotal: b.grandTotal,
        status: b.status,
      }));
      summary = {
        totalRecords: boqs.length,
        totalEstimatedValue: boqs.reduce((s, b) => s + (b.grandTotal || 0), 0),
      };
      const bAgg = new Map();
      for (const b of boqs) {
        bAgg.set(b.status, (bAgg.get(b.status) || 0) + 1);
      }
      chartData = Array.from(bAgg.entries()).map(([label, value]) => ({ label, value }));
    } else if (type === 'delivery') {
      reportTitle = 'Delivery & Dispatch Performance Report';
      const filter = { orderStatus: { $ne: 'Cancelled' } };
      if (dateRange) filter.orderDate = dateRange;
      if (regex) {
        filter.$or = [
          { orderId: regex },
          { customerName: regex },
          { 'delivery.deliveryRef': regex },
          { 'delivery.personName': regex },
        ];
      }
      const orders = await Order.find(filter).sort({ orderDate: -1 }).lean();
      columns = ['Order ID', 'Delivery Ref', 'Customer', 'Driver', 'Vehicle', 'Dispatch Date', 'Expected Date', 'Delivery Status'];
      rows = orders.map((o) => ({
        orderId: o.orderId,
        deliveryRef: o.delivery?.deliveryRef || 'Not Assigned',
        customerName: o.customerName,
        driver: o.delivery?.personName ? `${o.delivery.personName} (${o.delivery.personPhone || '-'})` : '—',
        vehicle: o.delivery?.vehicleDetails || '—',
        dispatchDate: formatDateStr(o.delivery?.dispatchDate),
        expectedDate: formatDateStr(o.delivery?.expectedDeliveryDate),
        deliveryStatus: o.delivery?.status || 'Not Assigned',
      }));
      summary = {
        totalRecords: orders.length,
        deliveredCount: orders.filter((o) => o.delivery?.status === 'Delivered').length,
        inTransitCount: orders.filter((o) => ['Assigned', 'Preparing', 'Dispatched', 'In Transit'].includes(o.delivery?.status)).length,
        failedCount: orders.filter((o) => o.delivery?.status === 'Delivery Failed').length,
      };
      const dAgg = new Map();
      for (const o of orders) {
        const key = o.delivery?.status || 'Not Assigned';
        dAgg.set(key, (dAgg.get(key) || 0) + 1);
      }
      chartData = Array.from(dAgg.entries()).map(([label, value]) => ({ label, value }));
    } else if (type === 'refunds') {
      reportTitle = 'Cancellation & Refund Report';
      const orderFilter = {
        $or: [
          { orderStatus: 'Cancelled' },
          { 'cancellation.requestStatus': { $in: ['Requested', 'Approved', 'Rejected'] } },
          { paymentStatus: { $in: ['Refunded', 'Partially Refunded'] } },
        ],
      };
      if (dateRange) orderFilter.orderDate = dateRange;
      const cancelledOrders = await Order.find(orderFilter).sort({ orderDate: -1 }).lean();
      const orderIds = cancelledOrders.map((o) => o._id);
      const payments = await Payment.find({ order: { $in: orderIds } }).lean();
      const payMap = new Map(payments.map((p) => [String(p.order), p]));

      const filtered = regex
        ? cancelledOrders.filter(
            (o) =>
              regex.test(o.orderId) ||
              regex.test(o.customerName) ||
              regex.test(o.cancellation?.reason || '')
          )
        : cancelledOrders;

      columns = ['Order ID', 'Customer', 'Cancel Status', 'Reason', 'Order Total (INR)', 'Refunded (INR)', 'Refund Ref', 'Payment Status'];
      rows = filtered.map((o) => {
        const pay = payMap.get(String(o._id));
        const refAmt = pay?.refundAmount > 0 ? pay.refundAmount : o.paymentStatus === 'Refunded' ? pay?.amount || o.totalAmount : 0;
        return {
          orderId: o.orderId,
          customerName: o.customerName,
          cancelStatus: o.cancellation?.requestStatus || (o.orderStatus === 'Cancelled' ? 'Approved' : 'None'),
          reason: o.cancellation?.reason || 'Admin/Customer Cancellation',
          orderTotal: o.totalAmount,
          refundedAmount: refAmt,
          refundRef: pay?.refundReference || '—',
          paymentStatus: o.paymentStatus,
        };
      });
      summary = {
        totalRecords: rows.length,
        totalRefundedValue: rows.reduce((s, r) => s + (Number(r.refundedAmount) || 0), 0),
      };
      const cAgg = new Map();
      for (const r of rows) {
        cAgg.set(r.cancelStatus, (cAgg.get(r.cancelStatus) || 0) + 1);
      }
      chartData = Array.from(cAgg.entries()).map(([label, value]) => ({ label, value }));
    }

    res.status(200).json({
      success: true,
      data: {
        reportType: type,
        reportTitle,
        period,
        columns,
        rows,
        summary,
        chartData,
      },
    });
  } catch (error) {
    next(error);
  }
}
