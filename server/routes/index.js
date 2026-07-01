import { Router } from 'express';
import authRoutes from './auth.js';
import userRoutes from './users.js';
import productRoutes from './products.js';
import categoryRoutes from './categories.js';
import warehouseRoutes from './warehouses.js';
import supplierRoutes from './suppliers.js';
import stockRoutes from './stock.js';
import purchaseOrderRoutes from './purchaseOrders.js';
import salesOrderRoutes from './salesOrders.js';
import reportRoutes from './reports.js';
import aiRoutes from './ai.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/warehouses', warehouseRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/stock', stockRoutes);
router.use('/purchase-orders', purchaseOrderRoutes);
router.use('/sales-orders', salesOrderRoutes);
router.use('/reports', reportRoutes);
router.use('/ai', aiRoutes);

export default router;
