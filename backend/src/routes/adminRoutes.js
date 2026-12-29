import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { createImageUploader } from '../middleware/uploadMiddleware.js';

import { getDashboardAnalytics } from '../controllers/adminDashboardController.js';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/adminCategoryController.js';
import {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/adminProductController.js';
import {
  listPricing,
  updateProductPrice,
  removeExpiredOffers,
  getPriceHistory,
} from '../controllers/adminPriceController.js';
import {
  listStock,
  adjustStock,
  getStockHistory,
} from '../controllers/adminStockController.js';
import {
  listSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  associateSupplierProducts,
  deleteSupplier,
} from '../controllers/adminSupplierController.js';
import {
  listOrders,
  getOrderById,
  createOrder,
  updateOrderStatus,
  updateOrderDelivery,
  reviewOrderCancellation,
  getAdminOrderInvoice,
  addOrderNote,
} from '../controllers/adminOrderController.js';
import {
  listPayments,
  updatePaymentStatus,
  processPaymentRefund,
} from '../controllers/adminPaymentController.js';
import {
  listEnquiries,
  respondToEnquiry,
  updateEnquiryStatus,
} from '../controllers/adminEnquiryController.js';
import {
  listQuotations,
  createQuotation,
  updateQuotation,
  sendQuotation,
} from '../controllers/adminQuotationController.js';
import {
  listConsultancies,
  updateConsultancyBooking,
} from '../controllers/adminConsultancyController.js';
import { generateAdminReport } from '../controllers/adminReportController.js';
import {
  listFaqs,
  createFaq,
  updateFaq,
  deleteFaq,
  getChatbotOverview,
  resolveChatbotConversation,
  getAiSettings,
  updateAiSettings,
} from '../controllers/adminChatbotController.js';
import {
  getAdminSettings,
  updateAdminProfile,
  changeAdminPassword,
  updateCompanySettings,
} from '../controllers/adminSettingsController.js';
import {
  listAdminBoqs,
  getAdminBoqById,
  updateAdminBoqStatus,
  convertBoqToQuotation,
} from '../controllers/boqController.js';

const router = Router();

const uploadCategoryImage = createImageUploader('categories').single('image');
const uploadProductImage = createImageUploader('products').single('image');
const uploadCompanyLogo = createImageUploader('branding').single('logo');

// Strictly enforce valid JWT + admin role across all admin management APIs
router.use(protect, authorize('admin'));

// Module 2: Dashboard Analytics
router.get('/dashboard/analytics', getDashboardAnalytics);

// Module 3: Product Management
router.get('/products', listProducts);
router.get('/products/:id', getProductById);
router.post('/products', uploadProductImage, createProduct);
router.put('/products/:id', uploadProductImage, updateProduct);
router.delete('/products/:id', deleteProduct);

// Module 4: Category Management
router.get('/categories', listCategories);
router.post('/categories', uploadCategoryImage, createCategory);
router.put('/categories/:id', uploadCategoryImage, updateCategory);
router.delete('/categories/:id', deleteCategory);

// Module 5: Price Management
router.get('/pricing', listPricing);
router.get('/pricing/history', getPriceHistory);
router.post('/pricing/remove-expired', removeExpiredOffers);
router.put('/pricing/:id', updateProductPrice);

// Module 6: Stock Management
router.get('/stock', listStock);
router.get('/stock/history', getStockHistory);
router.post('/stock/:id/adjust', adjustStock);

// Module 7: Supplier Management
router.get('/suppliers', listSuppliers);
router.get('/suppliers/:id', getSupplierById);
router.post('/suppliers', createSupplier);
router.put('/suppliers/:id', updateSupplier);
router.put('/suppliers/:id/products', associateSupplierProducts);
router.delete('/suppliers/:id', deleteSupplier);

// Module 8: Order, Delivery, Cancellation & Invoice Management
router.get('/orders', listOrders);
router.get('/orders/:id', getOrderById);
router.post('/orders', createOrder);
router.patch('/orders/:id/status', updateOrderStatus);
router.patch('/orders/:id/delivery', updateOrderDelivery);
router.patch('/orders/:id/cancellation', reviewOrderCancellation);
router.get('/orders/:id/invoice', getAdminOrderInvoice);
router.post('/orders/:id/notes', addOrderNote);

// Module 9: Payment & Refund Management
router.get('/payments', listPayments);
router.patch('/payments/:id/status', updatePaymentStatus);
router.post('/payments/:id/refund', processPaymentRefund);

// Module 10: Enquiry Management
router.get('/enquiries', listEnquiries);
router.post('/enquiries/:id/respond', respondToEnquiry);
router.patch('/enquiries/:id/status', updateEnquiryStatus);

// Module 11: Quotation Management
router.get('/quotations', listQuotations);
router.post('/quotations', createQuotation);
router.put('/quotations/:id', updateQuotation);
router.post('/quotations/:id/send', sendQuotation);

// BOQ Management
router.get('/boqs', listAdminBoqs);
router.get('/boqs/:id', getAdminBoqById);
router.patch('/boqs/:id/status', updateAdminBoqStatus);
router.post('/boqs/:id/convert-quotation', convertBoqToQuotation);

// Module 12: Consultancy Management
router.get('/consultancy', listConsultancies);
router.patch('/consultancy/:id', updateConsultancyBooking);

// Module 13: Reports
router.get('/reports', generateAdminReport);

// Module 14: Chatbot & AI Assistant Management
router.get('/chatbot/faqs', listFaqs);
router.post('/chatbot/faqs', createFaq);
router.put('/chatbot/faqs/:id', updateFaq);
router.delete('/chatbot/faqs/:id', deleteFaq);
router.get('/chatbot/overview', getChatbotOverview);
router.patch('/chatbot/conversations/:id/resolve', resolveChatbotConversation);
router.get('/chatbot/ai-settings', getAiSettings);
router.put('/chatbot/ai-settings', updateAiSettings);

// Module 15: Settings
router.get('/settings', getAdminSettings);
router.put('/settings/profile', updateAdminProfile);
router.put('/settings/password', changeAdminPassword);
router.put('/settings/company', uploadCompanyLogo, updateCompanySettings);

export default router;
