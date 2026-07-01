import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './config/db.js';

import User from './models/User.js';
import Category from './models/Category.js';
import Product from './models/Product.js';
import Warehouse from './models/Warehouse.js';
import Stock from './models/Stock.js';
import Supplier from './models/Supplier.js';
import PurchaseOrder, { PO_STATUSES } from './models/PurchaseOrder.js';
import SalesOrder, { SO_STATUSES } from './models/SalesOrder.js';
import StockMovement from './models/StockMovement.js';

const { ObjectId } = mongoose.Types;
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();
const HORIZON = 90;

/* --------------------------------- rng ---------------------------------- */
const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const sample = (arr, n) => [...arr].sort(() => Math.random() - 0.5).slice(0, n);
const daysAgo = (d) => new Date(NOW - d * DAY);

/* ------------------------------ static data ----------------------------- */
const CATEGORIES = [
  { name: 'Electronics', description: 'Computer peripherals and consumer electronics' },
  { name: 'Furniture', description: 'Office and workspace furniture' },
  { name: 'Stationery', description: 'Office stationery and paper goods' },
  { name: 'Packaging', description: 'Shipping and packaging materials' },
  { name: 'Cleaning Supplies', description: 'Janitorial and cleaning products' },
];

const PRODUCT_POOL = {
  Electronics: {
    prefix: 'ELE', costRange: [10, 200], margin: [1.4, 1.9], demand: [0.5, 3], unit: 'pcs',
    names: ['Wireless Mouse', 'Mechanical Keyboard', 'USB-C Hub', 'HDMI Cable 2m', 'Webcam 1080p',
      'Bluetooth Speaker', 'Power Bank 10000mAh', 'Laptop Stand', 'Noise-Cancel Headphones',
      '27" Monitor', 'USB Flash Drive 64GB', 'Wireless Charger'],
  },
  Furniture: {
    prefix: 'FUR', costRange: [60, 900], margin: [1.3, 1.7], demand: [0.05, 0.4], unit: 'pcs',
    names: ['Office Chair', 'Standing Desk', 'Filing Cabinet', 'Bookshelf', 'Meeting Table',
      '3-Seater Sofa', 'Desk Lamp', 'Storage Locker', 'Reception Desk', 'Coffee Table'],
  },
  Stationery: {
    prefix: 'STA', costRange: [1, 15], margin: [1.5, 2.2], demand: [1, 5], unit: 'pack',
    names: ['A4 Paper Ream', 'Ballpoint Pen Box', 'Stapler', 'Sticky Notes Pack',
      'Whiteboard Marker Set', 'Notebook A5', 'File Folder', 'Binder Clips', 'Highlighter Set', 'Scissors'],
  },
  Packaging: {
    prefix: 'PKG', costRange: [0.5, 25], margin: [1.6, 2.4], demand: [0.8, 4], unit: 'roll',
    names: ['Cardboard Box (S)', 'Cardboard Box (L)', 'Bubble Wrap Roll', 'Packing Tape',
      'Stretch Film', 'Mailing Envelope Pack', 'Pallet Wrap', 'Shipping Label Roll'],
  },
  'Cleaning Supplies': {
    prefix: 'CLN', costRange: [2, 30], margin: [1.5, 2.1], demand: [0.4, 2.5], unit: 'bottle',
    names: ['Hand Sanitizer 500ml', 'Surface Cleaner', 'Microfiber Cloth Pack', 'Trash Bags Roll',
      'Floor Mop', 'Disinfectant Wipes', 'Glass Cleaner', 'Dish Soap'],
  },
};

const SUPPLIER_NAMES = [
  'Gulf Tech Distribution', 'Emirates Office Supplies', 'Al Noor Trading', 'Desert Star Imports',
  'Falcon Wholesale', 'Marina Supplies Co.', 'Oasis Distribution', 'Skyline Traders',
  'Pearl Logistics', 'Horizon Supply Chain',
];

