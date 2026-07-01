import StockMovement from '../../models/StockMovement.js';
import Product from '../../models/Product.js';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Build a daily "units sold" (OUT) series for a product over the trailing window.
 * Returns an array of { date, qty } from oldest to newest (one entry per day).
 */
export async function dailyDemandSeries(productId, days = 90) {
  const since = new Date(Date.now() - days * DAY);
  const movements = await StockMovement.find({
    productId,
    type: 'OUT',
    createdAt: { $gte: since },
  }).select('qty createdAt');

  const buckets = new Map();
  for (const m of movements) {
    const key = new Date(m.createdAt).toISOString().slice(0, 10);
    buckets.set(key, (buckets.get(key) || 0) + Math.abs(m.qty));
  }

  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * DAY);
    const key = d.toISOString().slice(0, 10);
    series.push({ date: key, qty: buckets.get(key) || 0 });
  }
  return series;
}

/** Weighted moving average — more recent days weigh more heavily. */
function weightedAverage(values) {
  if (!values.length) return 0;
  let weightedSum = 0;
  let weightTotal = 0;
  values.forEach((v, i) => {
    const w = i + 1; // oldest = 1, newest = n
    weightedSum += v * w;
    weightTotal += w;
  });
  return weightedSum / weightTotal;
}

/** Least-squares slope of a series (units/day trend). */
function linearSlope(values) {
  const n = values.length;
  if (n < 2) return 0;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  values.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  return den === 0 ? 0 : num / den;
}

/**
 * Forecast expected demand for a product for the next 7 / 14 / 30 days.
 * Uses a weighted moving average of recent daily demand, nudged by the linear trend.
 */
export async function forecastProduct(productId, { windowDays = 90 } = {}) {
  const product = await Product.findById(productId);
  if (!product) {
    const err = new Error('Product not found.');
    err.status = 404;
    throw err;
  }

  const series = await dailyDemandSeries(productId, windowDays);
  const values = series.map((s) => s.qty);
  const recent = values.slice(-28); // last 4 weeks weigh into the base rate

  const avgDaily = weightedAverage(recent);
  const slope = linearSlope(recent);
  const dailyRate = Math.max(0, avgDaily + slope * 0.5);

  const horizons = [7, 14, 30];
  const forecast = {};
  for (const h of horizons) {
    forecast[`next${h}`] = Math.round(dailyRate * h);
  }

  return {
    productId,
    sku: product.sku,
    name: product.name,
    avgDailyDemand: Number(dailyRate.toFixed(2)),
    trendPerDay: Number(slope.toFixed(3)),
    forecast,
    series, // handy for a sparkline / trend chart on the product page
  };
}
