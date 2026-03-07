import { Router } from 'express';
import {
  handleAIChat,
  handleAICompare,
  handleAITest,
  handleAIIntent,
} from '../controllers/ai.controller.js';
import { aiLimiter, aiTestLimiter } from '../middleware/rateLimiter.js';

const router: Router = Router();

// POST /api/ai/chat — Destination-specific AI chat
router.post('/chat', aiLimiter, handleAIChat);

// POST /api/ai/compare — Multi-destination compare assistant
router.post('/compare', aiLimiter, handleAICompare);

// POST /api/ai/test — Test API key connectivity
router.post('/test', aiTestLimiter, handleAITest);

// POST /api/ai/intent — Extract intent with user's API key
router.post('/intent', aiLimiter, handleAIIntent);

export default router;
