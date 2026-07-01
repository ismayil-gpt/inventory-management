import { Router } from 'express';
import {
  getWarehouseStock,
  adjustStock,
  stockCount,
  listMovements,
  lowStock,
} from '../controllers/stockController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/low', lowStock);
router.get('/movements', listMovements);
// All roles (incl. Staff) may adjust stock and run counts.
router.post('/adjust', adjustStock);
router.post('/count', stockCount);
router.get('/:warehouseId', getWarehouseStock);

export default router;
