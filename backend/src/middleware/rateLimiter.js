import { rateLimit } from 'express-rate-limit';

/**
 * Rate limiter protecting authentication endpoints against brute-force login attempts.
 * Successful logins do not consume failed-attempt quota.
 */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message:
      'Too many failed login attempts from this IP. Please try again after 15 minutes.',
  },
});

/**
 * Rate limiter protecting password recovery and reset endpoints.
 */
export const recoveryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message:
      'Too many password reset requests. Please wait before requesting another link.',
  },
});

/**
 * Rate limiter protecting AI Assistant inference & recommendation endpoints.
 */
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 35,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'AI assistant request limit reached. Please wait a minute before sending more queries.',
  },
});
