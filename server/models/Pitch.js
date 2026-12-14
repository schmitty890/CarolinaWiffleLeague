import mongoose from 'mongoose';

export const PITCH_RESULTS = ['ball', 'strike_looking', 'strike_swinging', 'foul', 'in_play'];

const pitchSchema = new mongoose.Schema({
  plateAppearance: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PlateAppearance',
    required: true,
    index: true,
  },
  sequence: { type: Number, required: true },
  result: { type: String, enum: PITCH_RESULTS, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });

pitchSchema.index({ plateAppearance: 1, sequence: 1 });

pitchSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this.id,
    plateAppearance: this.plateAppearance,
    sequence: this.sequence,
    result: this.result,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Pitch', pitchSchema);
