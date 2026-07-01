import mongoose from 'mongoose';

export const MOVEMENT_TYPES = ['IN', 'OUT', 'ADJUST', 'TRANSFER'];

// Immutable audit ledger of every stock change.
const stockMovementSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    qty: { type: Number, required: true }, // signed: positive = in, negative = out
    reason: { type: String, default: '' },
    refType: { type: String, default: '' }, // 'PO' | 'SO' | 'ADJUSTMENT' | 'TRANSFER' | 'SEED'
    refId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

stockMovementSchema.index({ productId: 1, createdAt: -1 });
stockMovementSchema.index({ warehouseId: 1, createdAt: -1 });

export default mongoose.model('StockMovement', stockMovementSchema);
