import mongoose from 'mongoose';

export const PO_STATUSES = ['Draft', 'Sent', 'Partially Received', 'Received', 'Closed'];

const poItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    receivedQty: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: { type: String, required: true, unique: true },
    supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true },
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    status: { type: String, enum: PO_STATUSES, default: 'Draft' },
    items: [poItemSchema],
    expectedDate: { type: Date, default: null },
  },
  { timestamps: true }
);

purchaseOrderSchema.virtual('total').get(function () {
  return this.items.reduce((sum, i) => sum + i.qty * i.unitCost, 0);
});

purchaseOrderSchema.set('toJSON', { virtuals: true });
purchaseOrderSchema.set('toObject', { virtuals: true });

export default mongoose.model('PurchaseOrder', purchaseOrderSchema);
