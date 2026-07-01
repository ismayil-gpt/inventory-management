import Supplier from '../models/Supplier.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import { asyncHandler } from '../middleware/error.js';

// GET /api/suppliers
export const listSuppliers = asyncHandler(async (req, res) => {
  const suppliers = await Supplier.find().sort({ name: 1 }).populate('productsSupplied', 'name sku');
  res.json(suppliers);
});

// GET /api/suppliers/:id  — includes a simple on-time delivery performance metric
export const getSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id).populate('productsSupplied', 'name sku');
  if (!supplier) return res.status(404).json({ message: 'Supplier not found.' });

  // Performance: of POs that have been received, how many by/before the expected date.
  const pos = await PurchaseOrder.find({
    supplierId: supplier._id,
    status: { $in: ['Received', 'Closed'] },
  });
  let onTime = 0;
  let evaluated = 0;
  for (const po of pos) {
    if (!po.expectedDate) continue;
    evaluated += 1;
    if (po.updatedAt <= po.expectedDate) onTime += 1;
  }
  const onTimeRate = evaluated ? Math.round((onTime / evaluated) * 100) : null;

  res.json({ ...supplier.toJSON(), performance: { onTimeRate, totalReceivedPOs: pos.length, evaluated } });
});

// POST /api/suppliers
export const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.create(req.body);
  res.status(201).json(supplier);
});

// PUT /api/suppliers/:id
export const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!supplier) return res.status(404).json({ message: 'Supplier not found.' });
  res.json(supplier);
});

// DELETE /api/suppliers/:id
export const deleteSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndDelete(req.params.id);
  if (!supplier) return res.status(404).json({ message: 'Supplier not found.' });
  res.json({ message: 'Supplier deleted.' });
});
