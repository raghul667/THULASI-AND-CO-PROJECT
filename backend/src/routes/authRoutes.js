import { Router } from 'express';
import {
  register,
  login,
  adminLogin,
  customerLogin,
  logout,
  forgotPassword,
  verifyResetToken,
  resetPassword,
  getMe,
  getCustomerOverview,
  getAdminOverview,
} from '../controllers/authController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { loginRateLimiter, recoveryRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Registration (Customer only — public admin registration is disabled)
router.post('/register', register);
router.post('/customer/register', register);

// Separate Admin and Customer Login flows with rate limiting
router.post('/admin/login', loginRateLimiter, adminLogin);
router.post('/customer/login', loginRateLimiter, customerLogin);
router.post('/login', loginRateLimiter, login);

// Logout
router.post('/logout', logout);

// Password Recovery
router.post('/forgot-password', recoveryRateLimiter, forgotPassword);
router.get('/verify-reset-token/:token', verifyResetToken);
router.post('/reset-password', recoveryRateLimiter, resetPassword);

// Authenticated Session & Portal Overviews
router.get('/me', protect, getMe);
router.get('/customer-overview', protect, authorize('customer'), getCustomerOverview);
router.get('/admin-overview', protect, authorize('admin'), getAdminOverview);

export default router;
