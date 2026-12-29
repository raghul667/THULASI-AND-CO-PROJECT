import { Router } from 'express';
import {
  listCustomers,
  getCustomerById,
  updateCustomerInfo,
  updateCustomerStatus,
  deleteCustomer,
} from '../controllers/adminCustomerController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/', listCustomers);
router.get('/:id', getCustomerById);
router.put('/:id', updateCustomerInfo);
router.patch('/:id/status', updateCustomerStatus);
router.delete('/:id', deleteCustomer);

export default router;
