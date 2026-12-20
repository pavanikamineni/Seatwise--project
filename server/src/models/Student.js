import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    rollNo: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    branch: { type: String, required: true, uppercase: true, trim: true },
    semester: { type: Number, required: true, min: 1, max: 10 },
    email: { type: String, trim: true, lowercase: true },
    // subjects the student is registered for (regular + backlog)
    subjects: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Subject' }],
  },
  { timestamps: true }
);

studentSchema.index({ subjects: 1 });

export default mongoose.model('Student', studentSchema);
