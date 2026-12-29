import User from '../models/User.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Supplier from '../models/Supplier.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Enquiry from '../models/Enquiry.js';
import StockMovement from '../models/StockMovement.js';
import PriceHistory from '../models/PriceHistory.js';
import Consultancy from '../models/Consultancy.js';
import BOQ from '../models/BOQ.js';

function getLastNMonthsBuckets(n = 6) {
  const buckets = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    buckets.push({ key, label });
  }
  return buckets;
}

/**
 * GET /api/admin/dashboard/analytics
 * Aggregate live MongoDB metrics, 6 chart datasets, alerts, tables, and activity logs.
 */
export async function getDashboardAnalytics(_req, res, next) {
  try {
    const buckets = getLastNMonthsBuckets(6);
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [
      totalCustomers,
      totalProducts,
      totalCategories,
      totalSuppliers,
      totalOrders,
      pendingOrders,
      completedOrders,
      lowStockProducts,
      outOfStockProducts,
      inStockProducts,
      revenueAgg,
      monthlyOrdersAgg,
      monthlyPaymentsAgg,
      categoryDistAgg,
      monthlyCustomersAgg,
      recentOrders,
      recentCustomers,
      recentEnquiries,
      lowStockAlerts,
      recentMovements,
      recentPriceChanges,
      recentConsultancies,
      totalBoqs,
      pendingBoqRequests,
      recentBoqs,
      processingOrders,
      shippedOrders,
      cancelledOrders,
      pendingCancellations,
      paymentAggAll,
      deliveryCountsAgg,
    ] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      Product.countDocuments(),
      Category.countDocuments(),
      Supplier.countDocuments(),
      Order.countDocuments(),
      Order.countDocuments({ orderStatus: 'Pending' }),
      Order.countDocuments({ orderStatus: 'Delivered' }),
      Product.countDocuments({ stockStatus: 'Low Stock' }),
      Product.countDocuments({ stockStatus: 'Out of Stock' }),
      Product.countDocuments({ stockStatus: 'In Stock' }),
      Payment.aggregate([
        { $match: { status: 'Successful' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Order.aggregate([
        { $match: { orderDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$orderDate' } },
            orders: { $sum: 1 },
            sales: {
              $sum: { $cond: [{ $ne: ['$orderStatus', 'Cancelled'] }, '$totalAmount', 0] },
            },
            completed: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'Delivered'] }, 1, 0] },
            },
            pending: {
              $sum: { $cond: [{ $eq: ['$orderStatus', 'Pending'] }, 1, 0] },
            },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { paymentDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
            collected: {
              $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, '$amount', 0] },
            },
            pending: {
              $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, '$amount', 0] },
            },
          },
        },
      ]),
      Product.aggregate([
        {
          $lookup: {
            from: 'categories',
            localField: 'category',
            foreignField: '_id',
            as: 'catDoc',
          },
        },
        { $unwind: { path: '$catDoc', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ['$catDoc.name', 'Uncategorized'] },
            products: { $sum: 1 },
            stockUnits: { $sum: '$availableQuantity' },
          },
        },
        { $sort: { products: -1 } },
      ]),
      User.aggregate([
        { $match: { role: 'customer', createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            registrations: { $sum: 1 },
          },
        },
      ]),
      Order.find()
        .select('orderId customerId customerName totalAmount orderStatus paymentStatus orderDate')
        .sort({ orderDate: -1 })
        .limit(6)
        .lean(),
      User.find({ role: 'customer' })
        .select('customerId name email phone status createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Enquiry.find()
        .select('enquiryId customerName subject materialCategory status createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      Product.find({ stockStatus: { $in: ['Low Stock', 'Out of Stock'] } })
        .populate('category', 'name')
        .select('productId name availableQuantity minStockLevel stockStatus unit category')
        .sort({ availableQuantity: 1 })
        .limit(8)
        .lean(),
      StockMovement.find().sort({ createdAt: -1 }).limit(5).lean(),
      PriceHistory.find().sort({ createdAt: -1 }).limit(4).lean(),
      Consultancy.find().sort({ updatedAt: -1 }).limit(4).lean(),
      BOQ.countDocuments(),
      BOQ.countDocuments({ status: { $in: ['Submitted', 'Under Review'] } }),
      BOQ.find().select('boqId customerName projectDetails.projectName status updatedAt').sort({ updatedAt: -1 }).limit(4).lean(),
      Order.countDocuments({ orderStatus: { $in: ['Confirmed', 'Processing', 'Ready for Dispatch'] } }),
      Order.countDocuments({ orderStatus: { $in: ['Shipped', 'Dispatched'] } }),
      Order.countDocuments({ orderStatus: 'Cancelled' }),
      Order.countDocuments({ 'cancellation.requestStatus': 'Requested' }),
      Payment.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            amount: { $sum: '$amount' },
            refunded: {
              $sum: {
                $cond: [
                  { $gt: ['$refundAmount', 0] },
                  '$refundAmount',
                  { $cond: [{ $eq: ['$status', 'Refunded'] }, '$amount', 0] },
                ],
              },
            },
          },
        },
      ]),
      Order.aggregate([
        { $group: { _id: { $ifNull: ['$delivery.status', 'Not Assigned'] }, count: { $sum: 1 } } },
      ]),
    ]);

    const orderMap = new Map(monthlyOrdersAgg.map((m) => [m._id, m]));
    const payMap = new Map(monthlyPaymentsAgg.map((m) => [m._id, m]));
    const custMap = new Map(monthlyCustomersAgg.map((m) => [m._id, m]));

    const monthlySalesChart = buckets.map((b) => ({
      month: b.label,
      sales: orderMap.get(b.key)?.sales || 0,
      revenue: payMap.get(b.key)?.collected || 0,
    }));

    const monthlyOrderStatsChart = buckets.map((b) => ({
      month: b.label,
      total: orderMap.get(b.key)?.orders || 0,
      completed: orderMap.get(b.key)?.completed || 0,
      pending: orderMap.get(b.key)?.pending || 0,
    }));

    const revenueAnalyticsChart = buckets.map((b) => ({
      month: b.label,
      collected: payMap.get(b.key)?.collected || 0,
      pending: payMap.get(b.key)?.pending || 0,
    }));

    const customerRegistrationChart = buckets.map((b) => ({
      month: b.label,
      registrations: custMap.get(b.key)?.registrations || 0,
    }));

    const categoryDistributionChart = categoryDistAgg.map((c) => ({
      category: c._id,
      products: c.products,
      stockUnits: c.stockUnits,
    }));

    const stockAvailabilityChart = [
      { status: 'In Stock', count: inStockProducts },
      { status: 'Low Stock', count: lowStockProducts },
      { status: 'Out of Stock', count: outOfStockProducts },
    ];

    const latestActivities = [
      ...recentMovements.map((m) => ({
        id: `stk-${m._id}`,
        type: 'Stock',
        title: `${m.type}: ${m.productName}`,
        detail: `${m.previousQuantity} → ${m.newQuantity} (${m.reason})`,
        timestamp: m.createdAt,
      })),
      ...recentPriceChanges.map((p) => ({
        id: `prc-${p._id}`,
        type: 'Pricing',
        title: `${p.changeType}: ${p.productName}`,
        detail: `₹${p.previousPrice} → ₹${p.newPrice} (${p.newDiscount}% off)`,
        timestamp: p.createdAt,
      })),
      ...recentConsultancies.map((c) => ({
        id: `con-${c._id}`,
        type: 'Consultancy',
        title: `Booking ${c.bookingId}: ${c.status}`,
        detail: `${c.customerName} — ${c.projectType}`,
        timestamp: c.updatedAt,
      })),
      ...recentBoqs.map((b) => ({
        id: `boq-${b._id}`,
        type: 'BOQ',
        title: `BOQ ${b.boqId}: ${b.status}`,
        detail: `${b.customerName} — ${b.projectDetails?.projectName || 'Cost Estimate'}`,
        timestamp: b.updatedAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 10);

    const totalRevenue = revenueAgg[0]?.total || 0;

    const payStatsMap = new Map(paymentAggAll.map((p) => [p._id, p]));
    const pendingPaymentsCount = payStatsMap.get('Pending')?.count || 0;
    const pendingPaymentsAmount = payStatsMap.get('Pending')?.amount || 0;
    const successfulPaymentsCount = payStatsMap.get('Successful')?.count || 0;
    const refundTotals = paymentAggAll.reduce((sum, p) => sum + (p.refunded || 0), 0);

    const delStatsMap = new Map(deliveryCountsAgg.map((d) => [d._id, d.count]));
    const delDelivered = delStatsMap.get('Delivered') || 0;
    const delInTransit =
      (delStatsMap.get('Assigned') || 0) +
      (delStatsMap.get('Preparing') || 0) +
      (delStatsMap.get('Dispatched') || 0) +
      (delStatsMap.get('In Transit') || 0);
    const delFailed = delStatsMap.get('Delivery Failed') || 0;
    const delTotalAssigned = delDelivered + delInTransit + delFailed;

    const deliveryPerformance = {
      totalAssigned: delTotalAssigned,
      deliveredCount: delDelivered,
      inTransitCount: delInTransit,
      failedCount: delFailed,
      completionRate: delTotalAssigned > 0 ? Math.round((delDelivered / delTotalAssigned) * 100) : 0,
    };

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalCustomers,
          totalProducts,
          totalCategories,
          totalSuppliers,
          totalOrders,
          pendingOrders,
          processingOrders,
          shippedOrders,
          completedOrders,
          cancelledOrders,
          pendingCancellations,
          totalRevenue,
          pendingPaymentsCount,
          pendingPaymentsAmount,
          successfulPaymentsCount,
          refundTotals,
          deliveryPerformance,
          lowStockProducts,
          outOfStockProducts,
          totalBoqs,
          pendingBoqRequests,
        },
        charts: {
          monthlySalesChart,
          monthlyOrderStatsChart,
          categoryDistributionChart,
          stockAvailabilityChart,
          revenueAnalyticsChart,
          customerRegistrationChart,
        },
        tables: {
          recentOrders,
          recentCustomers,
          recentEnquiries,
          lowStockAlerts,
          latestActivities,
        },
      },
    });
  } catch (error) {
    next(error);
  }
}
