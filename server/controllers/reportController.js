import Product from '../models/Product.js';
import Stock from '../models/Stock.js';
import Warehouse from '../models/Warehouse.js';
import StockMovement from '../models/StockMovement.js';
import PurchaseOrder from '../models/PurchaseOrder.js';
import { asyncHandler } from '../middleware/error.js';

const DAY = 24 * 60 * 60 * 1000;

function toCsv(rows, headers) {
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = headers.map((h) => escape(h.label)).join(',');
  const body = rows.map((r) => headers.map((h) => escape(r[h.key])).join(',')).join('\n');
  return `${head}\n${body}`;
}

function maybeCsv(req, res, rows, headers, filename) {
  if (req.query.format === 'csv') {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(toCsv(rows, headers));
  }
  return res.json(rows);
}

// GET /api/reports/stock-valuation?warehouseId=&format=csv
export const stockValuation = asyncHandler(async (req, res) => {
  const { warehouseId } = req.query;
  const products = await Product.find();
  const pMap = Object.fromEntries(products.map((p) => [String(p._id), p]));

  const match = warehouseId ? { warehouseId } : {};
  const stocks = await Stock.find(match);

  // Aggregate by category.
  const byCategory = {};
  let grandUnits = 0;
  let grandValue = 0;
  for (const s of stocks) {
    const p = pMap[String(s.productId)];
    if (!p) continue;
    const value = s.quantity * p.costPrice;
    byCategory[p.category] = byCategory[p.category] || { category: p.category, units: 0, value: 0 };
    byCategory[p.category].units += s.quantity;
    byCategory[p.category].value += value;
    grandUnits += s.quantity;
    grandValue += value;
  }

  const rows = Object.values(byCategory)
    .map((r) => ({ ...r, value: Math.round(r.value) }))
    .sort((a, b) => b.value - a.value);

  if (req.query.format === 'csv') {
    return maybeCsv(req, res, rows, [
      { key: 'category', label: 'Category' },
      { key: 'units', label: 'Units' },
      { key: 'value', label: 'Value' },
    ], 'stock-valuation.csv');
  }
  res.json({ byCategory: rows, totals: { units: grandUnits, value: Math.round(grandValue) } });
});

// GET /api/reports/stock-movements?from=&to=&productId=&warehouseId=&format=csv
export const stockMovementReport = asyncHandler(async (req, res) => {
  const { from, to, productId, warehouseId } = req.query;
  const filter = {};
  if (productId) filter.productId = productId;
  if (warehouseId) filter.warehouseId = warehouseId;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }
  const movements = await StockMovement.find(filter)
    .sort({ createdAt: -1 })
    .limit(2000)
    .populate('productId', 'sku name')
    .populate('warehouseId', 'name');

  const rows = movements.map((m) => ({
    date: m.createdAt.toISOString().slice(0, 10),
    sku: m.productId?.sku || '',
    product: m.productId?.name || '',
    warehouse: m.warehouseId?.name || '',
    type: m.type,
    qty: m.qty,
    reason: m.reason,
  }));

  maybeCsv(req, res, rows, [
    { key: 'date', label: 'Date' },
    { key: 'sku', label: 'SKU' },
    { key: 'product', label: 'Product' },
    { key: 'warehouse', label: 'Warehouse' },
    { key: 'type', label: 'Type' },
    { key: 'qty', label: 'Qty' },
    { key: 'reason', label: 'Reason' },
  ], 'stock-movements.csv');
});

// GET /api/reports/purchase-vs-sales?days=90
export const purchaseVsSales = asyncHandler(async (req, res) => {
  const days = Math.min(365, parseInt(req.query.days, 10) || 90);
  const since = new Date(Date.now() - days * DAY);

  const movements = await StockMovement.find({ createdAt: { $gte: since } }).select('type qty createdAt');
  const daily = {};
  for (const m of movements) {
    const key = new Date(m.createdAt).toISOString().slice(0, 10);
    daily[key] = daily[key] || { date: key, purchased: 0, sold: 0 };
    if (m.type === 'IN') daily[key].purchased += m.qty;
    if (m.type === 'OUT') daily[key].sold += Math.abs(m.qty);
  }
  const rows = Object.values(daily).sort((a, b) => a.date.localeCompare(b.date));

  maybeCsv(req, res, rows, [
    { key: 'date', label: 'Date' },
    { key: 'purchased', label: 'Purchased' },
    { key: 'sold', label: 'Sold' },
  ], 'purchase-vs-sales.csv');
});

// GET /api/reports/dashboard — KPI + chart bundle for the dashboard
export const dashboard = asyncHandler(async (req, res) => {
  const [products, warehouses, stocks, pendingPOs] = await Promise.all([
    Product.find({ isActive: true }),
    Warehouse.find(),
    Stock.find(),
    PurchaseOrder.countDocuments({ status: { $in: ['Draft', 'Sent', 'Partially Received'] } }),
  ]);
  const pMap = Object.fromEntries(products.map((p) => [String(p._id), p]));

  // Total stock value + per-product totals.
  const totalByProduct = {};
  let totalValue = 0;
  for (const s of stocks) {
    const p = pMap[String(s.productId)];
    if (!p) continue;
    totalByProduct[String(s.productId)] = (totalByProduct[String(s.productId)] || 0) + s.quantity;
    totalValue += s.quantity * p.costPrice;
  }

  const lowStockCount = products.filter(
    (p) => (totalByProduct[String(p._id)] || 0) <= p.reorderPoint
  ).length;

  // Stock value by category.
  const byCategory = {};
  for (const p of products) {
    const qty = totalByProduct[String(p._id)] || 0;
    byCategory[p.category] = (byCategory[p.category] || 0) + qty * p.costPrice;
  }
  const stockValueByCategory = Object.entries(byCategory)
    .map(([category, value]) => ({ category, value: Math.round(value) }))
    .sort((a, b) => b.value - a.value);

  // 30-day movement trend (in vs out).
  const since = new Date(Date.now() - 30 * DAY);
  const movements = await StockMovement.find({ createdAt: { $gte: since } }).select('type qty createdAt');
  const trendMap = {};
  for (let i = 29; i >= 0; i--) {
    const key = new Date(Date.now() - i * DAY).toISOString().slice(0, 10);
    trendMap[key] = { date: key, in: 0, out: 0 };
  }
  for (const m of movements) {
    const key = new Date(m.createdAt).toISOString().slice(0, 10);
    if (!trendMap[key]) continue;
    if (m.type === 'IN') trendMap[key].in += m.qty;
    if (m.type === 'OUT') trendMap[key].out += Math.abs(m.qty);
  }
  const movementTrend = Object.values(trendMap);

  // Top 5 fast movers (last 30 days).
  const topAgg = await StockMovement.aggregate([
    { $match: { type: 'OUT', createdAt: { $gte: since } } },
    { $group: { _id: '$productId', units: { $sum: { $abs: '$qty' } } } },
    { $sort: { units: -1 } },
    { $limit: 5 },
  ]);
  const topMovers = topAgg.map((a) => ({
    sku: pMap[String(a._id)]?.sku || '',
    name: pMap[String(a._id)]?.name || 'Unknown',
    units: a.units,
  }));

  res.json({
    kpis: {
      totalSkus: products.length,
      totalStockValue: Math.round(totalValue),
      lowStockCount,
      pendingPurchaseOrders: pendingPOs,
      warehouseCount: warehouses.length,
    },
    stockValueByCategory,
    movementTrend,
    topMovers,
  });
});
