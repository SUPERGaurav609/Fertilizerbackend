import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  productName: { type: String, required: true },
  sku: { type: String, default: '' },
  unit: { type: String, default: '50 Kg Bag' },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  gstPercent: { type: Number, default: 5 },
  lineTotal: { type: Number, required: true, min: 0 },
});

const dispatchSlipSchema = new mongoose.Schema({
  slipNumber: { type: String, required: true },
  vehicleNumber: { type: String, required: true },
  driverName: { type: String, required: true },
  driverPhone: { type: String, default: '' },
  batchNumber: { type: String, default: '' },
  itemsSummary: { type: String, required: true },
  dispatchedQty: { type: Number, required: true, min: 1 },
  remarks: { type: String, default: '' },
  dispatchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  dispatchedAt: { type: Date, default: Date.now },
});

const editHistorySchema = new mongoose.Schema({
  editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  editedByName: String,
  editedByRole: { type: String, enum: ['rm', 'agm'] },
  summary: String,
  editedAt: { type: Date, default: Date.now },
});

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    dealer: { type: mongoose.Schema.Types.ObjectId, ref: 'Dealer', required: true },
    salesPerson: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    region: { type: String, default: 'Central Zone' },
    items: [orderItemSchema],
    subtotal: { type: Number, required: true, default: 0 },
    gstAmount: { type: Number, required: true, default: 0 },
    totalAmount: { type: Number, required: true, default: 0 },
    notes: { type: String, default: '' },
    deliveryAddress: { type: String, default: '' },
    status: {
      type: String,
      enum: [
        'pending_rm',
        'forwarded_agm',
        'pending_accountant',
        'dues_hold',
        'accepted_invoiced',
        'partially_dispatched',
        'dispatched',
        'rejected',
      ],
      default: 'pending_rm',
    },
    rejectionReason: { type: String, default: '' },
    rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejectedByRole: { type: String, default: '' },
    rmReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rmReviewedAt: { type: Date },
    rmRemarks: { type: String, default: '' },
    agmReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    agmReviewedAt: { type: Date },
    agmRemarks: { type: String, default: '' },
    duesPrompt: {
      flagged: { type: Boolean, default: false },
      pendingAmountAtCheck: { type: Number, default: 0 },
      message: { type: String, default: '' },
      raisedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      raisedAt: { type: Date },
      clearedAt: { type: Date },
    },
    invoiceNumber: { type: String, default: '' },
    invoicedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    invoicedAt: { type: Date },
    dispatchSlips: [dispatchSlipSchema],
    editHistory: [editHistorySchema],
  },
  { timestamps: true }
);

export default mongoose.model('Order', orderSchema);
