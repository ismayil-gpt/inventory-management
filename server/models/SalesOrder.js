import mongoose from 'mongoose';

export const SO_STATUSES = ['Draft', 'Confirmed', 'Fulfilled', 'Cancelled'];

const soItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const salesOrderSchema = new mongoose.Schema(
  {
    soNumber: { type: String, required: true, unique: true },
    customerName: { type: String, required: true, trim: true },
    warehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    status: { type: String, enum: SO_STATUSES, default: 'Draft' },
    items: [soItemSchema],
  },
  { timestamps: true }
);

salesOrderSchema.virtual('total').get(function () {
  return this.items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
});

salesOrderSchema.set('toJSON', { virtuals: true });
salesOrderSchema.set('toObject', { virtuals: true });

export default mongoose.model('SalesOrder', salesOrderSchema);
