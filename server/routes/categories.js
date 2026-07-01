import { Router } from 'express';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', listCategories);
router.post('/', requireRole('admin', 'manager'), createCategory);
router.put('/:id', requireRole('admin', 'manager'), updateCategory);
router.delete('/:id', requireRole('admin', 'manager'), deleteCategory);

export default router;
