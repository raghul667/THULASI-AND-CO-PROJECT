import Counter from '../models/Counter.js';

/**
 * Atomically generate a sequential human-readable ID (e.g. THC-PRD-0001).
 */
export async function generateSequenceId({
  counterKey,
  prefix,
  model,
  field,
  padLength = 4,
}) {
  const regex = new RegExp(`^${prefix}(\\d+)$`, 'i');
  const existingDocs = await model.find({ [field]: regex }, { [field]: 1 }).lean();

  let maxSeq = 0;
  for (const doc of existingDocs) {
    const match = regex.exec(String(doc[field] || ''));
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxSeq) maxSeq = parsed;
    }
  }

  await Counter.updateOne(
    { _id: counterKey },
    { $max: { seq: maxSeq } },
    { upsert: true }
  );

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const updated = await Counter.findOneAndUpdate(
      { _id: counterKey },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );
    const candidate = `${prefix}${String(updated.seq).padStart(padLength, '0')}`;
    const exists = await model.exists({ [field]: candidate });
    if (!exists) {
      return candidate;
    }
  }

  throw new Error(`Unable to allocate unique sequence ID for ${counterKey}`);
}
