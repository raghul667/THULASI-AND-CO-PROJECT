import { Router } from 'express';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';
import {
  getAiConfig,
  listMyConversations,
  createConversation,
  getConversationById,
  sendAiChatMessage,
  recommendMaterialsEndpoint,
  estimateConstructionBudgetEndpoint,
  submitAiFeedback,
} from '../controllers/aiAssistantController.js';

const router = Router();

router.use(protect, authorize('customer'));

router.get('/config', getAiConfig);
router.get('/conversations', listMyConversations);
router.post('/conversations', createConversation);
router.get('/conversations/:id', getConversationById);

router.post('/chat', aiRateLimiter, sendAiChatMessage);
router.post('/recommend', aiRateLimiter, recommendMaterialsEndpoint);
router.post('/budget-estimate', aiRateLimiter, estimateConstructionBudgetEndpoint);
router.post('/feedback', submitAiFeedback);

export default router;
