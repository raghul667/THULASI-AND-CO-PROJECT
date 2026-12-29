import { Router } from 'express';
import {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  getMyCart,
  addToCart,
  updateCartItemQuantity,
  removeCartItem,
  checkoutCart,
  getMyOrders,
  getMyOrderById,
  cancelMyOrder,
  requestOrderCancellation,
  getMyOrderInvoice,
  getMyQuotations,
  requestQuotation,
  respondToQuotation,
  getMyConsultancies,
  createConsultancyBooking,
  submitCustomerEnquiry,
  getMyEnquiries,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../controllers/customerController.js';
import {
  getEstimationMeta,
  calculateCustomerBoq,
  getMyBoqs,
  getMyBoqById,
  saveCustomerBoq,
  updateCustomerBoq,
  submitBoqForQuotation,
} from '../controllers/boqController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, authorize('customer'));

// Profile & Security
router.get('/profile', getMyProfile);
router.put('/profile', updateMyProfile);
router.put('/change-password', changeMyPassword);

// Shopping Cart & Checkout
router.get('/cart', getMyCart);
router.post('/cart/items', addToCart);
router.put('/cart/items/:productId', updateCartItemQuantity);
router.delete('/cart/items/:productId', removeCartItem);
router.post('/cart/checkout', checkoutCart);

// Customer Orders, Cancellation Requests & Invoices
router.get('/orders', getMyOrders);
router.get('/orders/:id', getMyOrderById);
router.patch('/orders/:id/cancel', cancelMyOrder);
router.post('/orders/:id/cancel-request', requestOrderCancellation);
router.get('/orders/:id/invoice', getMyOrderInvoice);

// Quotations
router.get('/quotations', getMyQuotations);
router.post('/quotations', requestQuotation);
router.patch('/quotations/:id/respond', respondToQuotation);

// Cost Estimation & BOQ
router.get('/boq/config', getEstimationMeta);
router.post('/boq/calculate', calculateCustomerBoq);
router.get('/boqs', getMyBoqs);
router.get('/boqs/:id', getMyBoqById);
router.post('/boqs', saveCustomerBoq);
router.put('/boqs/:id', updateCustomerBoq);
router.post('/boqs/:id/request-quotation', submitBoqForQuotation);

// Consultancy
router.get('/consultancy', getMyConsultancies);
router.post('/consultancy', createConsultancyBooking);

// Enquiries / Contact Us
router.get('/enquiries', getMyEnquiries);
router.post('/enquiries', submitCustomerEnquiry);

// Notifications
router.get('/notifications', getMyNotifications);
router.patch('/notifications/read-all', markAllNotificationsRead);
router.patch('/notifications/:id/read', markNotificationRead);

export default router;
