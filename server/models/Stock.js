import mongoose from 'mongoose';

// Stock level of one product in one warehouse.
const stockSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    quantity: { type: Number, default: 0, min: 0 },
    lastCountedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

stockSchema.index({ productId: 1, warehouseId: 1 }, { unique: true });

export default mongoose.model('Stock', stockSchema);
