import { Router } from 'express';
import {
  listSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} from '../controllers/supplierController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', listSuppliers);
router.get('/:id', getSupplier);
router.post('/', requireRole('admin', 'manager'), createSupplier);
router.put('/:id', requireRole('admin', 'manager'), updateSupplier);
router.delete('/:id', requireRole('admin', 'manager'), deleteSupplier);

export default router;
