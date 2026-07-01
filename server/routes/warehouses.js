import { Router } from 'express';
import {
  listWarehouses,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
  transferStock,
} from '../controllers/warehouseController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', listWarehouses);
router.post('/', requireRole('admin', 'manager'), createWarehouse);
router.put('/:id', requireRole('admin', 'manager'), updateWarehouse);
router.delete('/:id', requireRole('admin', 'manager'), deleteWarehouse);
router.post('/transfer', requireRole('admin', 'manager'), transferStock);

export default router;
