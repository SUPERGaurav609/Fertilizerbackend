import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    checkInTime: { type: Date, default: Date.now },
    checkOutTime: { type: Date },
    location: { type: String, default: 'Field Visit' },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['Present', 'Half Day', 'Field Tour'], default: 'Present' },
  },
  { timestamps: true }
);

attendanceSchema.index({ user: 1, date: 1 }, { unique: true });

export default mongoose.model('Attendance', attendanceSchema);
