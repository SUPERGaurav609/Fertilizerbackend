import mongoose from 'mongoose';

// Phase 1: Basic product/material visibility only (full inventory module scoped for later)
const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, trim: true },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductCategory',
      required: true,
    },
    unit: { type: String, default: '50 Kg Bag' },
    unitPrice: { type: Number, required: true, min: 0 },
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
