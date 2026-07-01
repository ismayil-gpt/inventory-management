import SalesOrder, { SO_STATUSES } from '../models/SalesOrder.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../middleware/error.js';
import { applyMovement, getQuantity } from '../services/stockService.js';

async function nextSoNumber() {
  const count = await SalesOrder.countDocuments();
  return `SO-${String(count + 1).padStart(5, '0')}`;
}

// GET /api/sales-orders?status=
export const listSalesOrders = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) filter.status = status;
  const orders = await SalesOrder.find(filter)
    .sort({ createdAt: -1 })
    .populate('warehouseId', 'name')
    .populate('items.productId', 'sku name');
  res.json(orders);
});

// GET /api/sales-orders/:id
export const getSalesOrder = asyncHandler(async (req, res) => {
  const order = await SalesOrder.findById(req.params.id)
    .populate('warehouseId', 'name')
    .populate('items.productId', 'sku name');
  if (!order) return res.status(404).json({ message: 'Sales order not found.' });
  res.json(order);
});

// POST /api/sales-orders  { customerName, warehouseId, items:[{productId, qty, unitPrice}], status? }
export const createSalesOrder = asyncHandler(async (req, res) => {
  const { customerName, warehouseId, items, status } = req.body;
  if (!customerName || !warehouseId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'customerName, warehouseId and at least one item are required.' });
  }
  const order = await SalesOrder.create({
    soNumber: await nextSoNumber(),
    customerName,
    warehouseId,
    items,
    status: status && SO_STATUSES.includes(status) ? status : 'Draft',
  });
  res.status(201).json(order);
});

// PATCH /api/sales-orders/:id/status  { status }
// Fulfilling deducts stock; blocked (with reorder hint) if any line lacks stock.
export const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!SO_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${SO_STATUSES.join(', ')}` });
  }
  const order = await SalesOrder.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Sales order not found.' });

  if (status === 'Fulfilled' && order.status !== 'Fulfilled') {
    // Pre-check availability across all lines.
    const shortages = [];
    for (const item of order.items) {
      const available = await getQuantity(item.productId, order.warehouseId);
      if (available < item.qty) {
        const product = await Product.findById(item.productId);
        shortages.push({
          productId: item.productId,
          sku: product?.sku,
          name: product?.name,
          required: item.qty,
          available,
          suggestReorderQty: product?.reorderQty || item.qty,
        });
      }
    }
    if (shortages.length) {
      return res.status(409).json({
        message: 'Insufficient stock to fulfil this order. Consider reordering.',
        shortages,
      });
    }
    // Deduct stock.
    for (const item of order.items) {
      await applyMovement({
        productId: item.productId,
        warehouseId: order.warehouseId,
        delta: -item.qty,
        type: 'OUT',
        reason: `Fulfilled ${order.soNumber}`,
        refType: 'SO',
        refId: order._id,
      });
    }
  }

  order.status = status;
  await order.save();
  res.json({ message: 'Sales order updated.', salesOrder: order });
});

// DELETE /api/sales-orders/:id
export const deleteSalesOrder = asyncHandler(async (req, res) => {
  const order = await SalesOrder.findById(req.params.id);
  if (!order) return res.status(404).json({ message: 'Sales order not found.' });
  if (order.status === 'Fulfilled') {
    return res.status(400).json({ message: 'Cannot delete a fulfilled sales order.' });
  }
  await order.deleteOne();
  res.json({ message: 'Sales order deleted.' });
});
