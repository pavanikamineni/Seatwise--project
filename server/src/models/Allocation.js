import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema(
  {
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'SeatingPlan', required: true },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    hall: { type: mongoose.Schema.Types.ObjectId, ref: 'Hall', required: true },
    row: { type: Number, required: true }, // 0-based
    col: { type: Number, required: true }, // 0-based
    seatLabel: { type: String, required: true }, // e.g. "B4"
    branch: { type: String, required: true }, // denormalised for fast adjacency checks
  },
  { timestamps: true }
);

allocationSchema.index({ plan: 1, hall: 1, row: 1, col: 1 }, { unique: true });
allocationSchema.index({ plan: 1, student: 1 }, { unique: true });
allocationSchema.index({ student: 1 });

export default mongoose.model('Allocation', allocationSchema);
