import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { connectDatabase } from '../config/db.js';
import CompanySetting from '../models/CompanySetting.js';
import PlatformMeta from '../models/PlatformMeta.js';
import FAQ from '../models/FAQ.js';
import Enquiry from '../models/Enquiry.js';
import User from '../models/User.js';

export const SRII_THULASI_COMPANY_DETAILS = {
  companyName: "Srii Thulasi Trader's",
  ownerName: 'V. K. Karthik',
  subtitle: 'Construction Materials Management Platform',
  gstNumber: '33ASJPK7378N1ZO',
  address: '27, Kodumudi Road',
  city: 'Arachalur',
  state: 'Tamil Nadu',
  pincode: '',
  contactEmail: 'midhunkarthi82@gmail.com',
  supportEmail: 'midhunkarthi82@gmail.com',
  contactPhone: '9965239595',
  alternatePhone: '',
};

function replaceLegacyBrand(str = '') {
  return String(str)
    .replace(/THULASY AND CO/gi, "Srii Thulasi Trader's")
    .replace(/THULASI AND CO/gi, "Srii Thulasi Trader's");
}

export async function runCompanyDetailsUpdate() {
  const dbResult = await connectDatabase();
  if (!dbResult.connected) {
    throw new Error(`MongoDB connection failed: ${dbResult.error || 'unknown'}`);
  }

  let setting = await CompanySetting.findOne({ key: 'thulasy_settings' });
  if (!setting) {
    setting = new CompanySetting({ key: 'thulasy_settings' });
  }

  Object.assign(setting, SRII_THULASI_COMPANY_DETAILS);
  if (setting.aiAssistantConfig) {
    setting.aiAssistantConfig.welcomeMessage =
      "Welcome to Srii Thulasi Trader's AI Construction Assistant! Ask about cement, steel, bricks, sand, live catalog prices, stock availability, BOQ estimates, orders, or project planning.";
    setting.aiAssistantConfig.disclaimer =
      "AI Construction Assistant provides informational guidance and live Srii Thulasi Trader's catalog data. Material recommendations and budgets are NOT engineering-certified structural advice.";
  }
  await setting.save();

  await PlatformMeta.findOneAndUpdate(
    { key: 'platform_foundation' },
    {
      $set: {
        companyName: SRII_THULASI_COMPANY_DETAILS.companyName,
        subtitle: SRII_THULASI_COMPANY_DETAILS.subtitle,
        lastVerifiedAt: new Date(),
      },
    },
    { upsert: true }
  );

  await User.updateMany(
    { role: 'admin' },
    {
      $set: {
        companyName: SRII_THULASI_COMPANY_DETAILS.companyName,
        phone: SRII_THULASI_COMPANY_DETAILS.contactPhone,
      },
    }
  );

  const faqs = await FAQ.find({
    $or: [{ question: /THULAS/i }, { answer: /THULAS/i }],
  });
  for (const faq of faqs) {
    faq.question = replaceLegacyBrand(faq.question);
    faq.answer = replaceLegacyBrand(faq.answer);
    await faq.save();
  }

  const enquiries = await Enquiry.find({ responderName: /THULAS/i });
  for (const enq of enquiries) {
    enq.responderName = "Srii Thulasi Trader's Support";
    await enq.save();
  }

  const summary = {
    updatedAt: new Date().toISOString(),
    companyName: setting.companyName,
    ownerName: setting.ownerName,
    gstNumber: setting.gstNumber,
    address: setting.address,
    city: setting.city,
    state: setting.state,
    pincode: setting.pincode,
    contactEmail: setting.contactEmail,
    supportEmail: setting.supportEmail,
    contactPhone: setting.contactPhone,
    faqsUpdated: faqs.length,
    enquiriesUpdated: enquiries.length,
  };

  await mongoose.disconnect();
  return summary;
}

const isCli =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;

if (isCli) {
  runCompanyDetailsUpdate()
    .then((summary) => {
      console.log('[Company Update] COMPLETED:', JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Company Update] FAILED:', err);
      process.exit(1);
    });
}
