import mongoose from 'mongoose';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const examSchema = new mongoose.Schema(
  {
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    title: { type: String, trim: true }, // e.g. "Mid-Sem I"
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // YYYY-MM-DD
    startTime: { type: String, required: true, match: TIME }, // HH:mm
    endTime: { type: String, required: true, match: TIME },
  },
  { timestamps: true }
);

examSchema.index({ date: 1, startTime: 1 });
examSchema.index({ subject: 1, date: 1 }, { unique: true });

export default mongoose.model('Exam', examSchema);
