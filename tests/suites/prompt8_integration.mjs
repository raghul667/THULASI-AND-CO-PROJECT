import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const WORKSPACE = process.cwd();
const TEST_PORT = '5065';
const BASE = `http://127.0.0.1:${TEST_PORT}/api`;

function startBackendOnPort(port) {
  return spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(WORKSPACE, 'backend'),
    env: { ...process.env, PORT: port },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function waitForHealth(url, timeoutMs = 18000) {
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

async function main() {
  const backend = startBackendOnPort(TEST_PORT);
  backend.stdout.on('data', (c) => process.stdout.write(`[INT-API] ${c}`));
  backend.stderr.on('data', (c) => process.stderr.write(`[INT-API:err] ${c}`));

  try {
    const health = await waitForHealth(`${BASE}/health`);
    assert.equal(health.success, true);
    assert.equal(health.data.database.connected, true);

    // 1. Security Headers Verification
    const hRes = await fetch(`${BASE}/health`);
    assert.equal(hRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(hRes.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.equal(hRes.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(hRes.headers.get('x-powered-by'), null);
    console.log('[PASS] Test 1: HTTP security headers & X-Powered-By removal verified');

    // 2. CORS Origin Enforcement, Error Header & Preflight OPTIONS Verification
    for (const trustedOrigin of [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:5174',
      'HTTP://Localhost:5173/',
    ]) {
      const preflight = await fetch(`${BASE}/auth/admin/login`, {
        method: 'OPTIONS',
        headers: {
          Origin: trustedOrigin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Content-Type, Authorization',
        },
      });
      assert.equal(preflight.status, 204);
      assert.equal(preflight.headers.get('access-control-allow-origin'), trustedOrigin);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
      assert.notEqual(preflight.headers.get('access-control-allow-origin'), '*');
    }

    const trustedErrorCors = await fetch(`${BASE}/non-existent-endpoint-cors-check`, {
      headers: { Origin: 'http://127.0.0.1:5173' },
    });
    assert.equal(trustedErrorCors.status, 404);
    assert.equal(trustedErrorCors.headers.get('access-control-allow-origin'), 'http://127.0.0.1:5173');
    assert.equal(trustedErrorCors.headers.get('access-control-allow-credentials'), 'true');

    const badCors = await fetch(`${BASE}/health`, {
      headers: { Origin: 'https://untrusted-site.example' },
    });
    assert.equal(badCors.status, 403);
    assert.equal(badCors.headers.get('access-control-allow-origin'), null);
    console.log('[PASS] Test 2: Trusted origins + error headers (204/404) & untrusted CORS rejection (403) verified');

    // 3. NoSQL Operator Injection Sanitization
    const nosqlLogin = await fetch(`${BASE}/auth/customer/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: { $ne: null }, password: { $gt: '' } }),
    });
    assert.ok([400, 401].includes(nosqlLogin.status));

    const nosqlCatalog = await fetch(`${BASE}/catalog/products?category[$ne]=invalid`);
    const catalogPayload = await nosqlCatalog.json();
    assert.equal(nosqlCatalog.status, 200);
    assert.equal(catalogPayload.success, true);
    console.log('[PASS] Test 3: MongoDB operator injection sanitization verified');

    // 4. Malformed JSON validation in Admin Settings returns 400 (no 500 crash)
    const adminLoginRes = await fetch(`${BASE}/auth/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'admin@thulasyandco.com', password: process.env.TEST_ADMIN_PASSWORD || 'Admin@1234' }),
    });
    const adminData = await adminLoginRes.json();
    const adminToken = adminData.data?.token;
    assert.ok(adminToken);

    const malformedSettings = await fetch(`${BASE}/admin/settings/company`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ estimationConfig: '{not-valid-json' }),
    });
    assert.equal(malformedSettings.status, 400);
    console.log('[PASS] Test 4: Malformed JSON settings payload cleanly returns HTTP 400');

    // 5. 404 Handler for unmatched API endpoints
    const api404 = await fetch(`${BASE}/non-existent-endpoint-check`);
    assert.equal(api404.status, 404);
    console.log('[PASS] Test 5: API 404 handler verified');

    // 6. Database Integrity Audit Verification
    const mongooseUrl = pathToFileURL(
      path.join(WORKSPACE, 'backend', 'node_modules', 'mongoose', 'index.js')
    ).href;
    const envUrl = pathToFileURL(path.join(WORKSPACE, 'backend', 'src', 'config', 'env.js')).href;
    const auditUrl = pathToFileURL(path.join(WORKSPACE, 'backend', 'src', 'utils', 'integrityAudit.js')).href;

    const { default: mongoose } = await import(mongooseUrl);
    const { env } = await import(envUrl);
    const { runDatabaseIntegrityAudit } = await import(auditUrl);

    await mongoose.connect(env.mongodbUri);
    const auditReport = await runDatabaseIntegrityAudit();
    await mongoose.disconnect();

    assert.equal(auditReport.criticalIssues.length, 0, `Critical DB issues: ${auditReport.criticalIssues.join('; ')}`);
    assert.equal(auditReport.warnings.length, 0, `DB warnings: ${auditReport.warnings.join('; ')}`);
    assert.equal(auditReport.healthy, true);
    console.log('[PASS] Test 6: Full MongoDB schema, unique ID, order/payment & ref integrity audit PASSED (0 issues)');

    // 7. Production Build Bundle Split & Zero-Secret Audit
    const distAssetsDir = path.join(WORKSPACE, 'frontend', 'dist', 'assets');
    assert.equal(fs.existsSync(distAssetsDir), true, 'frontend/dist/assets must exist');

    const jsFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
    const entryFiles = jsFiles.filter((f) => f.startsWith('index-'));
    assert.equal(entryFiles.length, 1, 'Expected single split index-* entry chunk');

    const entrySizeKb = fs.statSync(path.join(distAssetsDir, entryFiles[0])).size / 1024;
    assert.ok(entrySizeKb < 150, `Expected entry bundle < 150 kB, got ${entrySizeKb.toFixed(1)} kB`);

    for (const file of jsFiles) {
      const code = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
      assert.equal(code.includes('LLM_API_KEY'), false);
      assert.equal(code.includes('GEMINI_API_KEY'), false);
      assert.equal(code.includes('OPENAI_API_KEY'), false);
      assert.equal(code.includes('Admin@1234'), false, `Hardcoded admin credential leaked in ${file}`);
      assert.equal(code.includes('Customer@1234'), false, `Hardcoded customer credential leaked in ${file}`);
      assert.equal(/THULASY AND CO/i.test(code), false, `Old company name leaked in ${file}`);
    }
    console.log(
      `[PASS] Test 7: Frontend code-split entry bundle is ${entrySizeKb.toFixed(2)} kB (< 150 kB) with ZERO leaked keys, seeded passwords, or old brand (${jsFiles.length} chunks scanned)`
    );

    // 8. Product & Category Local Image Asset Verification
    const fullCatalogRes = await fetch(`${BASE}/catalog/products?limit=100`);
    assert.equal(fullCatalogRes.status, 200);
    const fullCatalogJson = await fullCatalogRes.json();
    const activeProducts = fullCatalogJson.data?.products || [];
    const activeCategories = fullCatalogJson.data?.categories || [];
    assert.ok(activeProducts.length > 0, 'Expected active products in catalog');
    assert.ok(activeCategories.length > 0, 'Expected active categories in catalog');

    for (const p of activeProducts) {
      assert.ok(p.image && p.image.startsWith('/uploads/'), `Product ${p.productId} missing /uploads/ image path`);
      const absImg = path.join(WORKSPACE, 'backend', p.image.replace(/^\//, ''));
      assert.equal(fs.existsSync(absImg), true, `Missing product image file: ${absImg}`);
      assert.ok(fs.statSync(absImg).size > 1024, `Empty or placeholder product image file: ${absImg}`);
    }
    for (const c of activeCategories) {
      assert.ok(c.image && c.image.startsWith('/uploads/'), `Category ${c.categoryId} missing /uploads/ image path`);
      const absCatImg = path.join(WORKSPACE, 'backend', c.image.replace(/^\//, ''));
      assert.equal(fs.existsSync(absCatImg), true, `Missing category image file: ${absCatImg}`);
      assert.ok(fs.statSync(absCatImg).size > 1024, `Empty or placeholder category image file: ${absCatImg}`);
    }
    console.log(
      `[PASS] Test 8: Verified all ${activeProducts.length} active products and ${activeCategories.length} categories have non-empty local image files`
    );

    // 9. Duplicate Product Prevention Audit (Create & Update return HTTP 409)
    const sample = activeProducts[0];
    const sampleCatId = sample.category?._id || sample.category;
    const exactDupRes = await fetch(`${BASE}/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: `  ${sample.name.toLowerCase()}  `,
        brand: sample.brand || 'THULASI Standard',
        category: sampleCatId,
        unit: sample.unit,
        purchasePrice: sample.purchasePrice || 100,
        sellingPrice: sample.sellingPrice || 120,
      }),
    });
    assert.equal(exactDupRes.status, 409, 'Expected 409 on exact normalized duplicate product create');

    const tmtSample =
      activeProducts.find((p) => /\bBars?\b/i.test(p.name)) || sample;
    const swappedBarName = /\bBars\b/.test(tmtSample.name)
      ? tmtSample.name.replace(/\bBars\b/, 'Bar')
      : /\bBar\b/.test(tmtSample.name)
        ? tmtSample.name.replace(/\bBar\b/, 'Bars')
        : tmtSample.name.replace(/-/g, ' ');
    const variantDupRes = await fetch(`${BASE}/admin/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: swappedBarName,
        brand: tmtSample.brand || 'THULASI Standard',
        category: tmtSample.category?._id || tmtSample.category,
        unit: tmtSample.unit,
        purchasePrice: tmtSample.purchasePrice || 100,
        sellingPrice: tmtSample.sellingPrice || 120,
      }),
    });
    if (variantDupRes.status === 201) {
      const accidental = await variantDupRes.json();
      if (accidental.data?.product?._id) {
        await fetch(`${BASE}/admin/products/${accidental.data.product._id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      }
    }
    assert.equal(variantDupRes.status, 409, 'Expected 409 on singular/plural duplicate product variant create');

    let tempProdId = null;
    try {
      const tempCreateRes = await fetch(`${BASE}/admin/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: `Temp Integration Paver ${Date.now()}`,
          brand: 'THULASI Lab',
          category: sampleCatId,
          unit: sample.unit,
          purchasePrice: 50,
          sellingPrice: 65,
          availableQuantity: 10,
          minStockLevel: 2,
        }),
      });
      assert.equal(tempCreateRes.status, 201);
      const tempCreateJson = await tempCreateRes.json();
      tempProdId = tempCreateJson.data?.product?._id;
      assert.ok(tempProdId);

      const collideUpdateRes = await fetch(`${BASE}/admin/products/${tempProdId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: sample.name,
          brand: sample.brand || 'THULASI Standard',
          category: sampleCatId,
          unit: sample.unit,
        }),
      });
      assert.equal(collideUpdateRes.status, 409, 'Expected 409 when updating a product to duplicate an existing SKU/spec');
    } finally {
      if (tempProdId) {
        await fetch(`${BASE}/admin/products/${tempProdId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      }
    }
    console.log('[PASS] Test 9: Duplicate product creation & update prevention verified (HTTP 409)');

    console.log('\nALL PROMPT 8 INTEGRATION, SECURITY, PERFORMANCE & DB AUDIT CHECKS PASSED.');
  } finally {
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
  console.error('\n[PROMPT 8 TEST SUITE FAILED]', err);
  process.exit(1);
});
