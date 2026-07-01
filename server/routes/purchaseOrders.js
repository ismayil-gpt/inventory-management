import { Router } from 'express';
import {
  listPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  updateStatus,
  receivePurchaseOrder,
  deletePurchaseOrder,
} from '../controllers/purchaseOrderController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', listPurchaseOrders);
router.get('/:id', getPurchaseOrder);
// Purchasing is an Admin/Manager activity.
router.post('/', requireRole('admin', 'manager'), createPurchaseOrder);
router.patch('/:id/status', requireRole('admin', 'manager'), updateStatus);
router.patch('/:id/receive', requireRole('admin', 'manager'), receivePurchaseOrder);
router.delete('/:id', requireRole('admin', 'manager'), deletePurchaseOrder);

export default router;
