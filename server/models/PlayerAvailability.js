import mongoose from 'mongoose';

const playerAvailabilitySchema = new mongoose.Schema({
  player: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  date: {
    type: Date,
    required: true,
  },
  available: {
    type: Boolean,
    required: true,
  },
  respondedAt: {
    type: Date,
    default: Date.now,
  },
});

// One row per (player, date) — toggling is upsert/update; clearing the row
// reverts that player+date to the day's default (yes for Sat, no otherwise).
playerAvailabilitySchema.index({ player: 1, date: 1 }, { unique: true });

// Normalize date to local-midnight so two clients submitting "May 2" don't
// produce two distinct timestamps that fail the unique index.
playerAvailabilitySchema.pre('save', function preSave() {
  if (this.date) {
    const d = new Date(this.date);
    d.setHours(0, 0, 0, 0);
    this.date = d;
  }
});

playerAvailabilitySchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this.id,
    player: this.player,
    date: this.date,
    available: this.available,
    respondedAt: this.respondedAt,
  };
};

export default mongoose.model('PlayerAvailability', playerAvailabilitySchema);
