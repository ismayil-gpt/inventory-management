import Warehouse from '../models/Warehouse.js';
import Stock from '../models/Stock.js';
import { asyncHandler } from '../middleware/error.js';
import { applyMovement } from '../services/stockService.js';

// GET /api/warehouses
export const listWarehouses = asyncHandler(async (req, res) => {
  const warehouses = await Warehouse.find().sort({ createdAt: 1 });
  const agg = await Stock.aggregate([
    { $group: { _id: '$warehouseId', skus: { $sum: 1 }, units: { $sum: '$quantity' } } },
  ]);
  const map = Object.fromEntries(agg.map((a) => [String(a._id), a]));
  res.json(
    warehouses.map((w) => ({
      ...w.toJSON(),
      skuCount: map[String(w._id)]?.skus || 0,
      totalUnits: map[String(w._id)]?.units || 0,
    }))
  );
});

// POST /api/warehouses
export const createWarehouse = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.create(req.body);
  res.status(201).json(warehouse);
});

// PUT /api/warehouses/:id
export const updateWarehouse = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!warehouse) return res.status(404).json({ message: 'Warehouse not found.' });
  res.json(warehouse);
});

// DELETE /api/warehouses/:id
export const deleteWarehouse = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.findByIdAndDelete(req.params.id);
  if (!warehouse) return res.status(404).json({ message: 'Warehouse not found.' });
  await Stock.deleteMany({ warehouseId: warehouse._id });
  res.json({ message: 'Warehouse deleted.' });
});

// POST /api/warehouses/transfer  { productId, fromWarehouseId, toWarehouseId, qty }
export const transferStock = asyncHandler(async (req, res) => {
  const { productId, fromWarehouseId, toWarehouseId, qty } = req.body;
  const amount = Number(qty);
  if (!productId || !fromWarehouseId || !toWarehouseId || !amount || amount <= 0) {
    return res.status(400).json({ message: 'productId, fromWarehouseId, toWarehouseId and a positive qty are required.' });
  }
  if (fromWarehouseId === toWarehouseId) {
    return res.status(400).json({ message: 'Source and destination warehouses must differ.' });
  }

  await applyMovement({ productId, warehouseId: fromWarehouseId, delta: -amount, type: 'TRANSFER', reason: 'Transfer out', refType: 'TRANSFER' });
  await applyMovement({ productId, warehouseId: toWarehouseId, delta: amount, type: 'TRANSFER', reason: 'Transfer in', refType: 'TRANSFER' });

  res.json({ message: 'Stock transferred.' });
});
