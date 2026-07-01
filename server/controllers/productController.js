import Product from '../models/Product.js';
import Stock from '../models/Stock.js';
import { asyncHandler } from '../middleware/error.js';

// GET /api/products?search=&category=&status=&page=&limit=
export const listProducts = asyncHandler(async (req, res) => {
  const { search = '', category = '', status = '', page = 1, limit = 20 } = req.query;
  const filter = {};

  if (search) {
    const rx = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: rx }, { sku: rx }, { category: rx }];
  }
  if (category) filter.category = category;
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const perPage = Math.min(200, Math.max(1, parseInt(limit, 10) || 20));

  const [items, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip((pageNum - 1) * perPage).limit(perPage),
    Product.countDocuments(filter),
  ]);

  // Attach total on-hand quantity across warehouses for each product.
  const ids = items.map((p) => p._id);
  const stockAgg = await Stock.aggregate([
    { $match: { productId: { $in: ids } } },
    { $group: { _id: '$productId', qty: { $sum: '$quantity' } } },
  ]);
  const qtyMap = Object.fromEntries(stockAgg.map((s) => [String(s._id), s.qty]));

  const data = items.map((p) => ({ ...p.toJSON(), totalStock: qtyMap[String(p._id)] || 0 }));

  res.json({ data, total, page: pageNum, limit: perPage, pages: Math.ceil(total / perPage) });
});

// GET /api/products/:id
export const getProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found.' });

  const stock = await Stock.find({ productId: product._id }).populate('warehouseId', 'name');
  res.json({ ...product.toJSON(), stock });
});

// POST /api/products
export const createProduct = asyncHandler(async (req, res) => {
  const product = await Product.create(req.body);
  res.status(201).json(product);
});

// PUT /api/products/:id
export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json(product);
});

// DELETE /api/products/:id
export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  await Stock.deleteMany({ productId: product._id });
  res.json({ message: 'Product deleted.' });
});
