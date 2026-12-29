import { execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const WORKSPACE = process.cwd();
const TEST_PORT = '5059';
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

async function cleanupTestState({
  orderIds,
  productIds,
  categoryIds,
  notificationRefs,
  tempCustomerId,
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

  const [Order, Payment, StockMovement, Notification, Product, Category, User, Cart] =
    await Promise.all([
      loadModel('Order'),
      loadModel('Payment'),
      loadModel('StockMovement'),
      loadModel('Notification'),
      loadModel('Product'),
      loadModel('Category'),
      loadModel('User'),
      loadModel('Cart'),
    ]);

  await mongoose.connect(env.mongodbUri);
  try {
    if (orderIds.length) {
      await Payment.deleteMany({ order: { $in: orderIds } });
      await Order.deleteMany({ _id: { $in: orderIds } });
    }
    if (notificationRefs.length) {
      await Notification.deleteMany({ referenceId: { $in: notificationRefs } });
    }
    if (productIds.length) {
      await StockMovement.deleteMany({ product: { $in: productIds } });
      await Product.deleteMany({ _id: { $in: productIds } });
    }
    if (categoryIds.length) await Category.deleteMany({ _id: { $in: categoryIds } });
    if (tempCustomerId) await User.deleteOne({ _id: tempCustomerId });
    if (customerMongoId) await Cart.deleteMany({ customer: customerMongoId });
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  const backend = startBackendOnPort(TEST_PORT);
  backend.stdout.on('data', (c) => process.stdout.write(`[ORD-API] ${c}`));
  backend.stderr.on('data', (c) => process.stderr.write(`[ORD-API:err] ${c}`));

  const cleanup = {
    orderIds: [],
    productIds: [],
    categoryIds: [],
    notificationRefs: [],
    tempCustomerId: null,
    customerMongoId: null,
  };

  try {
    await waitForHealth(`${BASE}/health`);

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
    cleanup.customerMongoId = custLogin.data.data.user._id;
    const custAuth = { Authorization: `Bearer ${custLogin.data.data.token}` };

    // Register Temp Customer 2 for isolation checks
    const tempEmail = `ord.iso.${Date.now()}@example.com`;
    const reg2 = await apiJson(`${BASE}/auth/customer/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Isolation Check Buyer',
        email: tempEmail,
        phone: '9876500112',
        password: 'Password@1234',
        confirmPassword: 'Password@1234',
        address: '99 Mount Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600002',
      }),
    });
    assert.equal(reg2.status, 201);
    const cust2Login = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: tempEmail, password: 'Password@1234' }),
    });
    cleanup.tempCustomerId = cust2Login.data.data.user._id;
    const cust2Auth = { Authorization: `Bearer ${cust2Login.data.data.token}` };

    // Create dedicated test Category & Product (stock 50, price 1000)
    const catFd = new FormData();
    catFd.append('name', `Prompt6 Cat ${Date.now()}`);
    const catRes = await apiJson(`${BASE}/admin/categories`, {
      method: 'POST',
      headers: adminAuth,
      body: catFd,
    });
    assert.equal(catRes.status, 201);
    const catId = catRes.data.data.category._id;
    cleanup.categoryIds.push(catId);

    const prodFd = new FormData();
    prodFd.append('name', 'Prompt6 Dispatch Steel Beam');
    prodFd.append('category', catId);
    prodFd.append('unit', 'Piece');
    prodFd.append('purchasePrice', '800');
    prodFd.append('sellingPrice', '1000');
    prodFd.append('discount', '0');
    prodFd.append('availableQuantity', '50');
    prodFd.append('minStockLevel', '10');
    const prodRes = await apiJson(`${BASE}/admin/products`, {
      method: 'POST',
      headers: adminAuth,
      body: prodFd,
    });
    assert.equal(prodRes.status, 201);
    const testProdId = prodRes.data.data.product._id;
    cleanup.productIds.push(testProdId);

    // Clear residual cart & add 4 pieces
    await apiJson(`${BASE}/customer/cart`, { headers: custAuth });
    await apiJson(`${BASE}/customer/cart/items`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ productId: testProdId, quantity: 4 }),
    });

    // 1. Checkout security: block raw cardNumber/CVV
    const badCheckout = await apiJson(`${BASE}/customer/cart/checkout`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        address: '12 Site Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600040',
        phone: '9876543210',
        paymentMethod: 'Card',
        cardNumber: '4111111111111111',
      }),
    });
    assert.equal(badCheckout.status, 400);

    // Valid checkout -> Pending order & Pending demo/manual Payment (subtotal 4000 + 450 = 4450)
    const ord1Res = await apiJson(`${BASE}/customer/cart/checkout`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        address: '12 Site Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600040',
        phone: '9876543210',
        paymentMethod: 'UPI',
      }),
    });
    assert.equal(ord1Res.status, 201);
    const order1 = ord1Res.data.data.order;
    cleanup.orderIds.push(order1._id);
    cleanup.notificationRefs.push(order1.orderId);
    assert.equal(order1.paymentStatus, 'Pending');
    assert.equal(order1.totalAmount, 4450);
    console.log('\n[PASS] Tests 1 & 2: Order placed with Pending manual/demo payment & credential blocking');

    // 2. Customer data isolation check (Customer 2 cannot view Order 1 or its Invoice)
    const isoOrder = await apiJson(`${BASE}/customer/orders/${order1._id}`, { headers: cust2Auth });
    assert.equal(isoOrder.status, 404);
    const isoInv = await apiJson(`${BASE}/customer/orders/${order1._id}/invoice`, { headers: cust2Auth });
    assert.equal(isoInv.status, 403);
    console.log('[PASS] Test 11: Customer order & invoice isolation verified');

    // 3. Backend Order Status Transitions & Stock Deduction + Auto Invoice
    const badJump = await apiJson(`${BASE}/admin/orders/${order1._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ orderStatus: 'Delivered' }), // invalid jump from Pending
    });
    assert.equal(badJump.status, 400);

    for (const nextSt of ['Confirmed', 'Processing', 'Ready for Dispatch']) {
      const tr = await apiJson(`${BASE}/admin/orders/${order1._id}/status`, {
        method: 'PATCH',
        headers: adminAuth,
        body: JSON.stringify({ orderStatus: nextSt }),
      });
      assert.equal(tr.status, 200);
    }

    const stockAfterConfirm = await apiJson(`${BASE}/admin/products/${testProdId}`, { headers: adminAuth });
    assert.equal(stockAfterConfirm.data.data.product.availableQuantity, 46); // deducted 4 ONCE
    console.log('[PASS] Test 3: Order status workflow transitions & once-only stock deduction verified');

    // 4 & 5. Delivery Assignment, Tracking & Proof of Delivery
    const delAssign = await apiJson(`${BASE}/admin/orders/${order1._id}/delivery`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        personName: 'Arjun Subramanian',
        personPhone: '9840099111',
        vehicleDetails: 'TN-09-TR-7712 Ashoka Truck',
        dispatchDate: new Date().toISOString().slice(0, 10),
        expectedDeliveryDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
        instructions: 'Call site engineer on arrival',
        status: 'Assigned',
      }),
    });
    assert.equal(delAssign.status, 200);
    assert.match(delAssign.data.data.order.delivery.deliveryRef, /^THC-DEL-\d{4}$/);

    const delTransit = await apiJson(`${BASE}/admin/orders/${order1._id}/delivery`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ status: 'In Transit' }),
    });
    assert.equal(delTransit.status, 200);
    assert.equal(delTransit.data.data.order.orderStatus, 'Shipped');

    const custTrack = await apiJson(`${BASE}/customer/orders`, { headers: custAuth });
    const tracked = custTrack.data.data.orders.find((o) => o._id === order1._id);
    assert.equal(tracked.delivery.personName, 'Arjun Subramanian');
    assert.equal(tracked.orderStatus, 'Shipped');

    // Shipped order cannot be cancelled via customer cancel-request
    const lateCancelReq = await apiJson(`${BASE}/customer/orders/${order1._id}/cancel-request`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ reason: 'Changed mind late' }),
    });
    assert.equal(lateCancelReq.status, 400);

    const delDelivered = await apiJson(`${BASE}/admin/orders/${order1._id}/delivery`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        status: 'Delivered',
        proofOfDeliveryNote: 'Signed receipt #882 by Site Lead',
        proofConfirmed: true,
      }),
    });
    assert.equal(delDelivered.status, 200);
    assert.equal(delDelivered.data.data.order.orderStatus, 'Delivered');
    assert.ok(delDelivered.data.data.order.delivery.proofConfirmedAt);
    console.log('[PASS] Tests 4 & 5: Delivery assignment, THC-DEL ref, In Transit -> Delivered sync & proof verified');

    // 6. Payment verification & Invoice validation
    const paysRes = await apiJson(`${BASE}/admin/payments?search=${encodeURIComponent(order1.orderId)}`, {
      headers: adminAuth,
    });
    const pay1 = paysRes.data.data.payments[0];
    assert.ok(pay1);

    const secPayReject = await apiJson(`${BASE}/admin/payments/${pay1._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ status: 'Successful', cvv: '123' }),
    });
    assert.equal(secPayReject.status, 400);

    const payVerify = await apiJson(`${BASE}/admin/payments/${pay1._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        status: 'Successful',
        transactionReference: 'UTR-P6-884129',
        verifiedPaymentRecord: true,
      }),
    });
    assert.equal(payVerify.status, 200);

    const invRes = await apiJson(`${BASE}/customer/orders/${order1._id}/invoice`, {
      headers: custAuth,
    });
    assert.equal(invRes.status, 200);
    const inv = invRes.data.data.invoice;
    assert.match(inv.invoiceNumber, /^THC-INV-\d{4}$/);
    assert.equal(inv.subtotal, 4000);
    assert.equal(inv.deliveryCharges, 450);
    assert.equal(inv.grandTotal, 4450);
    assert.equal(inv.paymentStatus, 'Successful');
    console.log('[PASS] Tests 6 & 7: Verified manual payment settlement & server-validated Invoice generation passed');

    // 8, 9, 10. Order 2: Partial Refund, Duplicate Refund Guard, Cancellation Approve & Single Restock
    const ord2Res = await apiJson(`${BASE}/admin/orders`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        customerId: cleanup.customerMongoId,
        items: [{ product: testProdId, quantity: 6 }],
      }),
    });
    assert.equal(ord2Res.status, 201);
    const order2 = ord2Res.data.data.order;
    cleanup.orderIds.push(order2._id);
    cleanup.notificationRefs.push(order2.orderId);

    // Admin confirms -> stock drops 46 -> 40
    await apiJson(`${BASE}/admin/orders/${order2._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ orderStatus: 'Confirmed' }),
    });

    // Verify Payment 2 as Successful
    const pays2Res = await apiJson(`${BASE}/admin/payments?search=${encodeURIComponent(order2.orderId)}`, {
      headers: adminAuth,
    });
    const pay2 = pays2Res.data.data.payments[0];
    await apiJson(`${BASE}/admin/payments/${pay2._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        status: 'Successful',
        transactionReference: 'NEFT-P6-77123',
        verifiedPaymentRecord: true,
      }),
    });

    // Customer submits Cancellation Request -> Admin rejects once -> Customer re-requests -> Admin approves
    const reqCan1 = await apiJson(`${BASE}/customer/orders/${order2._id}/cancel-request`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ reason: 'Delay on concrete foundation pouring' }),
    });
    assert.equal(reqCan1.status, 200);

    const adminRej = await apiJson(`${BASE}/admin/orders/${order2._id}/cancellation`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ decision: 'Rejected', reviewNote: 'Truck slot available tomorrow' }),
    });
    assert.equal(adminRej.status, 200);
    assert.equal(adminRej.data.data.order.orderStatus, 'Confirmed');

    // Partial refund test (2000 out of 6000)
    const partRef = await apiJson(`${BASE}/admin/payments/${pay2._id}/refund`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        refundAmount: 2000,
        refundReference: 'REF-PART-1',
        refundReason: 'Agreed credit adjustment',
      }),
    });
    assert.equal(partRef.status, 200);
    assert.equal(partRef.data.data.payment.status, 'Partially Refunded');

    // Customer submits cancellation request again -> Admin approves -> Restocks ONCE (40->46) & Refunds remaining 4000!
    await apiJson(`${BASE}/customer/orders/${order2._id}/cancel-request`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ reason: 'Project paused indefinitely by homeowner' }),
    });

    const adminApp = await apiJson(`${BASE}/admin/orders/${order2._id}/cancellation`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ decision: 'Approved', reviewNote: 'Approved with remaining refund' }),
    });
    assert.equal(adminApp.status, 200);
    assert.equal(adminApp.data.data.order.orderStatus, 'Cancelled');
    assert.equal(adminApp.data.data.order.stockRestored, true);
    assert.equal(adminApp.data.data.order.paymentStatus, 'Refunded');

    const stockAfterApprove = await apiJson(`${BASE}/admin/products/${testProdId}`, { headers: adminAuth });
    assert.equal(stockAfterApprove.data.data.product.availableQuantity, 46);

    // Prevent delivery assignment to cancelled order!
    const cancelledDelivery = await apiJson(`${BASE}/admin/orders/${order2._id}/delivery`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ personName: 'Should Fail', personPhone: '9999999999', status: 'Assigned' }),
    });
    assert.equal(cancelledDelivery.status, 400);

    // Duplicate cancellation approval & duplicate refund strictly prevented!
    const dupApp = await apiJson(`${BASE}/admin/orders/${order2._id}/cancellation`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ decision: 'Approved' }),
    });
    assert.equal(dupApp.status, 409);

    const dupRefund = await apiJson(`${BASE}/admin/payments/${pay2._id}/refund`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ refundAmount: 100, refundReference: 'DUP-REF', refundReason: 'Dup' }),
    });
    assert.equal(dupRefund.status, 409);

    const stockStay46 = await apiJson(`${BASE}/admin/products/${testProdId}`, { headers: adminAuth });
    assert.equal(stockStay46.data.data.product.availableQuantity, 46);
    console.log('[PASS] Tests 8, 9 & 10: Cancellation review, partial/full refunds, duplicate refund & restock guards passed');

    // 12 & 13. Notifications, Admin Dashboard KPIs & Reports (Delivery + Refunds)
    const notifsRes = await apiJson(`${BASE}/customer/notifications`, { headers: custAuth });
    assert.equal(notifsRes.status, 200);
    assert.ok(notifsRes.data.data.notifications.some((n) => n.referenceId === order1.orderId));
    assert.ok(notifsRes.data.data.notifications.some((n) => n.referenceId === order2.orderId));

    const dashRes = await apiJson(`${BASE}/admin/dashboard/analytics`, { headers: adminAuth });
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.data.data.summary.refundTotals >= 6000);
    assert.ok(dashRes.data.data.summary.deliveryPerformance.deliveredCount >= 1);

    const delRep = await apiJson(`${BASE}/admin/reports?type=delivery&period=all`, { headers: adminAuth });
    assert.equal(delRep.status, 200);
    assert.ok(delRep.data.data.rows.some((r) => r.orderId === order1.orderId));

    const refRep = await apiJson(`${BASE}/admin/reports?type=refunds&period=all`, { headers: adminAuth });
    assert.equal(refRep.status, 200);
    assert.ok(refRep.data.data.rows.some((r) => r.orderId === order2.orderId));
    console.log('[PASS] Tests 12 & 13: Notifications, Dashboard metrics & Delivery/Refund reports verified');

    console.log('\nALL PROMPT 6 ORDER, PAYMENT, DELIVERY, INVOICE & REFUND TESTS PASSED.');
  } finally {
    if (backend.pid) {
      try {
        execFileSync('taskkill', ['/pid', String(backend.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // ignore
      }
    }
    await cleanupTestState(cleanup);
  }
}

main().catch((err) => {
  console.error('\n[PROMPT 6 TEST SUITE FAILED]', err);
  process.exit(1);
});
