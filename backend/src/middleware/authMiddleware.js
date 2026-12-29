import mongoose from 'mongoose';
import User from '../models/User.js';
import { verifyToken } from '../utils/generateToken.js';

/**
 * Ensure request carries a valid Bearer JWT and resolves to an Active user.
 */
export async function protect(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Database connection is unavailable. Please verify MongoDB is running.',
      });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in to continue.',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Session invalid because the user account no longer exists.',
      });
    }

    const effectiveStatus = user.status || (user.isActive === false ? 'Inactive' : 'Active');

    if (effectiveStatus === 'Blocked') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been blocked by the administrator.',
      });
    }

    if (effectiveStatus === 'Inactive' || !user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is currently inactive. Please contact the administrator.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please sign in again.',
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
    });
  }
}

/**
 * Restrict route access to specific user roles.
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    next();
  };
}
