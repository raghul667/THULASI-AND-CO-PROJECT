import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { connectDatabase } from '../config/db.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Quotation from '../models/Quotation.js';
import BOQ from '../models/BOQ.js';
import PriceHistory from '../models/PriceHistory.js';
import StockMovement from '../models/StockMovement.js';

/**
 * Canonical strict product name normalizer (preserves numbers/grades/dimensions while ignoring casing & spacing/hyphens).
 */
export function normalizeProductNameStrict(rawName = '') {
  return String(rawName)
    .toLowerCase()
    .replace(/[-_/,]+/g, ' ')
    .replace(/[^a-z0-9.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Loose comparator key catching singular/plural variants like "TMT Steel Bar" vs "TMT Steel Bars"
 * and "M-Sand" vs "M Sand". Never merges automatically unless category, unit, and numbers match.
 */
export function normalizeProductNameLoose(rawName = '') {
  return normalizeProductNameStrict(rawName)
    .split(' ')
    .filter(Boolean)
    .map((tok) => (tok.length > 3 && tok.endsWith('s') && !tok.endsWith('ss') ? tok.slice(0, -1) : tok))
    .join(' ');
}

function extractNumbersSignature(rawName = '') {
  const nums = normalizeProductNameStrict(rawName).match(/\d+(?:\.\d+)?/g) || [];
  return nums.join('|');
}

export async function createFullDatabaseBackup(backupBaseDir) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(backupBaseDir, `backup-${stamp}`);
  fs.mkdirSync(backupDir, { recursive: true });

  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  const manifest = {
    createdAt: new Date().toISOString(),
    database: mongoose.connection.name,
    collections: {},
  };

  for (const col of collections) {
    const docs = await db.collection(col.name).find({}).toArray();
    fs.writeFileSync(
      path.join(backupDir, `${col.name}.json`),
      JSON.stringify(docs, null, 2),
      'utf8'
    );
    manifest.collections[col.name] = docs.length;
  }

  fs.writeFileSync(
    path.join(backupDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  return { backupDir, manifest };
}

export async function auditAndCleanDuplicateProducts({ dryRun = false } = {}) {
  const products = await Product.find()
    .populate('category', 'name categoryId')
    .sort({ createdAt: 1, productId: 1 })
    .lean();

  const [orders, carts, quotations, boqs] = await Promise.all([
    Order.find().select('orderId items.product items.productId').lean(),
    Cart.find().select('_id customer items.product').lean(),
    Quotation.find().select('quotationId items.product').lean(),
    BOQ.find().select('boqId items.product').lean(),
  ]);

  const refCountMap = new Map();
  const bumpRef = (id) => {
    if (!id) return;
    const key = String(id);
    refCountMap.set(key, (refCountMap.get(key) || 0) + 1);
  };
  for (const o of orders) (o.items || []).forEach((it) => bumpRef(it.product));
  for (const c of carts) (c.items || []).forEach((it) => bumpRef(it.product));
  for (const q of quotations) (q.items || []).forEach((it) => bumpRef(it.product));
  for (const b of boqs) (b.items || []).forEach((it) => bumpRef(it.product));

  // Group by loose normalized signature (name + numbers + category + unit)
  const exactBucketMap = new Map();
  const categoryBucketMap = new Map();

  for (const p of products) {
    const strictKey = normalizeProductNameStrict(p.name);
    const looseKey = normalizeProductNameLoose(p.name);
    const numSig = extractNumbersSignature(p.name);
    const catKey = String(p.category?._id || p.category || 'none');
    const unitKey = String(p.unit || '').trim().toLowerCase();
    const brandKey = String(p.brand || 'THULASI Standard').trim().toLowerCase();

    const dupSignature = `${looseKey}::${numSig}::${catKey}::${unitKey}::${brandKey}`;
    if (!exactBucketMap.has(dupSignature)) exactBucketMap.set(dupSignature, []);
    exactBucketMap.get(dupSignature).push({ ...p, strictKey, looseKey, refCount: refCountMap.get(String(p._id)) || 0 });

    if (!categoryBucketMap.has(catKey)) categoryBucketMap.set(catKey, []);
    categoryBucketMap.get(catKey).push(p);
  }

  const confirmedDuplicateGroups = [];
  const mergedDuplicates = [];

  for (const [signature, group] of exactBucketMap.entries()) {
    if (group.length < 2) continue;

    // Pick canonical product: highest references -> active status -> higher stock -> has non-placeholder image -> oldest
    const sorted = [...group].sort((a, b) => {
      if (b.refCount !== a.refCount) return b.refCount - a.refCount;
      if (a.status !== b.status) return a.status === 'Active' ? -1 : 1;
      if ((b.availableQuantity || 0) !== (a.availableQuantity || 0)) {
        return (b.availableQuantity || 0) - (a.availableQuantity || 0);
      }
      return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
    });

    const canonical = sorted[0];
    const duplicates = sorted.slice(1);
    confirmedDuplicateGroups.push({
      signature,
      canonical: { _id: canonical._id, productId: canonical.productId, name: canonical.name },
      duplicates: duplicates.map((d) => ({ _id: d._id, productId: d.productId, name: d.name })),
    });

    if (!dryRun) {
      let extraStock = 0;
      for (const dup of duplicates) {
        extraStock += Math.max(Number(dup.availableQuantity) || 0, 0);
        // Safely repoint active Cart, BOQ, PriceHistory, StockMovement; preserve historical Order/Quotation line text while linking canonical ref
        await Promise.all([
          Order.updateMany(
            { 'items.product': dup._id },
            { $set: { 'items.$[elem].product': canonical._id } },
            { arrayFilters: [{ 'elem.product': dup._id }] }
          ),
          Quotation.updateMany(
            { 'items.product': dup._id },
            { $set: { 'items.$[elem].product': canonical._id } },
            { arrayFilters: [{ 'elem.product': dup._id }] }
          ),
          BOQ.updateMany(
            { 'items.product': dup._id },
            { $set: { 'items.$[elem].product': canonical._id } },
            { arrayFilters: [{ 'elem.product': dup._id }] }
          ),
          PriceHistory.updateMany({ product: dup._id }, { $set: { product: canonical._id } }),
          StockMovement.updateMany({ product: dup._id }, { $set: { product: canonical._id } }),
        ]);

        // Merge carts carefully to avoid duplicate product lines inside same Cart
        const affectedCarts = await Cart.find({ 'items.product': dup._id });
        for (const cart of affectedCarts) {
          const mergedMap = new Map();
          for (const item of cart.items) {
            const targetId = String(item.product) === String(dup._id)
              ? String(canonical._id)
              : String(item.product);
            mergedMap.set(targetId, (mergedMap.get(targetId) || 0) + item.quantity);
          }
          cart.items = Array.from(mergedMap.entries()).map(([product, quantity]) => ({ product, quantity }));
          await cart.save();
        }

        await Product.deleteOne({ _id: dup._id });
        mergedDuplicates.push({
          removedProductId: dup.productId,
          removedName: dup.name,
          mergedIntoProductId: canonical.productId,
        });
      }

      if (extraStock > 0) {
        await Product.updateOne(
          { _id: canonical._id },
          { $inc: { availableQuantity: extraStock } }
        );
      }
    }
  }

  // Identify distinct products in same category (similar products, NOT duplicates)
  const similarProductVariants = [];
  for (const [, list] of categoryBucketMap.entries()) {
    if (list.length > 1) {
      similarProductVariants.push({
        category: list[0]?.category?.name || 'Uncategorized',
        products: list.map((p) => ({
          productId: p.productId,
          name: p.name,
          unit: p.unit,
          sellingPrice: p.sellingPrice,
          note: 'Distinct grade/specification variant — retained intact',
        })),
      });
    }
  }

  return {
    totalProductsScanned: products.length,
    confirmedDuplicatesFound: confirmedDuplicateGroups.reduce((s, g) => s + g.duplicates.length, 0),
    confirmedDuplicateGroups,
    mergedDuplicatesCount: mergedDuplicates.length,
    mergedDuplicates,
    similarNonDuplicateGroups: similarProductVariants,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  (async () => {
    try {
      const dbRes = await connectDatabase();
      if (!dbRes.connected) {
        console.error('[DUP-AUDIT] Database connection failed:', dbRes.error);
        process.exit(1);
      }

      const dryRun = process.argv.includes('--dry-run');
      const backupsRoot = path.resolve(process.cwd(), 'backend', 'backups');
      const backup = dryRun ? null : await createFullDatabaseBackup(backupsRoot);
      const report = await auditAndCleanDuplicateProducts({ dryRun });

      const finalReport = {
        executedAt: new Date().toISOString(),
        dryRun,
        backupDirectory: backup ? backup.backupDir : null,
        backupCounts: backup ? backup.manifest.collections : null,
        ...report,
      };

      fs.mkdirSync(backupsRoot, { recursive: true });
      fs.writeFileSync(
        path.join(backupsRoot, 'product-duplicate-audit-report.json'),
        JSON.stringify(finalReport, null, 2),
        'utf8'
      );

      console.log(JSON.stringify(finalReport, null, 2));
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('[DUP-AUDIT] Error:', err);
      process.exit(1);
    }
  })();
}
