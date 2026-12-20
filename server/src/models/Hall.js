import mongoose from 'mongoose';

const hallSchema = new mongoose.Schema(
  {
    floor: { type: mongoose.Schema.Types.ObjectId, ref: 'Floor', required: true },
    building: { type: mongoose.Schema.Types.ObjectId, ref: 'Building', required: true },
    name: { type: String, required: true, trim: true },
    rows: { type: Number, required: true, min: 1, max: 50 },
    cols: { type: Number, required: true, min: 1, max: 50 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

hallSchema.virtual('capacity').get(function () {
  return this.rows * this.cols;
});

hallSchema.index({ building: 1, name: 1 }, { unique: true });

export default mongoose.model('Hall', hallSchema);
