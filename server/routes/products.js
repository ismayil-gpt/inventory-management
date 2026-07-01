import { Router } from 'express';
import {
  listProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../controllers/productController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', listProducts);
router.get('/:id', getProduct);
// Create/update/delete restricted to Admin & Manager.
router.post('/', requireRole('admin', 'manager'), createProduct);
router.put('/:id', requireRole('admin', 'manager'), updateProduct);
router.delete('/:id', requireRole('admin', 'manager'), deleteProduct);

export default router;
