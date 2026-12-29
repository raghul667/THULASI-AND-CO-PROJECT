import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { connectDatabase } from '../config/db.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Supplier from '../models/Supplier.js';
import Product from '../models/Product.js';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import Payment from '../models/Payment.js';
import Quotation from '../models/Quotation.js';
import BOQ from '../models/BOQ.js';
import Enquiry from '../models/Enquiry.js';
import Consultancy from '../models/Consultancy.js';
import Notification from '../models/Notification.js';
import ChatbotConversation from '../models/ChatbotConversation.js';
import FAQ from '../models/FAQ.js';
import CompanySetting from '../models/CompanySetting.js';

function findDuplicateValues(docs, key) {
  const seen = new Set();
  const dupes = [];
  for (const doc of docs) {
    const val = doc[key];
    if (!val) continue;
    const norm = String(val).trim().toUpperCase();
    if (seen.has(norm)) dupes.push(norm);
    seen.add(norm);
  }
  return dupes;
}

/**
 * Non-destructive MongoDB data integrity audit verifying unique IDs, stock bounds,
 * financial consistency, and relational references across all platform collections.
 */
export async function runDatabaseIntegrityAudit() {
  const [
    users,
    categories,
    suppliers,
    products,
    carts,
    orders,
    payments,
    quotations,
    boqs,
    enquiries,
    consultancies,
    notifications,
    conversations,
    faqs,
    companySettings,
  ] = await Promise.all([
    User.find().select('_id role email customerId adminId status').lean(),
    Category.find().select('_id categoryId name').lean(),
    Supplier.find().select('_id supplierId email').lean(),
    Product.find().select('_id productId name category supplier sellingPrice purchasePrice availableQuantity minStockLevel').lean(),
    Cart.find().select('_id customer items').lean(),
    Order.find().select('_id orderId customer subtotal deliveryCharges taxAmount totalAmount items orderStatus paymentStatus stockDeducted stockRestored invoice delivery').lean(),
    Payment.find().select('_id paymentId order orderId customer amount refundAmount status refundStatus').lean(),
    Quotation.find().select('_id quotationId customer boqRef subtotal taxAmount totalAmount').lean(),
    BOQ.find().select('_id boqId customer convertedQuotation subtotal deliveryCharges taxAmount grandTotal assumptionsSnapshot').lean(),
    Enquiry.find().select('_id enquiryId customer').lean(),
    Consultancy.find().select('_id bookingId customer').lean(),
    Notification.find().select('_id recipient recipientRole').lean(),
    ChatbotConversation.find().select('_id conversationId customer botType').lean(),
    FAQ.find().select('_id faqId').lean(),
    CompanySetting.find().select('_id key').lean(),
  ]);

  const userIds = new Set(users.map((u) => String(u._id)));
  const categoryIds = new Set(categories.map((c) => String(c._id)));
  const supplierIds = new Set(suppliers.map((s) => String(s._id)));
  const productIds = new Set(products.map((p) => String(p._id)));
  const orderIds = new Set(orders.map((o) => String(o._id)));
  const quotationIds = new Set(quotations.map((q) => String(q._id)));

  const issues = [];
  const warnings = [];

  // 1. Unique ID checks across primary domain entities
  const duplicateChecks = [
    ['User email', findDuplicateValues(users, 'email')],
    ['User customerId', findDuplicateValues(users, 'customerId')],
    ['User adminId', findDuplicateValues(users, 'adminId')],
    ['Category categoryId', findDuplicateValues(categories, 'categoryId')],
    ['Supplier supplierId', findDuplicateValues(suppliers, 'supplierId')],
    ['Product productId', findDuplicateValues(products, 'productId')],
    ['Order orderId', findDuplicateValues(orders, 'orderId')],
    ['Payment paymentId', findDuplicateValues(payments, 'paymentId')],
    ['Quotation quotationId', findDuplicateValues(quotations, 'quotationId')],
    ['BOQ boqId', findDuplicateValues(boqs, 'boqId')],
    ['FAQ faqId', findDuplicateValues(faqs, 'faqId')],
  ];
  for (const [label, dupes] of duplicateChecks) {
    if (dupes.length > 0) {
      issues.push(`Duplicate ${label}: ${dupes.join(', ')}`);
    }
  }

  // 2. Product stock, pricing & relational integrity
  for (const p of products) {
    if (p.availableQuantity < 0) {
      issues.push(`Product ${p.productId} has negative stock (${p.availableQuantity})`);
    }
    if (p.sellingPrice < 0 || p.purchasePrice < 0) {
      issues.push(`Product ${p.productId} has negative price`);
    }
    if (!p.category || !categoryIds.has(String(p.category))) {
      issues.push(`Product ${p.productId} references missing category`);
    }
    if (p.supplier && !supplierIds.has(String(p.supplier))) {
      warnings.push(`Product ${p.productId} references inactive/deleted supplier`);
    }
  }

  // 3. Cart references & duplicate item entries
  for (const cart of carts) {
    if (!userIds.has(String(cart.customer))) {
      warnings.push(`Cart ${cart._id} belongs to removed user`);
    }
    const cartProdSeen = new Set();
    for (const item of cart.items || []) {
      const pid = String(item.product);
      if (cartProdSeen.has(pid)) {
        issues.push(`Cart ${cart._id} has duplicate line for product ${pid}`);
      }
      cartProdSeen.add(pid);
      if (!productIds.has(pid)) {
        warnings.push(`Cart ${cart._id} references removed product ${pid}`);
      }
    }
  }

  // 4. Order totals, stock flags, invoice refs & customer ownership
  const invoiceNumbersSeen = new Set();
  for (const ord of orders) {
    if (!userIds.has(String(ord.customer))) {
      warnings.push(`Order ${ord.orderId} references removed customer`);
    }
    if (ord.stockRestored && ord.stockDeducted) {
      issues.push(`Order ${ord.orderId} has conflicting stockDeducted=true and stockRestored=true`);
    }
    if (ord.stockRestored && ord.orderStatus !== 'Cancelled') {
      issues.push(`Order ${ord.orderId} marked stockRestored while orderStatus is ${ord.orderStatus}`);
    }
    if (ord.totalAmount < 0) {
      issues.push(`Order ${ord.orderId} has negative totalAmount`);
    }
    const itemsSum = Math.round(
      (ord.items || []).reduce((s, it) => s + (Number(it.lineTotal) || 0), 0) * 100
    ) / 100;
    const expectedTotal =
      Math.round(
        (itemsSum + (Number(ord.deliveryCharges) || 0) + (Number(ord.taxAmount) || 0)) * 100
      ) / 100;
    if (Math.abs(expectedTotal - Number(ord.totalAmount || 0)) > 1.5 && ord.subtotal > 0) {
      warnings.push(
        `Order ${ord.orderId} total (${ord.totalAmount}) differs from items+fees (${expectedTotal})`
      );
    }
    if (ord.invoice?.invoiceNumber) {
      if (invoiceNumbersSeen.has(ord.invoice.invoiceNumber)) {
        issues.push(`Duplicate invoice number: ${ord.invoice.invoiceNumber}`);
      }
      invoiceNumbersSeen.add(ord.invoice.invoiceNumber);
    }
  }

  // 5. Payment & refund integrity
  for (const pay of payments) {
    if (!orderIds.has(String(pay.order))) {
      issues.push(`Payment ${pay.paymentId} references missing order`);
    }
    if (!userIds.has(String(pay.customer))) {
      warnings.push(`Payment ${pay.paymentId} references removed customer`);
    }
    if ((Number(pay.refundAmount) || 0) > (Number(pay.amount) || 0) + 0.01) {
      issues.push(`Payment ${pay.paymentId} refundAmount (${pay.refundAmount}) exceeds payment amount (${pay.amount})`);
    }
  }

  // 6. BOQ, Quotation, Notification & AI ownership
  for (const boq of boqs) {
    if (!userIds.has(String(boq.customer))) {
      warnings.push(`BOQ ${boq.boqId} references removed customer`);
    }
    if (boq.convertedQuotation && !quotationIds.has(String(boq.convertedQuotation))) {
      warnings.push(`BOQ ${boq.boqId} convertedQuotation points to missing quotation`);
    }
    if (!boq.assumptionsSnapshot || Object.keys(boq.assumptionsSnapshot).length === 0) {
      warnings.push(`BOQ ${boq.boqId} has empty assumptionsSnapshot`);
    }
  }

  for (const q of quotations) {
    if (!userIds.has(String(q.customer))) {
      warnings.push(`Quotation ${q.quotationId} references removed customer`);
    }
  }

  for (const n of notifications) {
    if (!n.recipient || !userIds.has(String(n.recipient))) {
      warnings.push(`Notification ${n._id} has orphaned recipient`);
    }
  }

  for (const conv of conversations) {
    if (conv.botType === 'ai_assistant' && (!conv.customer || !userIds.has(String(conv.customer)))) {
      warnings.push(`AI conversation ${conv.conversationId} lacks valid customer owner`);
    }
  }

  const summary = {
    counts: {
      users: users.length,
      categories: categories.length,
      suppliers: suppliers.length,
      products: products.length,
      carts: carts.length,
      orders: orders.length,
      payments: payments.length,
      quotations: quotations.length,
      boqs: boqs.length,
      enquiries: enquiries.length,
      consultancies: consultancies.length,
      notifications: notifications.length,
      conversations: conversations.length,
      faqs: faqs.length,
      companySettings: companySettings.length,
    },
    criticalIssues: issues,
    warnings,
    healthy: issues.length === 0,
  };

  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  (async () => {
    try {
      const dbResult = await connectDatabase();
      if (!dbResult.connected) {
        console.error('[DB-AUDIT] Unable to connect to MongoDB:', dbResult.error);
        process.exit(1);
      }

      const report = await runDatabaseIntegrityAudit();
      console.log('====================================================');
      console.log("  Srii Thulasi Trader's — MongoDB Integrity Audit Report");
      console.log('====================================================');
      console.log('Collection Counts:', JSON.stringify(report.counts, null, 2));
      console.log(`Critical Issues: ${report.criticalIssues.length}`);
      report.criticalIssues.forEach((msg) => console.error('  [ISSUE]', msg));
      console.log(`Warnings: ${report.warnings.length}`);
      report.warnings.forEach((msg) => console.warn('  [WARN]', msg));
      console.log(`Overall Integrity Status: ${report.healthy ? 'PASS' : 'FAILED'}`);

      await mongoose.disconnect();
      process.exit(report.healthy ? 0 : 1);
    } catch (error) {
      console.error('[DB-AUDIT] Audit crashed:', error);
      process.exit(1);
    }
  })();
}
