import Stock from '../models/Stock.js';
import StockMovement from '../models/StockMovement.js';

/**
 * Apply a signed quantity delta to a product's stock in a warehouse and write
 * an immutable movement ledger entry. This is the single choke-point for every
 * stock change (PO receive, SO fulfil, adjustment, transfer, seed).
 *
 * @returns the updated Stock document.
 */
export async function applyMovement({
  productId,
  warehouseId,
  delta,
  type,
  reason = '',
  refType = '',
  refId = null,
  session = null,
}) {
  const opts = session ? { session } : {};

  let stock = await Stock.findOne({ productId, warehouseId }, null, opts);
  if (!stock) {
    stock = new Stock({ productId, warehouseId, quantity: 0 });
  }

  const next = stock.quantity + delta;
  if (next < 0) {
    const err = new Error('Insufficient stock for this operation.');
    err.status = 400;
    throw err;
  }
  stock.quantity = next;
  await stock.save(opts);

  await StockMovement.create(
    [{ productId, warehouseId, type, qty: delta, reason, refType, refId }],
    opts
  );

  return stock;
}

/** Current quantity of a product in a warehouse (0 if no record). */
export async function getQuantity(productId, warehouseId) {
  const stock = await Stock.findOne({ productId, warehouseId });
  return stock ? stock.quantity : 0;
}
