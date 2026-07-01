import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' },
    leadTimeDays: { type: Number, default: 7, min: 0 },
    productsSupplied: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
  },
  { timestamps: true }
);

export default mongoose.model('Supplier', supplierSchema);
