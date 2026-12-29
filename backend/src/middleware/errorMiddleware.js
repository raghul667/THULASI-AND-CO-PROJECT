import { env } from '../config/env.js';
import { applyCorsHeadersForTrustedOrigin } from '../config/corsConfig.js';

/**
 * Handle unmatched API endpoints with a structured 404 payload.
 */
export function notFound(req, res) {
  applyCorsHeadersForTrustedOrigin(req, res, {
    trustedOrigins: env.corsOrigins,
    nodeEnv: env.nodeEnv,
  });
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

/**
 * Centralized Express error handler translating validation and DB errors.
 */
export function errorHandler(err, req, res, _next) {
  applyCorsHeadersForTrustedOrigin(req, res, {
    trustedOrigins: env.corsOrigins,
    nodeEnv: env.nodeEnv,
  });

  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = null;

  if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((item) => item.message);
    message = errors[0] || 'Validation failed';
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || 'record';
    message = `An account with this ${duplicateField} already exists.`;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource identifier format.';
  }

  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
    console.error('[API Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
  });
}
