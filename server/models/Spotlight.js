import mongoose from 'mongoose';

const spotlightSchema = new mongoose.Schema({
  player: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  blurb: {
    type: String,
    required: [true, 'Blurb is required'],
    trim: true,
    maxlength: 500,
  },
  weekStarting: {
    type: Date,
    default: Date.now,
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

spotlightSchema.index({ isActive: 1, createdAt: -1 });

spotlightSchema.methods.toPublicJSON = function toPublicJSON() {
  const player = this.player && typeof this.player === 'object' && this.player.toPublicSummaryJSON
    ? this.player.toPublicSummaryJSON()
    : this.player;
  return {
    id: this.id,
    player,
    blurb: this.blurb,
    weekStarting: this.weekStarting,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Spotlight', spotlightSchema);