const CUSTOMERS = [
  'Bright Future LLC', 'Al Madina Retail', 'TechWorld FZE', 'Green Valley Co.', 'Sunrise Traders',
  'Metro Office Hub', 'Coastal Enterprises', 'Nova Solutions', 'Prime Distributors', 'Vertex Group',
  'Cedar Trading', 'BlueWave Retail', 'Summit Ventures', 'Orchid Supplies', 'Zenith Corp',
];

/* -------------------------------- seeding ------------------------------- */
async function run() {
  await connectDB();
  console.log('[seed] Clearing existing data...');
  await Promise.all([
    User.deleteMany({}), Category.deleteMany({}), Product.deleteMany({}), Warehouse.deleteMany({}),
    Stock.deleteMany({}), Supplier.deleteMany({}), PurchaseOrder.deleteMany({}),
    SalesOrder.deleteMany({}), StockMovement.deleteMany({}),
  ]);

  // --- Users ---
  const passwordHash = await bcrypt.hash('Demo@1234', 10);
  await User.create([
    { name: 'Admin User', email: 'admin@inventory.app', passwordHash, role: 'admin' },
    { name: 'Manager User', email: 'manager@inventory.app', passwordHash, role: 'manager' },
    { name: 'Staff User', email: 'staff@inventory.app', passwordHash, role: 'staff' },
  ]);
  console.log('[seed] Users created (admin/manager/staff, password: Demo@1234).');

  // --- Warehouses ---
  const warehouses = await Warehouse.create([
    { name: 'Main Warehouse - Dubai', address: 'Jebel Ali Free Zone, Dubai, UAE', contactPerson: 'Omar Haddad', contactPhone: '+971-4-555-0100' },
    { name: 'Secondary Warehouse - Abu Dhabi', address: 'Mussafah Industrial Area, Abu Dhabi, UAE', contactPerson: 'Layla Saeed', contactPhone: '+971-2-555-0200' },
  ]);
  const [whMain, whSecondary] = warehouses;

  // --- Categories ---
  await Category.create(CATEGORIES);

  // --- Products ---
  const productDocs = [];
  for (const [category, cfg] of Object.entries(PRODUCT_POOL)) {
    cfg.names.forEach((name, idx) => {
      const cost = Math.round(rand(...cfg.costRange) * 100) / 100;
      const selling = Math.round(cost * rand(...cfg.margin) * 100) / 100;
      const isFurniture = category === 'Furniture';
      productDocs.push({
        sku: `${cfg.prefix}-${1001 + idx}`,
        name,
        category,
        unit: cfg.unit,
        costPrice: cost,
        sellingPrice: selling,
        reorderPoint: isFurniture ? randInt(3, 12) : randInt(15, 40),
        reorderQty: isFurniture ? randInt(10, 40) : randInt(60, 200),
        isActive: true,
        _demand: rand(...cfg.demand), // transient, used for simulation
      });
    });
  }
  const products = await Product.insertMany(productDocs.map(({ _demand, ...p }) => p));
  const demandById = new Map(products.map((p, i) => [String(p._id), productDocs[i]._demand]));
  console.log(`[seed] ${products.length} products created across ${CATEGORIES.length} categories.`);

  // --- Suppliers ---
  const supplierDocs = SUPPLIER_NAMES.slice(0, 9).map((name, i) => {
    const supplied = sample(products, randInt(6, 12)).map((p) => p._id);
    return {
      name,
      contactEmail: `sales@${name.toLowerCase().replace(/[^a-z]+/g, '')}.ae`,
      contactPhone: `+971-${randInt(2, 9)}-555-0${randInt(100, 999)}`,
      leadTimeDays: randInt(3, 21),
      productsSupplied: supplied,
    };
  });
  const suppliers = await Supplier.insertMany(supplierDocs);
  console.log(`[seed] ${suppliers.length} suppliers created.`);

  // --- Ledger simulation (drives stock, forecasting, anomalies, reports) ---
  console.log('[seed] Simulating 90 days of stock movements...');
  const movements = [];
  const stockRows = [];

  const emit = (productId, warehouseId, type, qty, reason, refType, day) => {
    movements.push({
      _id: new ObjectId(),
      productId,
      warehouseId,
      type,
      qty,
      reason,
      refType,
      refId: null,
      createdAt: daysAgo(day),
    });
  };

  const anomalyProducts = new Set(sample(products, 4).map((p) => String(p._id)));

  for (const product of products) {
    const base = demandById.get(String(product._id));
    const trend = rand(-0.008, 0.03);
    const weeklyAmp = base * rand(0.1, 0.4);

    // Simulate daily demand in the main warehouse (oldest -> newest).
    let totalOut = 0;
    const dailyOut = [];
    for (let d = HORIZON - 1; d >= 0; d--) {
      const dayIndex = HORIZON - 1 - d;
      const seasonal = weeklyAmp * Math.sin((2 * Math.PI * dayIndex) / 7);
      const expected = Math.max(0, base + trend * dayIndex + seasonal);
      let qty = Math.max(0, Math.round(expected + (Math.random() - 0.5) * expected * 1.4));
      dailyOut.push({ day: d, qty });
      totalOut += qty;
    }

    // Restock INs mid-horizon (simulate historical replenishment).
    const restockIn = [];
    if (chance(0.85)) restockIn.push({ day: randInt(55, 65), qty: Math.round(Math.min(product.reorderQty, totalOut / 2) || 10) });
    if (chance(0.6)) restockIn.push({ day: randInt(20, 32), qty: Math.round(Math.min(product.reorderQty, totalOut / 2) || 10) });
    const totalRestock = restockIn.reduce((s, r) => s + r.qty, 0);

    // A few manual adjustments (some are anomalies).
    const adjustments = [];
    if (chance(0.25)) adjustments.push({ day: randInt(5, 80), qty: -randInt(1, 4), reason: pick(['damaged', 'lost', 'correction']) });
    if (anomalyProducts.has(String(product._id))) {
      const spike = -Math.max(8, Math.round(base * 6 + 10));
      adjustments.push({ day: randInt(2, 9), qty: spike, reason: 'correction', anomaly: true });
    }
    const totalAdjust = adjustments.reduce((s, a) => s + a.qty, 0);

    // Choose ending stock so a realistic subset falls below reorder point.
    const roll = Math.random();
    let endTarget;
    if (roll < 0.28) endTarget = Math.round(product.reorderPoint * rand(0.1, 0.8)); // low / needs reorder
    else if (roll < 0.62) endTarget = Math.round(product.reorderPoint * rand(1.1, 2)); // healthy
    else endTarget = Math.round(product.reorderPoint * rand(2, 4)); // well stocked

    const opening = Math.max(0, endTarget + totalOut - totalRestock - totalAdjust);

    // Emit movements.
    emit(product._id, whMain._id, 'IN', opening, 'Opening balance', 'SEED', HORIZON);
    for (const r of restockIn) emit(product._id, whMain._id, 'IN', r.qty, 'Replenishment', 'PO', r.day);
    for (const o of dailyOut) if (o.qty > 0) emit(product._id, whMain._id, 'OUT', -o.qty, 'Sale', 'SO', o.day);
    for (const a of adjustments) {
      emit(product._id, whMain._id, 'ADJUST', a.qty, a.anomaly ? `${a.reason} (large variance)` : a.reason, 'ADJUSTMENT', a.day);
    }

    const finalMain = Math.max(0, opening + totalRestock - totalOut + totalAdjust);
    stockRows.push({
      productId: product._id,
      warehouseId: whMain._id,
      quantity: finalMain,
      lastCountedAt: chance(0.4) ? daysAgo(randInt(1, 20)) : null,
    });

    // Secondary warehouse: lighter activity.
    const secOpening = Math.round(product.reorderPoint * rand(0.5, 2.5));
    emit(product._id, whSecondary._id, 'IN', secOpening, 'Opening balance', 'SEED', HORIZON);
    let secOut = 0;
    const secDays = randInt(3, 10);
    for (let k = 0; k < secDays; k++) {
      const q = randInt(1, Math.max(1, Math.round(base + 1)));
      const day = randInt(1, HORIZON - 1);
      if (secOut + q < secOpening) {
        emit(product._id, whSecondary._id, 'OUT', -q, 'Sale', 'SO', day);
        secOut += q;
      }
    }
    stockRows.push({
      productId: product._id,
      warehouseId: whSecondary._id,
      quantity: Math.max(0, secOpening - secOut),
      lastCountedAt: null,
    });
  }

  await StockMovement.collection.insertMany(movements);
  await Stock.insertMany(stockRows);
  console.log(`[seed] ${movements.length} stock movements + ${stockRows.length} stock records created.`);

  // --- Purchase Orders (representative records, mixed statuses over 3 months) ---
  const poDocs = [];
  for (let i = 0; i < 24; i++) {
    const supplier = pick(suppliers);
    const supplied = supplier.productsSupplied.length ? supplier.productsSupplied : products.map((p) => p._id);
    const itemProducts = sample(supplied, randInt(1, 4));
    const items = itemProducts.map((pid) => {
      const product = products.find((p) => String(p._id) === String(pid));
      const qty = randInt(20, 150);
      const status = pick(PO_STATUSES);
      return {
        productId: new ObjectId(pid),
        qty,
        unitCost: product ? product.costPrice : randInt(5, 100),
        receivedQty: 0,
      };
    });
    const status = pick(PO_STATUSES);
    if (status === 'Received' || status === 'Closed') items.forEach((it) => (it.receivedQty = it.qty));
    else if (status === 'Partially Received') items.forEach((it) => (it.receivedQty = Math.floor(it.qty / 2)));

    const createdDay = randInt(1, HORIZON);
    poDocs.push({
      _id: new ObjectId(),
      poNumber: `PO-${String(i + 1).padStart(5, '0')}`,
      supplierId: supplier._id,
      warehouseId: pick(warehouses)._id,
      status,
      items,
      expectedDate: daysAgo(createdDay - randInt(3, 21)),
      createdAt: daysAgo(createdDay),
      updatedAt: daysAgo(Math.max(0, createdDay - randInt(1, 10))),
    });
  }
  await PurchaseOrder.collection.insertMany(poDocs);
  console.log(`[seed] ${poDocs.length} purchase orders created.`);

  // --- Sales Orders (representative records, mostly fulfilled) ---
  const soDocs = [];
  for (let i = 0; i < 72; i++) {
    const itemProducts = sample(products, randInt(1, 5));
    const items = itemProducts.map((p) => ({
      productId: p._id,
      qty: randInt(1, 20),
      unitPrice: p.sellingPrice,
    }));
    const status = chance(0.7) ? 'Fulfilled' : pick(SO_STATUSES);
    const createdDay = randInt(1, HORIZON);
    soDocs.push({
      _id: new ObjectId(),
      soNumber: `SO-${String(i + 1).padStart(5, '0')}`,
      customerName: pick(CUSTOMERS),
      warehouseId: pick(warehouses)._id,
      status,
      items,
      createdAt: daysAgo(createdDay),
      updatedAt: daysAgo(Math.max(0, createdDay - randInt(0, 5))),
    });
  }
  await SalesOrder.collection.insertMany(soDocs);
  console.log(`[seed] ${soDocs.length} sales orders created.`);

  console.log('\n[seed] Done! Demo login (all password: Demo@1234):');
  console.log('       admin@inventory.app   / manager@inventory.app   / staff@inventory.app');

  await disconnectDB();
  process.exit(0);
}

run().catch(async (err) => {
  console.error('[seed] Failed:', err);
  try { await disconnectDB(); } catch {}
  process.exit(1);
});
