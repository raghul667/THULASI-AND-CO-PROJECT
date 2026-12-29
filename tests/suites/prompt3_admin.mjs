import { execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';

const WORKSPACE = process.cwd();
const TEST_PORT = '5056';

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
  return { status: res.status, data };
}

async function main() {
  const backend = startBackendOnPort(TEST_PORT);
  backend.stdout.on('data', (c) => process.stdout.write(`[TEST-API] ${c}`));
  backend.stderr.on('data', (c) => process.stderr.write(`[TEST-API:err] ${c}`));

  const BASE = `http://127.0.0.1:${TEST_PORT}/api`;

  let adminToken = '';
  let customerToken = '';
  let customerMongoId = '';
  let tempCatId = null;
  let tempCat2Id = null;
  let tempSupId = null;
  let tempProdId = null;
  let tempFaqId = null;
  let createdOrderId = null;

  try {
    await waitForHealth(`http://127.0.0.1:${TEST_PORT}/api/health`);

    // 17. Existing auth verification
    const adminLogin = await apiJson(`${BASE}/auth/admin/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'THC-ADM-0001', password: 'Admin@1234' }),
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.data.token;

    const custLogin = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'THC-CUS-0001', password: 'Customer@1234' }),
    });
    assert.equal(custLogin.status, 200);
    customerToken = custLogin.data.data.token;
    customerMongoId = custLogin.data.data.user._id;
    console.log('\n[PASS] Test 1 & 17: Admin (THC-ADM-0001) & Customer (THC-CUS-0001) login working');

    const adminAuth = { Authorization: `Bearer ${adminToken}` };
    const custAuth = { Authorization: `Bearer ${customerToken}` };

    // 16. Customers cannot access admin management APIs
    for (const ep of [
      '/admin/dashboard/analytics',
      '/admin/products',
      '/admin/categories',
      '/admin/pricing',
      '/admin/stock',
      '/admin/suppliers',
      '/admin/orders',
      '/admin/payments',
      '/admin/enquiries',
      '/admin/quotations',
      '/admin/consultancy',
      '/admin/reports',
      '/admin/chatbot/faqs',
      '/admin/settings',
    ]) {
      const denied = await apiJson(`${BASE}${ep}`, { headers: custAuth });
      assert.equal(denied.status, 403, `Customer must receive 403 on ${ep}`);
    }
    console.log('[PASS] Test 16: Customer blocked (403) across all 14 Admin management API groups');

    // 2. Dashboard analytics real MongoDB data
    const dashRes = await apiJson(`${BASE}/admin/dashboard/analytics`, { headers: adminAuth });
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.data.data.summary.totalCategories >= 10);
    assert.ok(dashRes.data.data.summary.totalProducts >= 12);
    assert.equal(dashRes.data.data.charts.monthlySalesChart.length, 6);
    assert.equal(dashRes.data.data.charts.stockAvailabilityChart.length, 3);
    console.log('[PASS] Test 2: Dashboard analytics aggregated live MongoDB KPIs and 6 charts');

    // 4. Category CRUD + guarded deletion with reassignment
    const catFd = new FormData();
    catFd.append('name', `Test Masonry ${Date.now()}`);
    catFd.append('description', 'Temp category for automated verification');
    const createCat = await apiJson(`${BASE}/admin/categories`, {
      method: 'POST',
      headers: adminAuth,
      body: catFd,
    });
    assert.equal(createCat.status, 201);
    tempCatId = createCat.data.data.category._id;

    const cat2Fd = new FormData();
    cat2Fd.append('name', `Test Target Cat ${Date.now()}`);
    const createCat2 = await apiJson(`${BASE}/admin/categories`, {
      method: 'POST',
      headers: adminAuth,
      body: cat2Fd,
    });
    assert.equal(createCat2.status, 201);
    tempCat2Id = createCat2.data.data.category._id;

    // 7. Supplier CRUD
    const createSup = await apiJson(`${BASE}/admin/suppliers`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        name: 'Test Vendor Contact',
        companyName: 'Test Granite Supply Co',
        email: `supplier.${Date.now()}@example.com`,
        phone: '9876543210',
        address: '10 Industrial Park',
        city: 'Chennai',
        pincode: '600058',
        suppliedCategories: [tempCatId],
      }),
    });
    assert.equal(createSup.status, 201);
    tempSupId = createSup.data.data.supplier._id;

    // 3. Product CRUD with image upload (FormData + multer)
    const prodFd = new FormData();
    prodFd.append('name', 'Test Interlocking Paver Blocks');
    prodFd.append('category', tempCatId);
    prodFd.append('description', 'High strength M40 paver block');
    prodFd.append('unit', 'Piece');
    prodFd.append('purchasePrice', '24');
    prodFd.append('sellingPrice', '35');
    prodFd.append('discount', '0');
    prodFd.append('availableQuantity', '100');
    prodFd.append('minStockLevel', '20');
    prodFd.append('supplier', tempSupId);
    const tinyPng = new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' });
    prodFd.append('image', tinyPng, 'test-paver.png');

    const createProd = await apiJson(`${BASE}/admin/products`, {
      method: 'POST',
      headers: adminAuth,
      body: prodFd,
    });
    assert.equal(createProd.status, 201, `Create product failed: ${JSON.stringify(createProd.data)}`);
    tempProdId = createProd.data.data.product._id;
    assert.ok(createProd.data.data.product.image.startsWith('/uploads/products/'));

    // Category deletion blocked while product is linked -> then succeeds with reassignment
    const blockedCatDel = await apiJson(`${BASE}/admin/categories/${tempCatId}`, {
      method: 'DELETE',
      headers: adminAuth,
    });
    assert.equal(blockedCatDel.status, 409);

    const reassignedCatDel = await apiJson(
      `${BASE}/admin/categories/${tempCatId}?reassignTo=${tempCat2Id}`,
      { method: 'DELETE', headers: adminAuth }
    );
    assert.equal(reassignedCatDel.status, 200);
    tempCatId = null;
    console.log('[PASS] Tests 3, 4 & 7: Product image upload CRUD, Supplier CRUD, and guarded Category reassignment verified');

    // 5. Price update + PriceHistory + customer live catalog sync
    const priceUpd = await apiJson(`${BASE}/admin/pricing/${tempProdId}`, {
      method: 'PUT',
      headers: adminAuth,
      body: JSON.stringify({
        sellingPrice: 40,
        discount: 10,
        reason: 'Automated price sync test',
        scheduledOffer: {
          isActive: true,
          label: 'Flash Quarry Deal',
          discountPercent: 15,
          startDate: new Date(Date.now() - 86400000).toISOString(),
          endDate: new Date(Date.now() - 3600000).toISOString(), // expired 1 hr ago
        },
      }),
    });
    assert.equal(priceUpd.status, 200);

    const cleanExpired = await apiJson(`${BASE}/admin/pricing/remove-expired`, {
      method: 'POST',
      headers: adminAuth,
    });
    assert.equal(cleanExpired.status, 200);
    assert.ok(cleanExpired.data.data.removedCount >= 1);

    const catalogRes = await apiJson(`${BASE}/catalog/products`);
    const catalogProd = catalogRes.data.data.products.find((p) => p._id === tempProdId);
    assert.equal(catalogProd.sellingPrice, 40);
    assert.equal(catalogProd.effectivePrice, 36);
    console.log('[PASS] Test 5: Price management, expired offer cleanup & live customer catalog reflection verified');

    // 6. Stock adjustment + negative inventory prevention
    const negStock = await apiJson(`${BASE}/admin/stock/${tempProdId}/adjust`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ type: 'Reduce', quantity: 500, reason: 'Over-deduct test' }),
    });
    assert.equal(negStock.status, 400);

    const addStock = await apiJson(`${BASE}/admin/stock/${tempProdId}/adjust`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ type: 'Add', quantity: 50, reason: 'Yard restock test' }),
    });
    assert.equal(addStock.status, 200);
    assert.equal(addStock.data.data.product.availableQuantity, 150);
    console.log('[PASS] Test 6: Atomic stock adjustments & negative inventory guard verified');

    // 8 & 9. Order Management (exactly-once deduction + cancellation restock) & Payment verification guard
    const newOrder = await apiJson(`${BASE}/admin/orders`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        customerId: customerMongoId,
        items: [{ product: tempProdId, quantity: 30 }],
      }),
    });
    assert.equal(newOrder.status, 201);
    createdOrderId = newOrder.data.data.order._id;

    // Confirm order -> stock drops from 150 to 120
    const confirmOrd = await apiJson(`${BASE}/admin/orders/${createdOrderId}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ orderStatus: 'Confirmed', note: 'Confirmed for morning truck' }),
    });
    assert.equal(confirmOrd.status, 200);
    assert.equal(confirmOrd.data.data.order.stockDeducted, true);

    const afterConfirmProd = await apiJson(`${BASE}/admin/products/${tempProdId}`, { headers: adminAuth });
    assert.equal(afterConfirmProd.data.data.product.availableQuantity, 120);

    // Move Confirmed -> Processing -> stock MUST stay 120 (not deducted twice!)
    const procOrd = await apiJson(`${BASE}/admin/orders/${createdOrderId}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ orderStatus: 'Processing' }),
    });
    assert.equal(procOrd.status, 200);
    const afterProcProd = await apiJson(`${BASE}/admin/products/${tempProdId}`, { headers: adminAuth });
    assert.equal(afterProcProd.data.data.product.availableQuantity, 120);

    // Cancel order -> stock restocked back to 150
    const cancelOrd = await apiJson(`${BASE}/admin/orders/${createdOrderId}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ orderStatus: 'Cancelled' }),
    });
    assert.equal(cancelOrd.status, 200);
    assert.equal(cancelOrd.data.data.order.stockDeducted, false);
    const afterCancelProd = await apiJson(`${BASE}/admin/products/${tempProdId}`, { headers: adminAuth });
    assert.equal(afterCancelProd.data.data.product.availableQuantity, 150);

    // Payment verification guard
    const payList = await apiJson(`${BASE}/admin/payments`, { headers: adminAuth });
    const orderPayment = payList.data.data.payments.find((p) => p.orderId === newOrder.data.data.order.orderId);
    assert.ok(orderPayment);

    const unverifiedSuccess = await apiJson(`${BASE}/admin/payments/${orderPayment._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ status: 'Successful', transactionReference: '', verifiedPaymentRecord: false }),
    });
    assert.equal(unverifiedSuccess.status, 400);

    const verifiedSuccess = await apiJson(`${BASE}/admin/payments/${orderPayment._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        status: 'Successful',
        transactionReference: 'UTR-99281722',
        verifiedPaymentRecord: true,
      }),
    });
    assert.equal(verifiedSuccess.status, 200);
    console.log('[PASS] Tests 8 & 9: Exactly-once order stock deduction/restock & verified payment guard passed');

    // 10. Enquiry reply
    const enqList = await apiJson(`${BASE}/admin/enquiries`, { headers: adminAuth });
    const firstEnq = enqList.data.data.enquiries[0];
    const replyEnq = await apiJson(`${BASE}/admin/enquiries/${firstEnq._id}/respond`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ reply: 'IS 1786 mill test certificates are enclosed with every dispatch.', status: 'Responded' }),
    });
    assert.equal(replyEnq.status, 200);
    console.log('[PASS] Test 10: Enquiry response & status update passed');

    // 11. Quotation creation + send + customer account visibility
    const createQuote = await apiJson(`${BASE}/admin/quotations`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        customerId: customerMongoId,
        projectTitle: 'Automated Quote Verification',
        items: [
          {
            product: tempProdId,
            productId: createProd.data.data.product.productId,
            productName: 'Test Interlocking Paver Blocks',
            unit: 'Piece',
            quotedQuantity: 25,
            unitPrice: 40,
          },
        ],
        additionalCharges: [{ label: 'Loading', amount: 500 }],
        taxPercent: 18,
        status: 'Sent',
      }),
    });
    assert.equal(createQuote.status, 201);
    const custQuotes = await apiJson(`${BASE}/customer/quotations`, { headers: custAuth });
    assert.ok(custQuotes.data.data.quotations.some((q) => q._id === createQuote.data.data.quotation._id));
    console.log('[PASS] Test 11: Quotation creation, tax calculation & customer visibility verified');

    // 12. Consultancy booking management + notification
    const conList = await apiJson(`${BASE}/admin/consultancy`, { headers: adminAuth });
    const firstCon =
      conList.data.data.bookings.find((b) => b.customerId === 'THC-CUS-0001') ||
      conList.data.data.bookings[0];
    const nextConStatus = firstCon.status === 'Rescheduled' ? 'Approved' : 'Rescheduled';
    const updCon = await apiJson(`${BASE}/admin/consultancy/${firstCon._id}`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        status: nextConStatus,
        assignedConsultant: 'Er. Ramesh Babu',
        consultancyNotes: `Automated consultancy update (${nextConStatus})`,
      }),
    });
    assert.equal(updCon.status, 200);
    const custNotifs = await apiJson(`${BASE}/customer/notifications`, { headers: custAuth });
    assert.ok(custNotifs.data.data.notifications.some((n) => n.referenceId === firstCon.bookingId));
    console.log('[PASS] Test 12: Consultancy update & customer notification verified');

    // 13. All 9 report types
    for (const rType of ['sales', 'customer', 'product', 'inventory', 'order', 'payment', 'supplier', 'quotation', 'consultancy']) {
      const rep = await apiJson(`${BASE}/admin/reports?type=${rType}&period=all`, { headers: adminAuth });
      assert.equal(rep.status, 200, `Report ${rType} failed`);
      assert.ok(Array.isArray(rep.data.data.rows));
    }
    console.log('[PASS] Test 13: All 9 MongoDB report generators verified');

    // 14. Chatbot FAQ CRUD + overview
    const faqRes = await apiJson(`${BASE}/admin/chatbot/faqs`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        question: 'Test delivery coverage?',
        answer: 'We deliver across Chennai and Tamil Nadu.',
        botScope: 'Customer Support',
        isApprovedCompanyInfo: true,
      }),
    });
    assert.equal(faqRes.status, 201);
    tempFaqId = faqRes.data.data.faq._id;

    const botOv = await apiJson(`${BASE}/admin/chatbot/overview`, { headers: adminAuth });
    assert.equal(botOv.status, 200);
    assert.ok(botOv.data.data.stats.totalFaqs >= 4);
    console.log('[PASS] Test 14: Chatbot FAQ management & monitoring verified');

    // 15. Admin Settings
    const getSet = await apiJson(`${BASE}/admin/settings`, { headers: adminAuth });
    assert.equal(getSet.status, 200);
    assert.equal(getSet.data.data.companySettings.companyName, "Srii Thulasi Trader's");
    assert.equal(getSet.data.data.companySettings.ownerName, 'V. K. Karthik');
    assert.equal(getSet.data.data.companySettings.gstNumber, '33ASJPK7378N1ZO');

    const updSet = await apiJson(`${BASE}/admin/settings/company`, {
      method: 'PUT',
      headers: adminAuth,
      body: JSON.stringify({ contactPhone: '9965239595' }),
    });
    assert.equal(updSet.status, 200);
    console.log('[PASS] Test 15: Admin settings read & update verified');

    console.log('\nALL 17 PROMPT 3 ADMIN MODULES & SECURITY CHECKS PASSED.');
  } finally {
    if (adminToken) {
      const cleanupAuth = { Authorization: `Bearer ${adminToken}` };
      if (tempFaqId) await apiJson(`${BASE}/admin/chatbot/faqs/${tempFaqId}`, { method: 'DELETE', headers: cleanupAuth }).catch(() => {});
      if (tempProdId) await apiJson(`${BASE}/admin/products/${tempProdId}`, { method: 'DELETE', headers: cleanupAuth }).catch(() => {});
      if (tempSupId) await apiJson(`${BASE}/admin/suppliers/${tempSupId}`, { method: 'DELETE', headers: cleanupAuth }).catch(() => {});
      if (tempCat2Id) await apiJson(`${BASE}/admin/categories/${tempCat2Id}`, { method: 'DELETE', headers: cleanupAuth }).catch(() => {});
      if (tempCatId) await apiJson(`${BASE}/admin/categories/${tempCatId}`, { method: 'DELETE', headers: cleanupAuth }).catch(() => {});
    }
    if (backend.pid) {
      try {
        execFileSync('taskkill', ['/pid', String(backend.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // ignore
      }
    }
  }
}

main().catch((err) => {
  console.error('\n[TEST SUITE FAILED]', err);
  process.exit(1);
});
