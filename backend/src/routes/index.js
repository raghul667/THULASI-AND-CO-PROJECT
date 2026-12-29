import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import customerRoutes from './customerRoutes.js';
import adminCustomerRoutes from './adminCustomerRoutes.js';
import adminRoutes from './adminRoutes.js';
import aiRoutes from './aiRoutes.js';
import {
  getLiveCatalog,
  getLiveProductDetail,
  getPublicCompanyInfo,
  submitCustomerEnquiry,
} from '../controllers/customerController.js';

const router = Router();

router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Srii Thulasi Trader's – Construction Materials Management Platform API",
    version: '4.0.0-customer',
    endpoints: {
      health: '/api/health',
      verifyDb: '/api/health/verify',
      auth: '/api/auth',
      catalog: '/api/catalog/products',
      company: '/api/catalog/company',
      customerPortal: '/api/customer',
      adminCustomers: '/api/admin/customers',
      adminConsole: '/api/admin',
    },
  });
});

// Live Catalog & Public Company Settings
router.get('/catalog/products', getLiveCatalog);
router.get('/catalog/products/:id', getLiveProductDetail);
router.get('/catalog/company', getPublicCompanyInfo);
router.post('/catalog/contact', submitCustomerEnquiry);

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/customer', customerRoutes);
router.use('/ai', aiRoutes);
router.use('/admin/customers', adminCustomerRoutes);
router.use('/admin', adminRoutes);

export default router;
