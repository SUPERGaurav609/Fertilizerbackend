import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: String, required: true }, // YYYY-MM-DD
    checkInTime: { type: Date, default: Date.now },
    checkOutTime: { type: Date },
    location: { type: String, default: 'Field Visit' },
    checkInLat: { type: Number },
    checkInLng: { type: Number },
    startMeterReading: { type: Number, min: 0 },
    startMeterPhoto: { type: String, default: '' },
    checkOutLocation: { type: String, default: '' },
    checkOutLat: { type: Number },
    checkOutLng: { type: Number },
    endMeterReading: { type: Number, min: 0 },
    endMeterPhoto: { type: String, default: '' },
    distanceKm: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['Present', 'Half Day', 'Field Tour'], default: 'Present' },
  },
  { timestamps: true }
);

attendanceSchema.index({ user: 1, date: 1 }, { unique: true });

export default mongoose.model('Attendance', attendanceSchema);
