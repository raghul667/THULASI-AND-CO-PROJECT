import os from 'os';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const DEV_PORTS = [5173, 5174, 5175, 5176, 5177, 5178, 4173, 4174, 4175, 3000];

/**
 * Canonicalize an origin URL string (`scheme://host[:port]`) and reject unsafe values.
 */
export function normalizeOrigin(rawValue = '') {
  const cleaned = String(rawValue || '').trim().replace(/\/+$/, '');
  if (!cleaned || cleaned === '*' || cleaned.toLowerCase() === 'null') {
    return '';
  }

  try {
    const parsed = new URL(cleaned);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return '';
    }
    return parsed.origin.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Parse a comma-separated list of environment origins into canonical origins.
 */
export function parseOriginList(rawEnvValue = '') {
  return String(rawEnvValue || '')
    .split(',')
    .map((entry) => normalizeOrigin(entry))
    .filter(Boolean);
}

function addLoopbackVariants(originSet, canonicalOrigin) {
  try {
    const parsed = new URL(canonicalOrigin);
    if (LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) {
      const portSegment = parsed.port ? `:${parsed.port}` : '';
      originSet.add(`${parsed.protocol}//localhost${portSegment}`);
      originSet.add(`${parsed.protocol}//127.0.0.1${portSegment}`);
      originSet.add(`${parsed.protocol}//[::1]${portSegment}`);
    }
  } catch {
    // Ignore malformed entries already filtered by normalizeOrigin
  }
}

/**
 * Build the deduplicated trusted CORS allowlist from environment config and dev interfaces.
 */
export function buildTrustedCorsOrigins(nodeEnv = process.env.NODE_ENV || 'development') {
  const configured = [
    ...parseOriginList(process.env.CLIENT_URL),
    ...parseOriginList(process.env.FRONTEND_URL),
    ...parseOriginList(process.env.CORS_ORIGIN),
    ...parseOriginList(process.env.CORS_ORIGINS),
  ];

  const originSet = new Set(configured);

  if (originSet.size === 0 || nodeEnv !== 'production') {
    originSet.add('http://localhost:5173');
    originSet.add('http://127.0.0.1:5173');
  }

  if (nodeEnv !== 'production') {
    for (const existing of [...originSet]) {
      addLoopbackVariants(originSet, existing);
    }

    const hostName = String(os.hostname() || '').trim().toLowerCase();
    for (const port of DEV_PORTS) {
      originSet.add(`http://localhost:${port}`);
      originSet.add(`http://127.0.0.1:${port}`);
      originSet.add(`http://[::1]:${port}`);
      if (hostName) {
        originSet.add(`http://${hostName}:${port}`);
      }
    }

    // Include active non-internal IPv4 network interfaces bound when Vite runs with `host: true`
    const interfaces = os.networkInterfaces();
    for (const group of Object.values(interfaces)) {
      if (!Array.isArray(group)) continue;
      for (const net of group) {
        if (net && net.family === 'IPv4' && !net.internal && net.address) {
          for (const port of DEV_PORTS) {
            originSet.add(`http://${net.address}:${port}`);
          }
        }
      }
    }
  }

  return Array.from(originSet);
}

/**
 * Determine whether an incoming Origin header is permitted by centralized CORS policy.
 */
export function isOriginTrusted(origin, { trustedOrigins, nodeEnv = process.env.NODE_ENV || 'development' } = {}) {
  // Non-browser calls (curl, server health checks, automated CLI runners) omit Origin
  if (!origin) {
    return { allowed: true, normalizedOrigin: '' };
  }

  const normalizedOrigin = normalizeOrigin(origin);
  if (!normalizedOrigin) {
    return { allowed: false, normalizedOrigin: '' };
  }

  const allowSet =
    trustedOrigins instanceof Set
      ? trustedOrigins
      : new Set(trustedOrigins || buildTrustedCorsOrigins(nodeEnv));

  if (allowSet.has(normalizedOrigin)) {
    return { allowed: true, normalizedOrigin };
  }

  // In non-production dev/test mode, also permit local loopback Vite/dev fallback ports
  if (nodeEnv !== 'production') {
    try {
      const parsed = new URL(normalizedOrigin);
      if (ALLOWED_PROTOCOLS.has(parsed.protocol) && LOOPBACK_HOSTS.has(parsed.hostname)) {
        return { allowed: true, normalizedOrigin };
      }
    } catch {
      return { allowed: false, normalizedOrigin: '' };
    }
  }

  return { allowed: false, normalizedOrigin };
}

/**
 * Guarantee error responses sent back to trusted browser origins carry valid CORS headers.
 */
export function applyCorsHeadersForTrustedOrigin(req, res, config = {}) {
  const originHeader = req?.headers?.origin;
  if (!originHeader) return;

  const { allowed, normalizedOrigin } = isOriginTrusted(originHeader, config);
  if (!allowed || !normalizedOrigin) return;

  res.setHeader('Access-Control-Allow-Origin', normalizedOrigin);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, Accept'
  );
  res.vary('Origin');
}

/**
 * Shared Express `cors` options used by global middleware and preflight OPTIONS handling.
 */
export function createCorsOptions({ trustedOrigins, nodeEnv = process.env.NODE_ENV || 'development' } = {}) {
  const allowSet =
    trustedOrigins instanceof Set
      ? trustedOrigins
      : new Set(trustedOrigins || buildTrustedCorsOrigins(nodeEnv));

  return {
    origin: (origin, callback) => {
      const { allowed } = isOriginTrusted(origin, { trustedOrigins: allowSet, nodeEnv });
      if (allowed) {
        return callback(null, true);
      }
      const err = new Error('Origin not permitted by CORS policy.');
      err.statusCode = 403;
      return callback(err);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    credentials: true,
    optionsSuccessStatus: 204,
  };
}
