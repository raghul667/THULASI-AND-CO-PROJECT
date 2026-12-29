import { Router } from 'express';
import {
  getHealthStatus,
  verifyDatabaseRoundtrip,
} from '../controllers/healthController.js';

const router = Router();

router.get('/', getHealthStatus);
router.post('/verify', verifyDatabaseRoundtrip);

export default router;
