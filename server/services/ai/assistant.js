import Product from '../../models/Product.js';
import Stock from '../../models/Stock.js';
import Supplier from '../../models/Supplier.js';
import StockMovement from '../../models/StockMovement.js';
import { forecastProduct } from './forecast.js';
import { reorderSuggestions } from './reorderSuggestions.js';

const DAY = 24 * 60 * 60 * 1000;

/* ----------------------------- data helpers ----------------------------- */

async function totalStockMap() {
  const agg = await Stock.aggregate([{ $group: { _id: '$productId', qty: { $sum: '$quantity' } } }]);
  return Object.fromEntries(agg.map((a) => [String(a._id), a.qty]));
}

// Products forecast to run out within `days`.
async function productsRunningOut(days) {
  const products = await Product.find({ isActive: true });
  const qtyMap = await totalStockMap();
  const results = [];
  for (const p of products) {
    const onHand = qtyMap[String(p._id)] || 0;
    const { avgDailyDemand } = await forecastProduct(p._id);
    if (avgDailyDemand <= 0) continue;
    const daysOfCover = onHand / avgDailyDemand;
    if (daysOfCover <= days) {
      results.push({ sku: p.sku, name: p.name, onHand, avgDailyDemand, daysOfCover: Math.floor(daysOfCover) });
    }
  }
  results.sort((a, b) => a.daysOfCover - b.daysOfCover);
  return results;
}

// Best-selling products (by OUT units) over the trailing window.
async function topSellers(days, limit = 5) {
  const since = new Date(Date.now() - days * DAY);
  const agg = await StockMovement.aggregate([
    { $match: { type: 'OUT', createdAt: { $gte: since } } },
    { $group: { _id: '$productId', units: { $sum: { $abs: '$qty' } } } },
    { $sort: { units: -1 } },
    { $limit: limit },
  ]);
  const products = await Product.find({ _id: { $in: agg.map((a) => a._id) } }).select('sku name');
  const pMap = Object.fromEntries(products.map((p) => [String(p._id), p]));
  return agg.map((a) => ({ sku: pMap[String(a._id)]?.sku, name: pMap[String(a._id)]?.name, units: a.units }));
}

async function stockValue() {
  const products = await Product.find();
  const qtyMap = await totalStockMap();
  let value = 0;
  for (const p of products) value += (qtyMap[String(p._id)] || 0) * p.costPrice;
  return value;
}

/* ----------------------------- intent matcher ---------------------------- */

function parseWindow(q) {
  if (/\bweek\b/.test(q)) return 7;
  if (/\bmonth\b/.test(q)) return 30;
  if (/\btoday\b/.test(q)) return 1;
  const m = q.match(/(\d+)\s*days?/);
  if (m) return parseInt(m[1], 10);
  return null;
}

/**
 * Built-in intent/keyword matcher. Returns a structured answer object:
 *   { answer: string, data?: any, intent: string }
 * or null if no intent matched (caller may then fall back to the LLM).
 */
