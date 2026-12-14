import mongoose from 'mongoose';

// Phase 1: Basic product/material visibility + Distributor Price List 2026-27 fields
const productSchema = new mongoose.Schema(
  {
    srNo: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, trim: true },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductCategory',
      required: true,
    },
    packType: { type: String, default: 'Bag' }, // Case/Bag/Drum/Pouch
    outerBag: { type: String, default: '' }, // e.g., 1Kgx25
    unit: { type: String, default: '1Kgx25' },
    unitPrice: { type: Number, required: true, min: 0 }, // Without GST rate
    includeGst: { type: String, default: '' }, // Include GST (e.g. "55" or "300 (12)")
    mrp: { type: String, default: '' }, // MRP/Unit (e.g. "199" or "105/Drop")
    gstPercent: { type: Number, default: 5 },
    availabilityStatus: {
      type: String,
      enum: ['Available', 'Low Stock', 'Out of Stock'],
      default: 'Available',
    },
    materialNote: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Product', productSchema);
