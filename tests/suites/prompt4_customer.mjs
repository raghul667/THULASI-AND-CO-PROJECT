import { execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const WORKSPACE = process.cwd();
const TEST_PORT = '5057';
const BASE = `http://127.0.0.1:${TEST_PORT}/api`;

function startBackendOnPort(port) {
  return spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(WORKSPACE, 'backend'),
    env: { ...process.env, PORT: port },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function waitForHealth(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status === 200) return res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function apiJson(url, options = {}) {
  const isFormData = options.body instanceof FormData;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, headers: res.headers, data };
}

async function cleanupTestRecords({
  orderIds,
  quotationIds,
  bookingIds,
  enquiryIds,
  notificationRefIds,
  productIds,
  categoryIds,
  customerMongoId,
}) {
  const mongooseUrl = pathToFileURL(
    path.join(WORKSPACE, 'backend', 'node_modules', 'mongoose', 'index.js')
  ).href;
  const envUrl = pathToFileURL(path.join(WORKSPACE, 'backend', 'src', 'config', 'env.js')).href;
  const { default: mongoose } = await import(mongooseUrl);
  const { env } = await import(envUrl);

  const loadModel = async (name) =>
    (await import(pathToFileURL(path.join(WORKSPACE, 'backend', 'src', 'models', `${name}.js`)).href))
      .default;

  const [Order, Payment, Quotation, Consultancy, Enquiry, Notification, Cart, StockMovement, PriceHistory, Product, Category] =
    await Promise.all([
      loadModel('Order'),
      loadModel('Payment'),
      loadModel('Quotation'),
      loadModel('Consultancy'),
      loadModel('Enquiry'),
      loadModel('Notification'),
      loadModel('Cart'),
      loadModel('StockMovement'),
      loadModel('PriceHistory'),
      loadModel('Product'),
      loadModel('Category'),
    ]);

  await mongoose.connect(env.mongodbUri);
  try {
    if (orderIds.length) {
      await Payment.deleteMany({ order: { $in: orderIds } });
      await Order.deleteMany({ _id: { $in: orderIds } });
    }
    if (quotationIds.length) await Quotation.deleteMany({ _id: { $in: quotationIds } });
    if (bookingIds.length) await Consultancy.deleteMany({ _id: { $in: bookingIds } });
    if (enquiryIds.length) await Enquiry.deleteMany({ _id: { $in: enquiryIds } });
    if (notificationRefIds.length) {
      await Notification.deleteMany({ referenceId: { $in: notificationRefIds } });
    }
    if (productIds.length) {
      await StockMovement.deleteMany({ product: { $in: productIds } });
      await PriceHistory.deleteMany({ product: { $in: productIds } });
      await Product.deleteMany({ _id: { $in: productIds } });
    }
    if (categoryIds.length) await Category.deleteMany({ _id: { $in: categoryIds } });
    if (customerMongoId) await Cart.deleteMany({ customer: customerMongoId });
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  const backend = startBackendOnPort(TEST_PORT);
  backend.stdout.on('data', (c) => process.stdout.write(`[CUST-API] ${c}`));
  backend.stderr.on('data', (c) => process.stderr.write(`[CUST-API:err] ${c}`));

  const created = {
    orderIds: [],
    quotationIds: [],
    bookingIds: [],
    enquiryIds: [],
    notificationRefIds: [],
    productIds: [],
    categoryIds: [],
    customerMongoId: null,
  };

  try {
    await waitForHealth(`${BASE}/health`);

    // 1. Login Admin & Customer
    const adminLogin = await apiJson(`${BASE}/auth/admin/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'THC-ADM-0001', password: 'Admin@1234' }),
    });
    assert.equal(adminLogin.status, 200);
    const adminAuth = { Authorization: `Bearer ${adminLogin.data.data.token}` };

    const custLogin = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'THC-CUS-0001', password: 'Customer@1234' }),
    });
    assert.equal(custLogin.status, 200);
    const custUser = custLogin.data.data.user;
    created.customerMongoId = custUser._id;
    const custAuth = { Authorization: `Bearer ${custLogin.data.data.token}` };
    console.log('\n[PASS] Test 1: Customer & Admin login succeeded');

    // Clear any residual cart state before starting
    const initCart = await apiJson(`${BASE}/customer/cart`, { headers: custAuth });
    assert.equal(initCart.status, 200);
    for (const item of initCart.data.data.items || []) {
      await apiJson(`${BASE}/customer/cart/items/${item.product._id}`, {
        method: 'DELETE',
        headers: custAuth,
      });
    }

    // 2. Live Catalog: Search, Filters, Sorting, Pagination & no-store Cache-Control
    const allCat = await apiJson(`${BASE}/catalog/products?limit=100`);
    assert.equal(allCat.status, 200);
    assert.equal(allCat.headers.get('cache-control'), 'no-store');
    assert.ok(allCat.data.data.products.length >= 12);
    assert.ok(allCat.data.data.categories.length >= 10);

    const firstProd = allCat.data.data.products[0];
    const byIdSearch = await apiJson(
      `${BASE}/catalog/products?search=${encodeURIComponent(firstProd.productId)}`
    );
    assert.equal(byIdSearch.status, 200);
    assert.ok(byIdSearch.data.data.products.some((p) => p._id === firstProd._id));

    const sortedAsc = await apiJson(`${BASE}/catalog/products?sortBy=price_asc&limit=50`);
    const ascPrices = sortedAsc.data.data.products.map((p) => p.effectivePrice);
    for (let i = 1; i < ascPrices.length; i += 1) {
      assert.ok(ascPrices[i] >= ascPrices[i - 1], 'price_asc sort order mismatch');
    }

    const page1 = await apiJson(`${BASE}/catalog/products?page=1&limit=4&sortBy=name_asc`);
    const page2 = await apiJson(`${BASE}/catalog/products?page=2&limit=4&sortBy=name_asc`);
    assert.equal(page1.data.data.products.length, 4);
    assert.ok(page2.data.data.products.length >= 4);
    assert.notEqual(page1.data.data.products[0]._id, page2.data.data.products[0]._id);

    const discountedRes = await apiJson(`${BASE}/catalog/products?discountedOnly=true`);
    assert.ok(discountedRes.data.data.products.every((p) => p.effectiveDiscount > 0));
    console.log('[PASS] Tests 2 & 3: Live catalog search, filters, sorting, pagination & cache headers passed');

    // 4. Single Product Detail + Related Products
    const detailRes = await apiJson(`${BASE}/catalog/products/${firstProd._id}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data.data.product._id, firstProd._id);
    assert.ok(Array.isArray(detailRes.data.data.relatedProducts));
    console.log('[PASS] Test 4: Single product detail & related products verified');

    // 5. Category counts accuracy
    const catObj = allCat.data.data.categories.find((c) => c.productCount > 0);
    assert.ok(catObj, 'Expected at least one category with products');
    const catFilter = await apiJson(
      `${BASE}/catalog/products?category=${encodeURIComponent(catObj._id)}`
    );
    assert.equal(catFilter.data.data.products.length, catObj.productCount);
    console.log('[PASS] Test 5: Live category product counts match catalog filter results');

    // 6. Shopping Cart: Add, Duplicate Merge, Stock Validation, Calculations & Checkout
    // Create an isolated sync product with stock = 20, sellingPrice = 500
    const syncCatFd = new FormData();
    syncCatFd.append('name', `Sync Cat ${Date.now()}`);
    syncCatFd.append('description', 'Temp category for Prompt 4 sync test');
    const syncCatRes = await apiJson(`${BASE}/admin/categories`, {
      method: 'POST',
      headers: adminAuth,
      body: syncCatFd,
    });
    assert.equal(syncCatRes.status, 201);
    const tempCatId = syncCatRes.data.data.category._id;
    created.categoryIds.push(tempCatId);

    const syncProdFd = new FormData();
    syncProdFd.append('name', 'Prompt4 Sync Concrete Block');
    syncProdFd.append('category', tempCatId);
    syncProdFd.append('description', 'Solid concrete masonry block');
    syncProdFd.append('unit', 'Piece');
    syncProdFd.append('purchasePrice', '400');
    syncProdFd.append('sellingPrice', '500');
    syncProdFd.append('discount', '0');
    syncProdFd.append('availableQuantity', '20');
    syncProdFd.append('minStockLevel', '5');
    const syncProdRes = await apiJson(`${BASE}/admin/products`, {
      method: 'POST',
      headers: adminAuth,
      body: syncProdFd,
    });
    assert.equal(syncProdRes.status, 201);
    const tempProd = syncProdRes.data.data.product;
    created.productIds.push(tempProd._id);

    // Add 2 -> then add 3 more of same product -> must merge into 1 line item with quantity 5
    const add1 = await apiJson(`${BASE}/customer/cart/items`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ productId: tempProd._id, quantity: 2 }),
    });
    assert.equal(add1.status, 200);
    const add2 = await apiJson(`${BASE}/customer/cart/items`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ productId: tempProd._id, quantity: 3 }),
    });
    assert.equal(add2.status, 200);
    assert.equal(add2.data.data.items.length, 1);
    assert.equal(add2.data.data.items[0].quantity, 5);
    assert.equal(add2.data.data.subtotal, 2500);
    assert.equal(add2.data.data.applicableCharges, 450); // under 15,000
    assert.equal(add2.data.data.grandTotal, 2950);

    // Stock over-limit validation
    const overStock = await apiJson(`${BASE}/customer/cart/items/${tempProd._id}`, {
      method: 'PUT',
      headers: custAuth,
      body: JSON.stringify({ quantity: 21 }),
    });
    assert.equal(overStock.status, 400);

    // Checkout ignores any frontend price spoofing & creates live Order + Payment
    const checkoutRes = await apiJson(`${BASE}/customer/cart/checkout`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        address: '42 GST Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600032',
        phone: '9876543210',
        paymentMethod: 'Cash on Delivery',
        totalAmount: 1, // spoofed value MUST be ignored!
      }),
    });
    assert.equal(checkoutRes.status, 201);
    const placedOrder = checkoutRes.data.data.order;
    created.orderIds.push(placedOrder._id);
    created.notificationRefIds.push(placedOrder.orderId);
    assert.equal(placedOrder.totalAmount, 2950);

    const postCart = await apiJson(`${BASE}/customer/cart`, { headers: custAuth });
    assert.equal(postCart.data.data.items.length, 0);
    console.log('[PASS] Test 6: Cart duplicate merge, stock limits, server-price checkout & clear passed');

    // 7. Customer Order Tracking & Admin Order Update Sync + Customer Cancellation Restock
    const confRes = await apiJson(`${BASE}/admin/orders/${placedOrder._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ orderStatus: 'Confirmed' }),
    });
    assert.equal(confRes.status, 200);

    const myOrders = await apiJson(`${BASE}/customer/orders`, { headers: custAuth });
    const trackedOrder = myOrders.data.data.orders.find((o) => o._id === placedOrder._id);
    assert.equal(trackedOrder.orderStatus, 'Confirmed');

    const prodAfterConfirm = await apiJson(`${BASE}/catalog/products/${tempProd._id}`);
    assert.equal(prodAfterConfirm.data.data.product.availableQuantity, 15);

    const cancelOrder = await apiJson(`${BASE}/customer/orders/${placedOrder._id}/cancel`, {
      method: 'PATCH',
      headers: custAuth,
      body: JSON.stringify({ reason: 'Test site schedule shifted' }),
    });
    assert.equal(cancelOrder.status, 200);
    assert.equal(cancelOrder.data.data.order.orderStatus, 'Cancelled');

    const prodAfterCancel = await apiJson(`${BASE}/catalog/products/${tempProd._id}`);
    assert.equal(prodAfterCancel.data.data.product.availableQuantity, 20);
    console.log('[PASS] Test 7: Order status sync, confirmation deduction & cancellation restock passed');

    // 8. Customer Quotations + Admin Response Sync
    const reqQuote = await apiJson(`${BASE}/customer/quotations`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectTitle: 'Prompt4 Sync Residence Quote',
        deliveryAddress: 'Chennai',
        items: [{ product: tempProd._id, requestedQuantity: 10 }],
      }),
    });
    assert.equal(reqQuote.status, 201);
    const quoteDoc = reqQuote.data.data.quotation;
    created.quotationIds.push(quoteDoc._id);

    const adminSendQuote = await apiJson(`${BASE}/admin/quotations/${quoteDoc._id}/send`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ validDays: 15 }),
    });
    assert.equal(adminSendQuote.status, 200);
    created.notificationRefIds.push(quoteDoc.quotationId);

    const custAcceptQuote = await apiJson(`${BASE}/customer/quotations/${quoteDoc._id}/respond`, {
      method: 'PATCH',
      headers: custAuth,
      body: JSON.stringify({ decision: 'Accepted' }),
    });
    assert.equal(custAcceptQuote.status, 200);
    assert.equal(custAcceptQuote.data.data.quotation.status, 'Accepted');
    console.log('[PASS] Test 8: Customer quotation request -> Admin send -> Customer accept passed');

    // 9. Consultancy Booking
    const conRes = await apiJson(`${BASE}/customer/consultancy`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectType: 'Residential House Construction',
        siteLocation: 'Velachery, Chennai',
        estimatedAreaSqFt: 1600,
        preferredDate: new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0],
        projectDetails: 'Foundation mix and steel bar grade consultation',
      }),
    });
    assert.equal(conRes.status, 201);
    const booking = conRes.data.data.booking;
    created.bookingIds.push(booking._id);
    created.notificationRefIds.push(booking.bookingId);
    console.log('[PASS] Test 9: Customer consultancy booking persisted');

    // 10. Public Company Info & Contact Us Enquiry + Notifications Mark Read / Mark All Read
    const compRes = await apiJson(`${BASE}/catalog/company`);
    assert.equal(compRes.status, 200);
    assert.equal(compRes.data.data.companyName, "Srii Thulasi Trader's");
    assert.equal(compRes.data.data.ownerName, 'V. K. Karthik');
    assert.equal(compRes.data.data.gstNumber, '33ASJPK7378N1ZO');
    assert.equal(compRes.data.data.contactPhone, '9965239595');
    assert.equal(compRes.data.data.contactEmail, 'midhunkarthi82@gmail.com');
    assert.equal(compRes.data.data.city, 'Arachalur');

    const enqRes = await apiJson(`${BASE}/customer/enquiries`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        name: custUser.name,
        email: custUser.email,
        phone: custUser.phone,
        subject: 'Prompt4 Contact Test',
        message: 'Checking morning delivery truck slot availability.',
      }),
    });
    assert.equal(enqRes.status, 201);
    const enq = enqRes.data.data.enquiry;
    created.enquiryIds.push(enq._id);
    created.notificationRefIds.push(enq.enquiryId);

    const notifsRes = await apiJson(`${BASE}/customer/notifications`, { headers: custAuth });
    assert.equal(notifsRes.status, 200);
    assert.ok(notifsRes.data.data.unreadCount >= 1);

    const markAllRes = await apiJson(`${BASE}/customer/notifications/read-all`, {
      method: 'PATCH',
      headers: custAuth,
    });
    assert.equal(markAllRes.status, 200);
    const afterReadAll = await apiJson(`${BASE}/customer/notifications`, { headers: custAuth });
    assert.equal(afterReadAll.data.data.unreadCount, 0);
    console.log('[PASS] Test 10: Company info, Contact enquiry & Notifications read-all passed');

    // 11. FULL ADMIN <-> CUSTOMER SYNC (Edit product, Price, Discount, Offer, Stock, Delete -> Cart Purge)
    const updFd = new FormData();
    updFd.append('name', 'Prompt4 Sync Renamed Masonry');
    updFd.append('description', 'Updated structural masonry description');
    const updProd = await apiJson(`${BASE}/admin/products/${tempProd._id}`, {
      method: 'PUT',
      headers: adminAuth,
      body: updFd,
    });
    assert.equal(updProd.status, 200);

    const updPrice = await apiJson(`${BASE}/admin/pricing/${tempProd._id}`, {
      method: 'PUT',
      headers: adminAuth,
      body: JSON.stringify({
        sellingPrice: 600,
        discount: 10,
        reason: 'Prompt4 sync price + offer test',
        scheduledOffer: {
          isActive: true,
          label: 'Festive Builder Offer',
          discountPercent: 25,
          startDate: new Date(Date.now() - 3600000).toISOString(),
          endDate: new Date(Date.now() + 86400000).toISOString(),
        },
      }),
    });
    assert.equal(updPrice.status, 200);

    const reduceStock = await apiJson(`${BASE}/admin/stock/${tempProd._id}/adjust`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ type: 'Reduce', quantity: 16, reason: 'Reserve offline lot' }),
    });
    assert.equal(reduceStock.status, 200);

    const syncedProd = await apiJson(`${BASE}/catalog/products/${tempProd._id}`);
    assert.equal(syncedProd.status, 200);
    assert.equal(syncedProd.data.data.product.name, 'Prompt4 Sync Renamed Masonry');
    assert.equal(syncedProd.data.data.product.sellingPrice, 600);
    assert.equal(syncedProd.data.data.product.effectiveDiscount, 25); // active 25% > base 10%
    assert.equal(syncedProd.data.data.product.effectivePrice, 450);
    assert.equal(syncedProd.data.data.product.availableQuantity, 4);
    assert.equal(syncedProd.data.data.product.stockStatus, 'Low Stock');

    // Add 2 to cart -> Admin deletes product -> Customer catalog returns 404 & Cart auto-removes unavailable item
    const preDelCart = await apiJson(`${BASE}/customer/cart/items`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ productId: tempProd._id, quantity: 2 }),
    });
    assert.equal(preDelCart.status, 200);

    const delProd = await apiJson(`${BASE}/admin/products/${tempProd._id}`, {
      method: 'DELETE',
      headers: adminAuth,
    });
    assert.equal(delProd.status, 200);

    const postDelDetail = await apiJson(`${BASE}/catalog/products/${tempProd._id}`);
    assert.equal(postDelDetail.status, 404);

    const postDelCart = await apiJson(`${BASE}/customer/cart`, { headers: custAuth });
    assert.equal(postDelCart.status, 200);
    assert.equal(postDelCart.data.data.items.length, 0);
    assert.equal(postDelCart.data.data.removedUnavailableCount, 1);

    console.log('[PASS] Test 11: Full Admin <-> Customer Sync (update, price, discount, offer, stock, delete->cart purge) passed');
    console.log('\nALL PROMPT 4 CUSTOMER PORTAL & SYNCHRONIZATION TESTS PASSED.');
  } finally {
    if (backend.pid) {
      try {
        execFileSync('taskkill', ['/pid', String(backend.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // ignore
      }
    }
    await cleanupTestRecords(created);
  }
}

main().catch((err) => {
  console.error('\n[PROMPT 4 TEST SUITE FAILED]', err);
  process.exit(1);
});
