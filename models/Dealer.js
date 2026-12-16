import mongoose from 'mongoose';

const dealerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    firmName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    gstNumber: { type: String, default: '' },
    address: { type: String, default: '' },
    region: { type: String, default: 'Central Zone' },
    assignedSalesPerson: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    pendingDues: { type: Number, default: 0, min: 0 },
    creditLimit: { type: Number, default: 200000 },
    lastPaymentDate: { type: Date },
    paymentHistory: [
      {
        amount: Number,
        mode: { type: String, enum: ['NEFT/RTGS', 'UPI', 'Cheque', 'Cash'], default: 'NEFT/RTGS' },
        reference: String,
        note: String,
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        recordedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model('Dealer', dealerSchema);