export async function matchIntent(question) {
  const q = question.toLowerCase().trim();

  // "Which products will run out this week / in N days?"
  if (/(run out|running out|stock ?out|will.*(out of stock)|deplete)/.test(q)) {
    const days = parseWindow(q) || 7;
    const list = await productsRunningOut(days);
    const answer = list.length
      ? `${list.length} product(s) are forecast to run out within ${days} days: ` +
        list.slice(0, 10).map((p) => `${p.name} (${p.onHand} left, ~${p.daysOfCover}d cover)`).join('; ') + '.'
      : `No products are forecast to run out within the next ${days} days.`;
    return { intent: 'run_out', answer, data: list };
  }

  // "What did we sell most of last month?" / top movers
  if (/(sell most|sold most|best ?sell|top ?(sell|mover|product)|most sold)/.test(q)) {
    const days = parseWindow(q) || 30;
    const list = await topSellers(days);
    const answer = list.length
      ? `Top sellers over the last ${days} days: ` +
        list.map((p, i) => `${i + 1}. ${p.name} (${p.units} units)`).join(', ') + '.'
      : `No sales recorded in the last ${days} days.`;
    return { intent: 'top_sellers', answer, data: list };
  }

  // "Suggest what to reorder [from Supplier X]"
  if (/(reorder|re-order|restock|what.*(to )?order|suggest.*order)/.test(q)) {
    let suggestions = await reorderSuggestions();
    const supMatch = q.match(/(?:from|for)\s+(?:supplier\s+)?([a-z0-9 &.'-]+)/i);
    let supplierName = null;
    if (supMatch) {
      supplierName = supMatch[1].trim().replace(/[?.!]$/, '');
      const supplier = await Supplier.findOne({ name: new RegExp(supplierName, 'i') });
      if (supplier) {
        const set = new Set(supplier.productsSupplied.map((id) => String(id)));
        suggestions = suggestions.filter((s) => set.has(String(s.productId)));
      }
    }
    const answer = suggestions.length
      ? `${suggestions.length} reorder suggestion(s)${supplierName ? ` for "${supplierName}"` : ''}: ` +
        suggestions.slice(0, 10).map((s) => `${s.name} — order ${s.suggestedQty} (${s.onHand} on hand)`).join('; ') + '.'
      : `Nothing needs reordering right now${supplierName ? ` for "${supplierName}"` : ''}.`;
    return { intent: 'reorder', answer, data: suggestions };
  }

  // "What is low on stock?"
  if (/(low.*stock|below reorder|need restock|running low)/.test(q)) {
    const products = await Product.find({ isActive: true });
    const qtyMap = await totalStockMap();
    const low = products
      .map((p) => ({ sku: p.sku, name: p.name, onHand: qtyMap[String(p._id)] || 0, reorderPoint: p.reorderPoint }))
      .filter((p) => p.onHand <= p.reorderPoint);
    const answer = low.length
      ? `${low.length} product(s) are at or below their reorder point: ` +
        low.slice(0, 10).map((p) => `${p.name} (${p.onHand}/${p.reorderPoint})`).join('; ') + '.'
      : 'No products are currently below their reorder point.';
    return { intent: 'low_stock', answer, data: low };
  }

  // "What is our total stock value / worth?"
  if (/(stock value|inventory value|total.*worth|how much.*inventory)/.test(q)) {
    const value = await stockValue();
    return {
      intent: 'stock_value',
      answer: `Total inventory value (at cost) is ${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}.`,
      data: { value },
    };
  }

  return null;
}

/* ------------------------------ LLM fallback ----------------------------- */

async function llmAnswer(question) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  // Compact snapshot of the inventory for grounding.
  const [products, qtyMap, topLastMonth] = await Promise.all([
    Product.find({ isActive: true }).select('sku name category reorderPoint costPrice'),
    totalStockMap(),
    topSellers(30, 10),
  ]);
  const snapshot = products.slice(0, 60).map((p) => ({
    sku: p.sku,
    name: p.name,
    category: p.category,
    onHand: qtyMap[String(p._id)] || 0,
    reorderPoint: p.reorderPoint,
  }));

  const system =
    'You are an inventory assistant. Answer the user question using ONLY the provided JSON inventory data. ' +
    'Be concise and specific. If the data does not contain the answer, say so.';
  const content =
    `Inventory snapshot (onHand across warehouses):\n${JSON.stringify(snapshot)}\n\n` +
    `Top sellers last 30 days:\n${JSON.stringify(topLastMonth)}\n\n` +
    `Question: ${question}`;

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      system,
      messages: [{ role: 'user', content }],
    }),
  });
  if (!resp.ok) return null;
  const json = await resp.json();
  const text = json?.content?.[0]?.text;
  return text ? { intent: 'llm', answer: text, data: null } : null;
}

/**
 * Answer a natural-language question. Tries the built-in intent matcher first
 * (works fully offline), then optionally an LLM when a key is configured.
 */
export async function askAssistant(question) {
  if (!question || !question.trim()) {
    return { intent: 'empty', answer: 'Please ask a question about your inventory.', data: null };
  }

  const matched = await matchIntent(question);
  if (matched) return { ...matched, source: 'rules' };

  const llm = await llmAnswer(question);
  if (llm) return { ...llm, source: 'llm' };

  return {
    intent: 'unknown',
    source: 'rules',
    answer:
      "I couldn't map that to inventory data yet. Try asking about products running out, " +
      'top sellers, what to reorder, low stock, or total stock value.',
    data: null,
  };
}
