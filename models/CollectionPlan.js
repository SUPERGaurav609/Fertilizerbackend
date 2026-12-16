import mongoose from 'mongoose';

const collectionPlanSchema = new mongoose.Schema(
  {
    planDate: { type: String, required: true }, // YYYY-MM-DD
    salesPerson: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    dealer: { type: mongoose.Schema.Types.ObjectId, ref: 'Dealer', required: true },
    plannedAmount: { type: Number, required: true, min: 0 },
    expectedMode: {
      type: String,
      enum: ['NEFT/RTGS', 'UPI', 'Cheque', 'Cash'],
      default: 'NEFT/RTGS',
    },
    salesRemarks: { type: String, default: '' },
    status: {
      type: String,
      enum: ['Pending Verification', 'Verified', 'Partial Collected', 'Not Collected'],
      default: 'Pending Verification',
    },
    actualCollectedAmount: { type: Number, default: 0, min: 0 },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rmRemarks: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('CollectionPlan', collectionPlanSchema);
