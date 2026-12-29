import Counter from '../models/Counter.js';
import User from '../models/User.js';

const CUSTOMER_PREFIX = 'THC-CUS-';

/**
 * Extract numeric sequence from a customer ID like THC-CUS-0001.
 */
function parseCustomerSeq(customerId) {
  if (!customerId || typeof customerId !== 'string') return 0;
  const match = /^THC-CUS-(\d+)$/i.exec(customerId.trim());
  return match ? Number.parseInt(match[1], 10) : 0;
}

/**
 * Synchronize the customerId counter to at least the highest existing THC-CUS-xxxx sequence.
 */
export async function syncCustomerCounter() {
  const existingCustomers = await User.find(
    { customerId: { $regex: /^THC-CUS-\d+$/i } },
    { customerId: 1 }
  ).lean();

  let maxSeq = 0;
  for (const doc of existingCustomers) {
    const num = parseCustomerSeq(doc.customerId);
    if (num > maxSeq) maxSeq = num;
  }

  const counterDoc = await Counter.findById('customerId');
  if (!counterDoc) {
    await Counter.create({ _id: 'customerId', seq: maxSeq });
    return maxSeq;
  }

  if (counterDoc.seq < maxSeq) {
    counterDoc.seq = maxSeq;
    await counterDoc.save();
  }

  return counterDoc.seq;
}

/**
 * Atomically generate a unique Customer ID in format THC-CUS-0001.
 */
export async function generateNextCustomerId() {
  await syncCustomerCounter();

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const updated = await Counter.findOneAndUpdate(
      { _id: 'customerId' },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );

    const candidate = `${CUSTOMER_PREFIX}${String(updated.seq).padStart(4, '0')}`;
    const alreadyExists = await User.exists({ customerId: candidate });
    if (!alreadyExists) {
      return candidate;
    }
  }

  throw new Error('Unable to allocate a unique Customer ID.');
}
