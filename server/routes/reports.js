import { Router } from 'express';
import {
  stockValuation,
  stockMovementReport,
  purchaseVsSales,
  dashboard,
} from '../controllers/reportController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', dashboard);
router.get('/stock-valuation', stockValuation);
router.get('/stock-movements', stockMovementReport);
router.get('/purchase-vs-sales', purchaseVsSales);

export default router;
