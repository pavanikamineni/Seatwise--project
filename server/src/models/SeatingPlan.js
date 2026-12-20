import mongoose from 'mongoose';

// One plan per exam slot (date + start time). All exams in the slot share the halls,
// which is exactly why branch separation matters.
const seatingPlanSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    exams: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Exam' }],
    halls: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Hall' }],
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    totalStudents: { type: Number, default: 0 },
    unallocated: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Student' }],
    warnings: [String],
    generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedAt: Date,
  },
  { timestamps: true }
);

seatingPlanSchema.index({ date: 1, startTime: 1 }, { unique: true });

export default mongoose.model('SeatingPlan', seatingPlanSchema);
