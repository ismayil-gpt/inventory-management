import Product from '../../models/Product.js';
import Stock from '../../models/Stock.js';
import Supplier from '../../models/Supplier.js';
import { forecastProduct } from './forecast.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Smart reorder suggestions combining forecasted demand, current stock and
 * supplier lead time (Economic-Order-Quantity-style reasoning).
 *
 * For each active product whose stock is at/near covering only the lead-time
 * demand, we suggest a reorder quantity and a reorder-by date.
 */
export async function reorderSuggestions() {
  const products = await Product.find({ isActive: true });

  // Total on-hand per product across warehouses.
  const stockAgg = await Stock.aggregate([{ $group: { _id: '$productId', qty: { $sum: '$quantity' } } }]);
  const qtyMap = Object.fromEntries(stockAgg.map((s) => [String(s._id), s.qty]));

  // Map product -> supplier with the shortest lead time that supplies it.
  const suppliers = await Supplier.find();
  const supplierForProduct = new Map();
  for (const s of suppliers) {
    for (const pid of s.productsSupplied) {
      const key = String(pid);
      const existing = supplierForProduct.get(key);
      if (!existing || s.leadTimeDays < existing.leadTimeDays) {
        supplierForProduct.set(key, { supplierId: s._id, name: s.name, leadTimeDays: s.leadTimeDays });
      }
    }
  }

  const suggestions = [];
  for (const product of products) {
    const onHand = qtyMap[String(product._id)] || 0;
    const supplier = supplierForProduct.get(String(product._id));
    const leadTime = supplier?.leadTimeDays ?? 7;

    const { avgDailyDemand } = await forecastProduct(product._id);

    // Demand expected to accrue during the supplier lead time, plus a safety buffer.
    const leadTimeDemand = avgDailyDemand * leadTime;
    const safetyStock = Math.ceil(avgDailyDemand * Math.max(3, leadTime * 0.5));
    const reorderThreshold = Math.max(product.reorderPoint, Math.ceil(leadTimeDemand + safetyStock));

    if (onHand > reorderThreshold) continue; // healthy — skip

    // Suggested quantity: cover the reorder cycle, defaulting to configured reorderQty.
    const cycleQty = Math.ceil(avgDailyDemand * Math.max(leadTime * 2, 14));
    const suggestedQty = Math.max(product.reorderQty || 0, cycleQty, 1);

    // Days of cover left at current demand → reorder-by date.
    const daysOfCover = avgDailyDemand > 0 ? onHand / avgDailyDemand : Infinity;
    const daysUntilReorder = Math.max(0, Math.floor(daysOfCover - leadTime));
    const reorderByDate = new Date(Date.now() + daysUntilReorder * DAY);

    suggestions.push({
      productId: product._id,
      sku: product.sku,
      name: product.name,
      category: product.category,
      onHand,
      reorderPoint: product.reorderPoint,
      avgDailyDemand: Number(avgDailyDemand.toFixed(2)),
      leadTimeDays: leadTime,
      suggestedQty,
      reorderByDate,
      urgency: onHand <= product.reorderPoint ? 'high' : 'medium',
      supplier: supplier ? { supplierId: supplier.supplierId, name: supplier.name } : null,
    });
  }

  // Most urgent first (least days of cover).
  suggestions.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency === 'high' ? -1 : 1;
    return a.onHand - a.reorderPoint - (b.onHand - b.reorderPoint);
  });

  return suggestions;
}
