import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { connectDatabase } from '../config/db.js';
import Product, { normalizeProductNameForKey } from '../models/Product.js';
import Category from '../models/Category.js';
import CompanySetting from '../models/CompanySetting.js';
import PlatformMeta from '../models/PlatformMeta.js';
import FAQ from '../models/FAQ.js';
import User from '../models/User.js';
import Enquiry from '../models/Enquiry.js';
import ChatbotConversation from '../models/ChatbotConversation.js';

const PRODUCT_IMAGE_AND_BRAND_MAP = {
  'THC-PRD-0001': { image: '/uploads/products/thc-prd-0001.jpg', brand: 'UltraShield' },
  'THC-PRD-0002': { image: '/uploads/products/thc-prd-0002.jpg', brand: 'WeatherGuard' },
  'THC-PRD-0003': { image: '/uploads/products/thc-prd-0003.jpg', brand: 'THULASI Steel' },
  'THC-PRD-0004': { image: '/uploads/products/thc-prd-0004.jpg', brand: 'Apex TMT' },
  'THC-PRD-0005': { image: '/uploads/products/thc-prd-0005.jpg', brand: 'AeroBlock Pro' },
  'THC-PRD-0006': { image: '/uploads/products/thc-prd-0006.jpg', brand: 'Cauvery Quarries' },
  'THC-PRD-0007': { image: '/uploads/products/thc-prd-0007.jpg', brand: 'Cauvery Quarries' },
  'THC-PRD-0008': { image: '/uploads/products/thc-prd-0008.jpg', brand: 'FlowGuard MEP' },
  'THC-PRD-0009': { image: '/uploads/products/thc-prd-0009.jpg', brand: 'VoltSafe Cables' },
  'THC-PRD-0010': { image: '/uploads/products/thc-prd-0010.jpg', brand: 'WeatherShield Paints' },
  'THC-PRD-0011': { image: '/uploads/products/thc-prd-0011.jpg', brand: 'CrestCeramics' },
  'THC-PRD-0012': { image: '/uploads/products/thc-prd-0012.jpg', brand: 'MetRoof Systems' },
};

const CATEGORY_IMAGE_MAP = {
  'THC-CAT-0001': '/uploads/categories/thc-cat-0001.jpg',
  'THC-CAT-0002': '/uploads/categories/thc-cat-0002.jpg',
  'THC-CAT-0003': '/uploads/categories/thc-cat-0003.jpg',
  'THC-CAT-0004': '/uploads/categories/thc-cat-0004.jpg',
  'THC-CAT-0005': '/uploads/categories/thc-cat-0005.jpg',
  'THC-CAT-0006': '/uploads/categories/thc-cat-0006.jpg',
  'THC-CAT-0007': '/uploads/categories/thc-cat-0007.jpg',
  'THC-CAT-0008': '/uploads/categories/thc-cat-0008.jpg',
  'THC-CAT-0009': '/uploads/categories/thc-cat-0009.jpg',
  'THC-CAT-0010': '/uploads/categories/thc-cat-0010.jpg',
};

function replaceBrandText(val) {
  if (typeof val !== 'string') return val;
  return val
    .replace(/THULASY AND CO/g, 'THULASI AND CO')
    .replace(/Thulasy and Co/g, 'THULASI AND CO')
    .replace(/Thulasy And Co/g, 'THULASI AND CO');
}

export async function runThulasiUpgradeMigration() {
  // 1. Update product images, brand, and normalizedName without modifying prices or stock
  const products = await Product.find();
  let productsUpdated = 0;
  for (const p of products) {
    const mapped = PRODUCT_IMAGE_AND_BRAND_MAP[p.productId];
    let dirty = false;

    const nextNorm = normalizeProductNameForKey(p.name);
    if (p.normalizedName !== nextNorm) {
      p.normalizedName = nextNorm;
      dirty = true;
    }
    if (mapped) {
      if (p.image !== mapped.image) {
        p.image = mapped.image;
        dirty = true;
      }
      if (!p.brand || p.brand === 'THULASI Standard') {
        p.brand = mapped.brand;
        dirty = true;
      }
    }
    if (dirty) {
      await p.save();
      productsUpdated += 1;
    }
  }

  // Sync schema indexes safely after backfilling normalizedName on all documents
  await Product.syncIndexes();

  // 2. Update category images
  const categories = await Category.find();
  let categoriesUpdated = 0;
  for (const c of categories) {
    const nextImg = CATEGORY_IMAGE_MAP[c.categoryId];
    if (nextImg && c.image !== nextImg) {
      c.image = nextImg;
      await c.save();
      categoriesUpdated += 1;
    }
  }

  // 3. Rebrand CompanySetting, PlatformMeta, FAQ, Enquiry, ChatbotConversation, Admin CompanyName
  const setting = await CompanySetting.findOne({ key: 'thulasy_settings' });
  if (setting) {
    setting.companyName = replaceBrandText(setting.companyName || 'THULASI AND CO');
    if (setting.aiAssistantConfig) {
      setting.aiAssistantConfig.welcomeMessage = replaceBrandText(setting.aiAssistantConfig.welcomeMessage);
      setting.aiAssistantConfig.disclaimer = replaceBrandText(setting.aiAssistantConfig.disclaimer);
    }
    await setting.save();
  }

  await PlatformMeta.updateMany(
    { companyName: /THULASY AND CO/i },
    { $set: { companyName: 'THULASI AND CO' } }
  );

  await User.updateMany(
    { role: 'admin', companyName: /THULASY AND CO/i },
    { $set: { companyName: 'THULASI AND CO' } }
  );

  const faqs = await FAQ.find();
  for (const faq of faqs) {
    const qNext = replaceBrandText(faq.question);
    const aNext = replaceBrandText(faq.answer);
    if (qNext !== faq.question || aNext !== faq.answer) {
      faq.question = qNext;
      faq.answer = aNext;
      await faq.save();
    }
  }

  const enquiries = await Enquiry.find({ responderName: /THULASY/i });
  for (const enq of enquiries) {
    enq.responderName = replaceBrandText(enq.responderName).replace(/Thulasy Dispatch Desk/gi, 'THULASI Dispatch Desk');
    await enq.save();
  }

  const conversations = await ChatbotConversation.find();
  for (const conv of conversations) {
    let changed = false;
    for (const msg of conv.messages || []) {
      const nextContent = replaceBrandText(msg.content);
      if (nextContent !== msg.content) {
        msg.content = nextContent;
        changed = true;
      }
    }
    if (changed) await conv.save();
  }

  return {
    totalProducts: products.length,
    productsUpdated,
    categoriesUpdated,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  (async () => {
    try {
      const dbRes = await connectDatabase();
      if (!dbRes.connected) {
        console.error('[MIGRATE] DB connection failed:', dbRes.error);
        process.exit(1);
      }
      const res = await runThulasiUpgradeMigration();
      console.log('[MIGRATE] Completed THULASI AND CO upgrade migration:', JSON.stringify(res, null, 2));
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('[MIGRATE] Error:', err);
      process.exit(1);
    }
  })();
}
