import Stock from '../models/Stock.js';
import StockMovement from '../models/StockMovement.js';
import Product from '../models/Product.js';
import { asyncHandler } from '../middleware/error.js';
import { applyMovement } from '../services/stockService.js';

// GET /api/stock/:warehouseId — stock levels for a warehouse (joined with product info)
export const getWarehouseStock = asyncHandler(async (req, res) => {
  const rows = await Stock.find({ warehouseId: req.params.warehouseId }).populate(
    'productId',
    'sku name category unit reorderPoint costPrice sellingPrice'
  );
  const data = rows
    .filter((r) => r.productId)
    .map((r) => ({
      _id: r._id,
      product: r.productId,
      warehouseId: r.warehouseId,
      quantity: r.quantity,
      lastCountedAt: r.lastCountedAt,
      lowStock: r.quantity <= (r.productId.reorderPoint ?? 0),
    }));
  res.json(data);
});

// POST /api/stock/adjust  { productId, warehouseId, mode: 'set'|'delta', qty, reason }
export const adjustStock = asyncHandler(async (req, res) => {
  const { productId, warehouseId, mode = 'delta', qty, reason } = req.body;
  if (!productId || !warehouseId || qty === undefined) {
    return res.status(400).json({ message: 'productId, warehouseId and qty are required.' });
  }
  if (!reason) return res.status(400).json({ message: 'A reason is required for stock adjustments.' });

  let delta = Number(qty);
  if (mode === 'set') {
    const current = await Stock.findOne({ productId, warehouseId });
    delta = Number(qty) - (current ? current.quantity : 0);
  }

  const stock = await applyMovement({
    productId,
    warehouseId,
    delta,
    type: 'ADJUST',
    reason,
    refType: 'ADJUSTMENT',
  });
  res.json({ message: 'Stock adjusted.', quantity: stock.quantity });
});

// POST /api/stock/count  { productId, warehouseId, countedQty, reason }
// Stock-take / cycle count: records the counted qty and reconciles the system qty.
export const stockCount = asyncHandler(async (req, res) => {
  const { productId, warehouseId, countedQty, reason = 'Stock take' } = req.body;
  if (!productId || !warehouseId || countedQty === undefined) {
    return res.status(400).json({ message: 'productId, warehouseId and countedQty are required.' });
  }
  const current = await Stock.findOne({ productId, warehouseId });
  const systemQty = current ? current.quantity : 0;
  const delta = Number(countedQty) - systemQty;

  if (delta !== 0) {
    await applyMovement({
      productId,
      warehouseId,
      delta,
      type: 'ADJUST',
      reason: `${reason} (counted ${countedQty}, system ${systemQty})`,
      refType: 'STOCKTAKE',
    });
  }
  await Stock.findOneAndUpdate(
    { productId, warehouseId },
    { lastCountedAt: new Date() },
    { upsert: true }
  );

  res.json({ message: 'Stock count recorded.', systemQty, countedQty: Number(countedQty), variance: delta });
});

// GET /api/stock/movements?productId=&warehouseId=&type=&from=&to=&limit=
export const listMovements = asyncHandler(async (req, res) => {
  const { productId, warehouseId, type, from, to, limit = 100 } = req.query;
  const filter = {};
  if (productId) filter.productId = productId;
  if (warehouseId) filter.warehouseId = warehouseId;
  if (type) filter.type = type;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }
  const movements = await StockMovement.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(1000, parseInt(limit, 10) || 100))
    .populate('productId', 'sku name')
    .populate('warehouseId', 'name');
  res.json(movements);
});

// GET /api/stock/low — products at or below reorder point (aggregated across warehouses)
export const lowStock = asyncHandler(async (req, res) => {
  const products = await Product.find({ isActive: true });
  const agg = await Stock.aggregate([{ $group: { _id: '$productId', qty: { $sum: '$quantity' } } }]);
  const qtyMap = Object.fromEntries(agg.map((a) => [String(a._id), a.qty]));
  const low = products
    .map((p) => ({ product: p, totalStock: qtyMap[String(p._id)] || 0 }))
    .filter((x) => x.totalStock <= x.product.reorderPoint);
  res.json(low);
});
