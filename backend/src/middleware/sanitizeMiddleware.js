/**
 * Recursively sanitize incoming request data to prevent MongoDB operator injection
 * (keys starting with '$' or containing '.') and prototype pollution keys.
 */
const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeValue(value, depth = 0) {
  if (depth > 12 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value === 'object' && value.constructor === Object) {
    const cleaned = {};
    for (const [rawKey, val] of Object.entries(value)) {
      if (
        BLOCKED_KEYS.has(rawKey) ||
        rawKey.startsWith('$') ||
        rawKey.includes('.')
      ) {
        continue;
      }
      cleaned[rawKey] = sanitizeValue(val, depth + 1);
    }
    return cleaned;
  }

  return value;
}

function sanitizeTargetInPlace(target) {
  if (!target || typeof target !== 'object') return;
  for (const key of Object.keys(target)) {
    if (BLOCKED_KEYS.has(key) || key.startsWith('$') || key.includes('.')) {
      delete target[key];
    } else {
      target[key] = sanitizeValue(target[key], 1);
    }
  }
}

export function sanitizeMongoInput(req, _res, next) {
  sanitizeTargetInPlace(req.body);
  sanitizeTargetInPlace(req.query);
  sanitizeTargetInPlace(req.params);
  next();
}
