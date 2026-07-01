import { Router } from 'express';
import {
  listSalesOrders,
  getSalesOrder,
  createSalesOrder,
  updateStatus,
  deleteSalesOrder,
} from '../controllers/salesOrderController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// Staff may create sales orders and manage their status (per role spec).
router.get('/', listSalesOrders);
router.get('/:id', getSalesOrder);
router.post('/', createSalesOrder);
router.patch('/:id/status', updateStatus);
router.delete('/:id', deleteSalesOrder);

export default router;
