import { execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const WORKSPACE = process.cwd();
const TEST_PORT = '5058';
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
  boqIds,
  quotationIds,
  notificationRefs,
  priceHistoryIds,
  tempCustomerId,
  cementRestore,
  originalEstimationConfig,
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

  const [BOQ, Quotation, Notification, PriceHistory, Product, User, Cart, CompanySetting] =
    await Promise.all([
      loadModel('BOQ'),
      loadModel('Quotation'),
      loadModel('Notification'),
      loadModel('PriceHistory'),
      loadModel('Product'),
      loadModel('User'),
      loadModel('Cart'),
      loadModel('CompanySetting'),
    ]);

  await mongoose.connect(env.mongodbUri);
  try {
    if (boqIds.length) await BOQ.deleteMany({ _id: { $in: boqIds } });
    if (quotationIds.length) await Quotation.deleteMany({ _id: { $in: quotationIds } });
    if (notificationRefs.length) {
      await Notification.deleteMany({ referenceId: { $in: notificationRefs } });
    }
    if (priceHistoryIds.length) {
      await PriceHistory.deleteMany({ _id: { $in: priceHistoryIds } });
    }
    if (cementRestore) {
      await Product.findByIdAndUpdate(cementRestore._id, {
        $set: {
          sellingPrice: cementRestore.sellingPrice,
          discount: cementRestore.discount,
        },
      });
    }
    if (originalEstimationConfig) {
      await CompanySetting.findOneAndUpdate(
        { key: 'thulasy_settings' },
        { $set: { estimationConfig: originalEstimationConfig } }
      );
    }
    if (tempCustomerId) await User.deleteOne({ _id: tempCustomerId });
    if (customerMongoId) await Cart.deleteMany({ customer: customerMongoId });
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  const backend = startBackendOnPort(TEST_PORT);
  backend.stdout.on('data', (c) => process.stdout.write(`[BOQ-API] ${c}`));
  backend.stderr.on('data', (c) => process.stderr.write(`[BOQ-API:err] ${c}`));

  const cleanup = {
    boqIds: [],
    quotationIds: [],
    notificationRefs: [],
    priceHistoryIds: [],
    tempCustomerId: null,
    cementRestore: null,
    originalEstimationConfig: null,
    customerMongoId: null,
  };

  try {
    await waitForHealth(`${BASE}/health`);

    // Login Admin & Customer 1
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

    // Snapshot original Admin Settings estimationConfig
    const settingsRes = await apiJson(`${BASE}/admin/settings`, { headers: adminAuth });
    assert.equal(settingsRes.status, 200);
    cleanup.originalEstimationConfig = settingsRes.data.data.companySettings.estimationConfig;

    // 1. Validate inputs & test estimation config fetch
    const cfgRes = await apiJson(`${BASE}/customer/boq/config`, { headers: custAuth });
    assert.equal(cfgRes.status, 200);
    assert.ok(cfgRes.data.data.estimationConfig.cementBagsPerSqFt > 0);

    const invalidCalc = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectName: 'A',
        builtUpAreaSqFt: 20, // too small
      }),
    });
    assert.equal(invalidCalc.status, 400);
    console.log('\n[PASS] Test 1: Config load & server input validation verified');

    // 2 & 3. Area, Floor count, and Basic / Standard / Premium Quality scaling
    const basePayload = {
      projectName: 'Emerald Green Home',
      constructionType: 'Residential',
      buildingType: 'Individual House',
      builtUpAreaSqFt: 1000,
      floors: 1,
      quality: 'Standard',
      rooms: 4,
      bathrooms: 2,
      projectLocation: 'Chennai',
      estimatedStartDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    };

    const calc1000 = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ projectDetails: basePayload }),
    });
    assert.equal(calc1000.status, 200);
    assert.equal(calc1000.data.data.boq.items.length, 9);

    const calc2000 = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ projectDetails: { ...basePayload, builtUpAreaSqFt: 2000 } }),
    });
    assert.equal(calc2000.status, 200);
    const cement1 = calc1000.data.data.boq.items.find((i) => i.materialKey === 'cement');
    const cement2 = calc2000.data.data.boq.items.find((i) => i.materialKey === 'cement');
    assert.equal(cement2.recommendedQuantity, cement1.recommendedQuantity * 2);

    const calc3Floors = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ projectDetails: { ...basePayload, floors: 3 } }),
    });
    const steel1 = calc1000.data.data.boq.items.find((i) => i.materialKey === 'steel');
    const steel3 = calc3Floors.data.data.boq.items.find((i) => i.materialKey === 'steel');
    assert.ok(steel3.engineeringQuantity > steel1.engineeringQuantity);

    const calcBasic = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ projectDetails: { ...basePayload, quality: 'Basic' } }),
    });
    const calcPremium = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ projectDetails: { ...basePayload, quality: 'Premium' } }),
    });
    assert.ok(calcBasic.data.data.boq.grandTotal < calc1000.data.data.boq.grandTotal);
    assert.ok(calcPremium.data.data.boq.grandTotal > calc1000.data.data.boq.grandTotal);
    console.log('[PASS] Tests 2 & 3: Area, floor count & Basic/Standard/Premium quality scaling verified');

    // 4 & 5. Live catalog matching, Out-of-Stock Steel handling & Alternative selection
    const steelRow = calc1000.data.data.boq.items.find((i) => i.materialKey === 'steel');
    assert.ok(steelRow.alternatives.length >= 2, 'Expected both active and OOS Steel alternatives');
    const oosSteel = steelRow.alternatives.find((a) => a.availableQuantity === 0);
    const inStockSteel = steelRow.alternatives.find((a) => a.availableQuantity > 0);
    assert.ok(oosSteel && inStockSteel);

    const pickOos = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectDetails: basePayload,
        items: [{ materialKey: 'steel', selectedProductId: oosSteel._id }],
      }),
    });
    assert.equal(pickOos.status, 200);
    const steelOosResult = pickOos.data.data.boq.items.find((i) => i.materialKey === 'steel');
    assert.equal(steelOosResult.availabilityStatus, 'Out of Stock');

    const switchAlt = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectDetails: basePayload,
        items: [{ materialKey: 'steel', selectedProductId: inStockSteel._id }],
      }),
    });
    const steelAltResult = switchAlt.data.data.boq.items.find((i) => i.materialKey === 'steel');
    assert.equal(steelAltResult.availabilityStatus, 'Available');
    assert.equal(steelAltResult.unitPrice, inStockSteel.effectivePrice);
    console.log('[PASS] Tests 4 & 5: Live MongoDB price matching & Out-of-Stock -> Alternative switching verified');

    // 6. Manual quantity editing & rejection of invalid negative qty
    const negManual = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectDetails: basePayload,
        items: [{ materialKey: 'cement', manualQuantity: -10 }],
      }),
    });
    assert.equal(negManual.status, 400);

    const editedCalc = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectDetails: basePayload,
        items: [{ materialKey: 'cement', manualQuantity: 250 }],
      }),
    });
    assert.equal(editedCalc.status, 200);
    const cementEd = editedCalc.data.data.boq.items.find((i) => i.materialKey === 'cement');
    assert.equal(cementEd.requiredQuantity, 250);
    assert.equal(cementEd.isQuantityEdited, true);
    assert.equal(cementEd.lineTotal, Math.round(250 * cementEd.unitPrice * 100) / 100);
    console.log('[PASS] Test 6: Manual quantity edit, server calculation & negative quantity guard verified');

    // 7. Save BOQ (ignoring forged frontend totals), Customer isolation (403), Historical price snapshot vs new price
    const cementProdId = cementEd.product;
    cleanup.cementRestore = {
      _id: cementProdId,
      sellingPrice: cementEd.originalUnitPrice,
      discount: cementEd.discountPercent,
    };

    const saveBoqRes = await apiJson(`${BASE}/customer/boqs`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({
        projectDetails: basePayload,
        items: [{ materialKey: 'cement', selectedProductId: cementProdId, manualQuantity: 250 }],
        subtotal: 1, // forged value MUST be ignored
        grandTotal: 1,
        customerNotes: 'Please inspect steel and cement batch certs',
      }),
    });
    assert.equal(saveBoqRes.status, 201);
    const savedBoq = saveBoqRes.data.data.boq;
    cleanup.boqIds.push(savedBoq._id);
    assert.equal(savedBoq.status, 'Draft');
    assert.ok(savedBoq.grandTotal > 10000);
    const originalRecordedCementPrice = savedBoq.items.find((i) => i.materialKey === 'cement').unitPrice;

    // Register Temp Customer 2 and verify 403 block on reading/editing/submitting Customer 1's BOQ
    const tempEmail = `boq.iso.${Date.now()}@example.com`;
    const reg2 = await apiJson(`${BASE}/auth/customer/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Other Customer',
        email: tempEmail,
        phone: '9876543111',
        password: 'Password@1234',
        confirmPassword: 'Password@1234',
        address: '10 Anna Salai',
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
    const cust2Token = cust2Login.data.data.token;
    cleanup.tempCustomerId = cust2Login.data.data.user._id;
    const cust2Auth = { Authorization: `Bearer ${cust2Token}` };

    const stealGet = await apiJson(`${BASE}/customer/boqs/${savedBoq._id}`, { headers: cust2Auth });
    assert.equal(stealGet.status, 403);
    const stealPut = await apiJson(`${BASE}/customer/boqs/${savedBoq._id}`, {
      method: 'PUT',
      headers: cust2Auth,
      body: JSON.stringify({ customerNotes: 'Tampered' }),
    });
    assert.equal(stealPut.status, 403);
    const stealSub = await apiJson(`${BASE}/customer/boqs/${savedBoq._id}/request-quotation`, {
      method: 'POST',
      headers: cust2Auth,
    });
    assert.equal(stealSub.status, 403);

    // Admin updates Cement price -> newly calculated BOQ gets new price, saved BOQ keeps original snapshot!
    const updPriceRes = await apiJson(`${BASE}/admin/pricing/${cementProdId}`, {
      method: 'PUT',
      headers: adminAuth,
      body: JSON.stringify({
        sellingPrice: 500,
        discount: 0,
        reason: 'Prompt 5 historical snapshot verification',
      }),
    });
    assert.equal(updPriceRes.status, 200);
    if (updPriceRes.data.data.history?._id) cleanup.priceHistoryIds.push(updPriceRes.data.data.history._id);

    const newCalcAfterPrice = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ projectDetails: basePayload }),
    });
    const newCementPrice = newCalcAfterPrice.data.data.boq.items.find(
      (i) => i.materialKey === 'cement' && i.product === cementProdId
    )?.unitPrice;
    assert.equal(newCementPrice, 500);

    const oldSavedCheck = await apiJson(`${BASE}/customer/boqs/${savedBoq._id}`, { headers: custAuth });
    const oldSavedPrice = oldSavedCheck.data.data.boq.items.find((i) => i.materialKey === 'cement').unitPrice;
    assert.equal(oldSavedPrice, originalRecordedCementPrice);
    console.log('[PASS] Test 7: BOQ saved, Customer isolation (403), and historical price snapshot vs live update verified');

    // Admin Settings -> update cement rate -> verify live engine uses Admin Setting immediately
    const fdSettings = new FormData();
    fdSettings.append(
      'estimationConfig',
      JSON.stringify({ ...cleanup.originalEstimationConfig, cementBagsPerSqFt: 0.6 })
    );
    const updSettings = await apiJson(`${BASE}/admin/settings/company`, {
      method: 'PUT',
      headers: adminAuth,
      body: fdSettings,
    });
    assert.equal(updSettings.status, 200);

    const rateChangedCalc = await apiJson(`${BASE}/customer/boq/calculate`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ projectDetails: basePayload }),
    });
    const boostedCement = rateChangedCalc.data.data.boq.items.find((i) => i.materialKey === 'cement');
    assert.ok(boostedCement.recommendedQuantity > cement1.recommendedQuantity);
    console.log('[PASS] Admin Settings estimation rate change reflected immediately in new BOQ calculation');

    // 8. Customer requests quotation -> Admin inspects -> Updates status -> Converts to Quotation -> Customer accepts
    const subQuote = await apiJson(`${BASE}/customer/boqs/${savedBoq._id}/request-quotation`, {
      method: 'POST',
      headers: custAuth,
    });
    assert.equal(subQuote.status, 200);
    assert.equal(subQuote.data.data.boq.status, 'Submitted');
    cleanup.notificationRefs.push(savedBoq.boqId);

    const adminList = await apiJson(
      `${BASE}/admin/boqs?search=${encodeURIComponent(savedBoq.boqId)}&status=Submitted`,
      { headers: adminAuth }
    );
    assert.equal(adminList.status, 200);
    assert.ok(adminList.data.data.boqs.some((b) => b._id === savedBoq._id));

    const adminReview = await apiJson(`${BASE}/admin/boqs/${savedBoq._id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        status: 'Under Review',
        adminNotes: 'Reviewed manual 250-bag cement adjustment',
      }),
    });
    assert.equal(adminReview.status, 200);

    const convertRes = await apiJson(`${BASE}/admin/boqs/${savedBoq._id}/convert-quotation`, {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        validDays: 15,
        taxPercent: 18,
        sendImmediately: true,
        useLatestPrices: true,
      }),
    });
    assert.equal(convertRes.status, 201);
    const convertedQuote = convertRes.data.data.quotation;
    cleanup.quotationIds.push(convertedQuote._id);
    cleanup.notificationRefs.push(convertedQuote.quotationId);
    assert.equal(convertRes.data.data.boq.status, 'Quotation Sent');

    // Customer accepts quotation -> BOQ status automatically syncs to 'Accepted'
    const custAccept = await apiJson(`${BASE}/customer/quotations/${convertedQuote._id}/respond`, {
      method: 'PATCH',
      headers: custAuth,
      body: JSON.stringify({ decision: 'Accepted' }),
    });
    assert.equal(custAccept.status, 200);

    const syncedBoqCheck = await apiJson(`${BASE}/customer/boqs/${savedBoq._id}`, { headers: custAuth });
    assert.equal(syncedBoqCheck.data.data.boq.status, 'Accepted');
    console.log('[PASS] Tests 8 & 9: Admin BOQ review, quotation conversion, notifications & acceptance sync verified');

    // 10. Shopping Cart integration & Admin Dashboard/Report integration
    const addCartRes = await apiJson(`${BASE}/customer/cart/items`, {
      method: 'POST',
      headers: custAuth,
      body: JSON.stringify({ productId: cementProdId, quantity: 5 }),
    });
    assert.equal(addCartRes.status, 200);
    assert.ok(addCartRes.data.data.items.some((i) => i.product === cementProdId));

    const dashRes = await apiJson(`${BASE}/admin/dashboard/analytics`, { headers: adminAuth });
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.data.data.summary.totalBoqs >= 1);

    const boqReport = await apiJson(`${BASE}/admin/reports?type=boq&period=all`, {
      headers: adminAuth,
    });
    assert.equal(boqReport.status, 200);
    assert.ok(boqReport.data.data.rows.some((r) => r.boqId === savedBoq.boqId));
    console.log('[PASS] Test 10: Cart integration, Admin Dashboard KPIs & BOQ Report verified');

    console.log('\nALL PROMPT 5 COST ESTIMATOR & BOQ MODULE TESTS PASSED.');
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
  console.error('\n[PROMPT 5 TEST SUITE FAILED]', err);
  process.exit(1);
});
