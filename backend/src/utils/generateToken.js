import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Generate a signed JWT token for an authenticated user.
 */
export function signToken(user, { rememberMe = false } = {}) {
  const expiresIn = rememberMe ? env.jwtRememberExpiresIn : env.jwtExpiresIn;

  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
      accountId: user.role === 'admin' ? user.adminId : user.customerId,
    },
    env.jwtSecret,
    { expiresIn }
  );
}

/**
 * Verify and decode a JWT token.
 */
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}
