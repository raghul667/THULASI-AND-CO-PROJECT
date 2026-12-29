import { execFileSync, spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import path from 'node:path';

const WORKSPACE = process.cwd();
const TEST_PORT = '5055';

function startBackendOnPort(port) {
  return spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(WORKSPACE, 'backend'),
    env: {
      ...process.env,
      PORT: port,
    },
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
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, headers: res.headers, data };
}

async function main() {
  const backend = startBackendOnPort(TEST_PORT);
  backend.stdout.on('data', (chunk) => process.stdout.write(`[TEST-API] ${chunk}`));
  backend.stderr.on('data', (chunk) => process.stderr.write(`[TEST-API:err] ${chunk}`));

  let tempCustomerId = null;
  let adminToken = null;

  try {
    const healthJson = await waitForHealth(`http://127.0.0.1:${TEST_PORT}/api/health`);
    assert.equal(healthJson.data.database.connected, true);
    console.log('\n[PASS] Isolated backend connected to MongoDB:', healthJson.data.database);

    // Check running Vite frontend + /api proxy on 5173 if active
    try {
      for (const route of ['/', '/login', '/register', '/admin/login', '/forgot-password', '/reset-password']) {
        const pageRes = await fetch(`http://127.0.0.1:5173${route}`);
        assert.equal(pageRes.status, 200, `SPA route ${route} should return 200`);
      }
      const proxyHealth = await apiJson('http://127.0.0.1:5173/api/health');
      assert.equal(proxyHealth.status, 200);
      assert.equal(proxyHealth.data.data.database.connected, true);
      console.log('[PASS] Live Vite (:5173) SPA routes and /api/health proxy to (:5000) verified');
    } catch (proxyErr) {
      console.warn('[WARN] Live dev server check skipped or unavailable:', proxyErr.message);
    }

    const BASE = `http://127.0.0.1:${TEST_PORT}/api`;

    // TEST 1: Admin can log in successfully (by Email AND Admin ID THC-ADM-0001)
    const adminByEmail = await apiJson(`${BASE}/auth/admin/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'admin@thulasyandco.com', password: 'Admin@1234' }),
    });
    assert.equal(adminByEmail.status, 200);
    assert.equal(adminByEmail.data.data.user.role, 'admin');
    assert.equal(adminByEmail.data.data.user.adminId, 'THC-ADM-0001');
    assert.equal(adminByEmail.data.data.user.password, undefined);

    const adminById = await apiJson(`${BASE}/auth/admin/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: 'THC-ADM-0001', password: 'Admin@1234' }),
    });
    assert.equal(adminById.status, 200);
    adminToken = adminById.data.data.token;
    console.log('[PASS] Test 1: Admin login succeeded by Email and Admin ID (THC-ADM-0001)');

    // TEST 2: Customer can register successfully with auto-generated THC-CUS-XXXX
    const uniqueEmail = `test.builder.${Date.now()}@example.com`;
    const regRes = await apiJson(`${BASE}/auth/customer/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Vikram Civil Works',
        email: uniqueEmail,
        phone: '9876543210',
        password: 'Builder@123',
        confirmPassword: 'Builder@123',
        address: '45 Mount Road, Guindy',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600032',
      }),
    });
    assert.equal(regRes.status, 201, `Expected 201, got ${JSON.stringify(regRes.data)}`);
    const newCustUser = regRes.data.data.user;
    tempCustomerId = newCustUser._id;
    assert.match(newCustUser.customerId, /^THC-CUS-\d{4}$/);
    assert.equal(newCustUser.role, 'customer');
    assert.equal(newCustUser.status, 'Active');
    assert.equal(newCustUser.password, undefined);
    console.log(`[PASS] Test 2: Customer registered with generated ID ${newCustUser.customerId}`);

    // TEST 5: Duplicate customer registration is rejected
    const dupRes = await apiJson(`${BASE}/auth/customer/register`, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate Builder',
        email: uniqueEmail,
        phone: '9876543210',
        password: 'Builder@123',
        confirmPassword: 'Builder@123',
        address: '45 Mount Road',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600032',
      }),
    });
    assert.equal(dupRes.status, 409);
    console.log('[PASS] Test 5: Duplicate customer registration rejected (409)');

    // TEST 3: Customer can log in successfully (by Email and generated Customer ID, plus existing THC-CUS-0001)
    const custLoginRes = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({
        identifier: newCustUser.customerId,
        password: 'Builder@123',
        rememberMe: true,
      }),
    });
    assert.equal(custLoginRes.status, 200);
    const custToken = custLoginRes.data.data.token;

    const existingCustRes = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({
        identifier: 'customer@thulasyandco.com',
        password: 'Customer@1234',
      }),
    });
    assert.equal(existingCustRes.status, 200);
    console.log('[PASS] Test 3: Customer login succeeded (new Customer ID + existing customer@thulasyandco.com)');

    // TEST 4: Invalid passwords are rejected
    const badPassRes = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: uniqueEmail, password: 'WrongPassword!' }),
    });
    assert.equal(badPassRes.status, 401);
    console.log('[PASS] Test 4: Invalid password rejected (401)');

    // TEST 15: Session Hydration / Persistence check via /api/auth/me
    const meRes = await apiJson(`${BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.data.user.customerId, newCustUser.customerId);
    console.log('[PASS] Test 15: Auth token persistence hydration verified via /api/auth/me');

    // TEST 6 & 7: Customer cannot access admin login, admin dashboard API, or admin customer APIs
    const custOnAdminLogin = await apiJson(`${BASE}/auth/admin/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: uniqueEmail, password: 'Builder@123' }),
    });
    assert.equal(custOnAdminLogin.status, 403);

    const custOnAdminDash = await apiJson(`${BASE}/auth/admin-overview`, {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.equal(custOnAdminDash.status, 403);

    const custOnAdminUsers = await apiJson(`${BASE}/admin/customers`, {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.equal(custOnAdminUsers.status, 403);
    console.log('[PASS] Tests 6 & 7: Customer blocked from Admin Login, Admin Dashboard API, and Admin Customer APIs (403)');

    // TEST 8 & 9: Admin can access admin dashboard and view/search customer records (without passwords)
    const adminDash = await apiJson(`${BASE}/auth/admin-overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminDash.status, 200);

    const searchCust = await apiJson(
      `${BASE}/admin/customers?search=${encodeURIComponent(newCustUser.customerId)}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(searchCust.status, 200);
    assert.equal(searchCust.data.data.customers.length, 1);
    assert.equal(searchCust.data.data.customers[0].password, undefined);

    const custDetail = await apiJson(`${BASE}/admin/customers/${tempCustomerId}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(custDetail.status, 200);
    assert.equal(custDetail.data.data.customer.password, undefined);
    assert.ok(Array.isArray(custDetail.data.data.orderHistory));
    assert.ok(Array.isArray(custDetail.data.data.enquiryHistory));
    console.log('[PASS] Tests 8 & 9: Admin accessed dashboard, searched by Customer ID, and inspected profile/history without passwords');

    // Role escalation protection
    const escalateRes = await apiJson(`${BASE}/admin/customers/${tempCustomerId}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ role: 'admin', name: 'Hack Attempt' }),
    });
    assert.equal(escalateRes.status, 403);
    console.log('[PASS] Role escalation via Admin customer edit strictly rejected (403)');

    // TEST 12: Customer can update their profile
    const updateProfileRes = await apiJson(`${BASE}/customer/profile`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        name: 'Vikram Civil Infrastructure',
        phone: '9876501234',
        companyName: 'Vikram Buildcon LLP',
        address: '88 OMR Highway, Perungudi',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600096',
      }),
    });
    assert.equal(updateProfileRes.status, 200);
    assert.equal(updateProfileRes.data.data.user.city, 'Chennai');
    assert.equal(updateProfileRes.data.data.user.companyName, 'Vikram Buildcon LLP');
    console.log('[PASS] Test 12: Customer updated profile successfully');

    // TEST 10 & 11: Admin can block customer, and blocked customer cannot log in (or use old token)
    const blockRes = await apiJson(`${BASE}/admin/customers/${tempCustomerId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Blocked' }),
    });
    assert.equal(blockRes.status, 200);
    assert.equal(blockRes.data.data.customer.status, 'Blocked');

    const blockedLogin = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: uniqueEmail, password: 'Builder@123' }),
    });
    assert.equal(blockedLogin.status, 403);

    const blockedMe = await apiJson(`${BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.equal(blockedMe.status, 403);
    console.log('[PASS] Tests 10 & 11: Admin blocked customer; blocked customer login & active token rejected (403)');

    // Reactivate customer before password reset test
    const reactivateRes = await apiJson(`${BASE}/admin/customers/${tempCustomerId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Active' }),
    });
    assert.equal(reactivateRes.status, 200);

    // TEST 14: Password reset works end-to-end and invalidates token after use
    const forgotRes = await apiJson(`${BASE}/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email: uniqueEmail, portal: 'customer' }),
    });
    assert.equal(forgotRes.status, 200);
    const resetToken = forgotRes.data.data?.devResetFlow?.token;
    assert.ok(resetToken, 'Development mode reset token returned');

    const verifyTokenRes = await apiJson(`${BASE}/auth/verify-reset-token/${resetToken}`);
    assert.equal(verifyTokenRes.status, 200);
    assert.equal(verifyTokenRes.data.data.valid, true);

    const resetRes = await apiJson(`${BASE}/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify({
        token: resetToken,
        password: 'NewBuilder@456',
        confirmPassword: 'NewBuilder@456',
      }),
    });
    assert.equal(resetRes.status, 200);

    const reuseRes = await apiJson(`${BASE}/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify({
        token: resetToken,
        password: 'Another@789',
        confirmPassword: 'Another@789',
      }),
    });
    assert.equal(reuseRes.status, 400);

    const oldPassLogin = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: uniqueEmail, password: 'Builder@123' }),
    });
    assert.equal(oldPassLogin.status, 401);

    const newPassLogin = await apiJson(`${BASE}/auth/customer/login`, {
      method: 'POST',
      body: JSON.stringify({ identifier: uniqueEmail, password: 'NewBuilder@456' }),
    });
    assert.equal(newPassLogin.status, 200);
    console.log('[PASS] Test 14: Password reset verified, single-use token invalidated, new password accepted');

    // TEST 13: Logout endpoint
    const logoutRes = await apiJson(`${BASE}/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    console.log('[PASS] Test 13: Logout endpoint returned 200');

    // Delete temporary test customer cleanly
    const delRes = await apiJson(`${BASE}/admin/customers/${tempCustomerId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delRes.status, 200);
    tempCustomerId = null;
    console.log('[PASS] Cleanup: Deleted temporary test customer via Admin API');

    // Rate limiting check (isolated to port 5055)
    let hitRateLimit = false;
    for (let i = 0; i < 12; i += 1) {
      const attempt = await apiJson(`${BASE}/auth/customer/login`, {
        method: 'POST',
        body: JSON.stringify({ identifier: 'customer@thulasyandco.com', password: 'WrongPassword' }),
      });
      if (attempt.status === 429) {
        hitRateLimit = true;
        break;
      }
    }
    assert.equal(hitRateLimit, true, 'Login rate limiter must return HTTP 429 after repeated failures');
    console.log('[PASS] Security: Login rate limiter triggered HTTP 429 after repeated failures');

    console.log('\nALL 15 AUTHENTICATION & SECURITY TEST CASES PASSED.');
  } finally {
    if (tempCustomerId && adminToken) {
      try {
        await fetch(`http://127.0.0.1:${TEST_PORT}/api/admin/customers/${tempCustomerId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      } catch {
        // ignore
      }
    }
    if (backend.pid) {
      try {
        execFileSync('taskkill', ['/pid', String(backend.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // already exited
      }
    }
  }
}

main().catch((err) => {
  console.error('\n[TEST SUITE FAILED]', err);
  process.exit(1);
});
