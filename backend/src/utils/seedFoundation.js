import mongoose from 'mongoose';
import { pathToFileURL } from 'url';
import { connectDatabase } from '../config/db.js';
import PlatformMeta from '../models/PlatformMeta.js';
import User from '../models/User.js';
import { syncCustomerCounter } from './customerIdGenerator.js';
import { seedAdminWorkspace } from './seedAdminWorkspace.js';

/**
 * Idempotently ensure platform metadata, starter accounts, and new auth fields exist
 * without overwriting passwords on pre-existing user records.
 */
export async function ensureFoundationSeed() {
  if (mongoose.connection.readyState !== 1) {
    return;
  }

  await PlatformMeta.findOneAndUpdate(
    { key: 'platform_foundation' },
    {
      $setOnInsert: {
        key: 'platform_foundation',
        companyName: "Srii Thulasi Trader's",
        subtitle: 'Construction Materials Management Platform',
        foundationVersion: '2.0.0-auth',
      },
      $set: {
        lastVerifiedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  // 1. Ensure primary seeded Admin account exists and has adminId + status persisted in DB
  const existingAdmin = await User.findOne({ email: 'admin@thulasyandco.com' }).lean();
  if (!existingAdmin) {
    await User.create({
      name: 'Thulasy Operations Admin',
      adminId: 'THC-ADM-0001',
      email: 'admin@thulasyandco.com',
      password: 'Admin@1234',
      role: 'admin',
      status: 'Active',
      isActive: true,
      companyName: "Srii Thulasi Trader's",
      phone: '9965239595',
    });
    console.log('[Seed] Created primary Admin account (THC-ADM-0001).');
  } else {
    const adminPatch = {};
    if (!existingAdmin.adminId) adminPatch.adminId = 'THC-ADM-0001';
    if (!existingAdmin.status) {
      adminPatch.status = existingAdmin.isActive === false ? 'Inactive' : 'Active';
    }
    if (Object.keys(adminPatch).length > 0) {
      await User.updateOne({ _id: existingAdmin._id }, { $set: adminPatch });
      console.log('[Seed] Upgraded existing Admin account with Admin ID & status.');
    }
  }

  // 2. Ensure starter Customer account exists and has customerId + address fields persisted in DB
  const existingCustomer = await User.findOne({ email: 'customer@thulasyandco.com' }).lean();
  if (!existingCustomer) {
    await User.create({
      name: 'Arjun Builders & Contractors',
      customerId: 'THC-CUS-0001',
      email: 'customer@thulasyandco.com',
      password: 'Customer@1234',
      role: 'customer',
      status: 'Active',
      isActive: true,
      companyName: 'Arjun Civil Infrastructure Pvt Ltd',
      phone: '9840020002',
      address: '18 Anna Salai, Guindy Industrial Estate',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pincode: '600032',
    });
    console.log('[Seed] Created starter Customer account (THC-CUS-0001).');
  } else {
    const customerPatch = {};
    if (!existingCustomer.customerId) customerPatch.customerId = 'THC-CUS-0001';
    if (!existingCustomer.status) {
      customerPatch.status = existingCustomer.isActive === false ? 'Inactive' : 'Active';
    }
    if (!existingCustomer.address) customerPatch.address = '18 Anna Salai, Guindy Industrial Estate';
    if (!existingCustomer.city) customerPatch.city = 'Chennai';
    if (!existingCustomer.state) customerPatch.state = 'Tamil Nadu';
    if (!existingCustomer.pincode) customerPatch.pincode = '600032';
    if (Object.keys(customerPatch).length > 0) {
      await User.updateOne({ _id: existingCustomer._id }, { $set: customerPatch });
      console.log('[Seed] Upgraded existing Customer account with Customer ID & profile fields.');
    }
  }

  // 3. Backfill status on any legacy user documents lacking persisted status field
  await User.updateMany(
    { status: { $exists: false }, isActive: false },
    { $set: { status: 'Inactive' } }
  );
  await User.updateMany(
    { status: { $exists: false } },
    { $set: { status: 'Active', isActive: true } }
  );

  // 3. Backfill any other customer documents created earlier without customerId/status
  const legacyCustomers = await User.find({
    role: 'customer',
    $or: [{ customerId: { $exists: false } }, { customerId: null }, { customerId: '' }],
  }).sort({ createdAt: 1 });

  await syncCustomerCounter();

  if (legacyCustomers.length > 0) {
    const { generateNextCustomerId } = await import('./customerIdGenerator.js');
    for (const cust of legacyCustomers) {
      const nextId = await generateNextCustomerId();
      await User.updateOne(
        { _id: cust._id },
        {
          $set: {
            customerId: nextId,
            status: cust.status || (cust.isActive === false ? 'Inactive' : 'Active'),
          },
        }
      );
    }
  }

  await syncCustomerCounter();
  await seedAdminWorkspace();
}

// Allow running directly via `npm run seed`
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  (async () => {
    try {
      const result = await connectDatabase();
      if (!result.connected) {
        console.error('[Seed] Could not connect to MongoDB:', result.error);
        process.exit(1);
      }

      await ensureFoundationSeed();
      console.log('[Seed] Foundation seed and ID migration completed successfully.');
      await mongoose.disconnect();
      process.exit(0);
    } catch (error) {
      console.error('[Seed] Failed:', error);
      process.exit(1);
    }
  })();
}
