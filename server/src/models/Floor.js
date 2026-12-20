import mongoose from 'mongoose';

const floorSchema = new mongoose.Schema(
  {
    building: { type: mongoose.Schema.Types.ObjectId, ref: 'Building', required: true },
    number: { type: Number, required: true, min: 0 },
    name: { type: String, trim: true },
  },
  { timestamps: true }
);

floorSchema.index({ building: 1, number: 1 }, { unique: true });

export default mongoose.model('Floor', floorSchema);
