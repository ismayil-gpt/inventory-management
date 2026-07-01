import StockMovement from '../../models/StockMovement.js';
import Product from '../../models/Product.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Flag unusual stock movements using a z-score against each product's normal
 * OUT movement pattern. A movement whose size is far above the product's mean
 * (|z| >= threshold) is reported as an anomaly.
 */
export async function detectAnomalies({ windowDays = 60, zThreshold = 2.5 } = {}) {
  const since = new Date(Date.now() - windowDays * DAY);
  const movements = await StockMovement.find({
    type: { $in: ['OUT', 'ADJUST'] },
    createdAt: { $gte: since },
  }).sort({ createdAt: -1 });

  // Group absolute quantities per product to build a baseline.
  const byProduct = new Map();
  for (const m of movements) {
    const key = String(m.productId);
    if (!byProduct.has(key)) byProduct.set(key, []);
    byProduct.get(key).push(m);
  }

  const anomalies = [];
  for (const [productId, list] of byProduct.entries()) {
    const qtys = list.map((m) => Math.abs(m.qty));
    if (qtys.length < 5) continue; // not enough history to judge "normal"

    const mean = qtys.reduce((a, b) => a + b, 0) / qtys.length;
    const variance = qtys.reduce((a, b) => a + (b - mean) ** 2, 0) / qtys.length;
    const std = Math.sqrt(variance);
    if (std === 0) continue;

    for (const m of list) {
      const z = (Math.abs(m.qty) - mean) / std;
      if (z >= zThreshold) {
        anomalies.push({
          movementId: m._id,
          productId,
          type: m.type,
          qty: m.qty,
          reason: m.reason,
          createdAt: m.createdAt,
          zScore: Number(z.toFixed(2)),
          multipleOfNormal: Number((Math.abs(m.qty) / mean).toFixed(1)),
          note: `${(Math.abs(m.qty) / mean).toFixed(1)}x above normal daily usage`,
        });
      }
    }
  }

  // Enrich with product info and show the most extreme first.
  const productIds = [...new Set(anomalies.map((a) => a.productId))];
  const products = await Product.find({ _id: { $in: productIds } }).select('sku name');
  const pMap = Object.fromEntries(products.map((p) => [String(p._id), p]));
  for (const a of anomalies) {
    a.sku = pMap[a.productId]?.sku;
    a.name = pMap[a.productId]?.name;
  }
  anomalies.sort((a, b) => b.zScore - a.zScore);
  return anomalies;
}
