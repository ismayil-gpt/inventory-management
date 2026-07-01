import { Router } from 'express';
import {
  getForecast,
  getReorderSuggestions,
  getAnomalies,
  assistantQuery,
} from '../controllers/aiController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/forecast/:productId', getForecast);
router.get('/reorder-suggestions', getReorderSuggestions);
router.get('/anomalies', getAnomalies);
router.post('/assistant/query', assistantQuery);

export default router;
