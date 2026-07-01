import PurchaseOrder, { PO_STATUSES } from '../models/PurchaseOrder.js';
import { asyncHandler } from '../middleware/error.js';
import { applyMovement } from '../services/stockService.js';

async function nextPoNumber() {
  const count = await PurchaseOrder.countDocuments();
  return `PO-${String(count + 1).padStart(5, '0')}`;
}

// GET /api/purchase-orders?status=&supplierId=
export const listPurchaseOrders = asyncHandler(async (req, res) => {
  const { status, supplierId } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (supplierId) filter.supplierId = supplierId;
  const pos = await PurchaseOrder.find(filter)
    .sort({ createdAt: -1 })
    .populate('supplierId', 'name')
    .populate('warehouseId', 'name')
    .populate('items.productId', 'sku name');
  res.json(pos);
});

// GET /api/purchase-orders/:id
export const getPurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id)
    .populate('supplierId', 'name leadTimeDays')
    .populate('warehouseId', 'name')
    .populate('items.productId', 'sku name');
  if (!po) return res.status(404).json({ message: 'Purchase order not found.' });
  res.json(po);
});

// POST /api/purchase-orders  { supplierId, warehouseId, items:[{productId, qty, unitCost}], expectedDate, status? }
export const createPurchaseOrder = asyncHandler(async (req, res) => {
  const { supplierId, warehouseId, items, expectedDate, status } = req.body;
  if (!supplierId || !warehouseId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'supplierId, warehouseId and at least one item are required.' });
  }
  const po = await PurchaseOrder.create({
    poNumber: await nextPoNumber(),
    supplierId,
    warehouseId,
    items,
    expectedDate: expectedDate || null,
    status: status && PO_STATUSES.includes(status) ? status : 'Draft',
  });
  res.status(201).json(po);
});

// PATCH /api/purchase-orders/:id/status  { status }
export const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  if (!PO_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${PO_STATUSES.join(', ')}` });
  }
  const po = await PurchaseOrder.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!po) return res.status(404).json({ message: 'Purchase order not found.' });
  res.json(po);
});

// PATCH /api/purchase-orders/:id/receive  { lines?: [{ productId, qty }] }
// Receiving increases stock and logs a movement. With no lines, receives everything outstanding.
export const receivePurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) return res.status(404).json({ message: 'Purchase order not found.' });
  if (['Received', 'Closed'].includes(po.status)) {
    return res.status(400).json({ message: 'This purchase order is already fully received.' });
  }

  const requested = req.body.lines;
  const byProduct = requested
    ? Object.fromEntries(requested.map((l) => [String(l.productId), Number(l.qty)]))
    : null;

  for (const item of po.items) {
    const outstanding = item.qty - item.receivedQty;
    if (outstanding <= 0) continue;
    let receiveQty = outstanding;
    if (byProduct) {
      receiveQty = Math.min(outstanding, byProduct[String(item.productId)] || 0);
    }
    if (receiveQty <= 0) continue;

    await applyMovement({
      productId: item.productId,
      warehouseId: po.warehouseId,
      delta: receiveQty,
      type: 'IN',
      reason: `Received against ${po.poNumber}`,
      refType: 'PO',
      refId: po._id,
    });
    item.receivedQty += receiveQty;
  }

  const fullyReceived = po.items.every((i) => i.receivedQty >= i.qty);
  const anyReceived = po.items.some((i) => i.receivedQty > 0);
  po.status = fullyReceived ? 'Received' : anyReceived ? 'Partially Received' : po.status;
  await po.save();

  res.json({ message: 'Stock received.', purchaseOrder: po });
});

// DELETE /api/purchase-orders/:id
export const deletePurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) return res.status(404).json({ message: 'Purchase order not found.' });
  if (po.items.some((i) => i.receivedQty > 0)) {
    return res.status(400).json({ message: 'Cannot delete a purchase order that has received stock.' });
  }
  await po.deleteOne();
  res.json({ message: 'Purchase order deleted.' });
});
