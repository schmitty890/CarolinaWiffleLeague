import mongoose from 'mongoose';

// Records a single in-game lineup change: someone joined, left, or was
// swapped in for another player. Pre-game lineup setup does NOT write rows
// here — see the gates in routes/games.js where we only create on
// `game.status === 'in_progress'`.

const substitutionSchema = new mongoose.Schema({
  game: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Game',
    required: true,
    index: true,
  },
  type: {
    type: String,
    enum: ['in', 'out', 'swap'],
    required: true,
  },
  // Set on 'in' (the late arrival) and 'swap' (the new player).
  playerIn: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  // Set on 'out' (the leaver) and 'swap' (the player being replaced).
  playerOut: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  side: {
    type: String,
    enum: ['home', 'away'],
    required: true,
  },
  inning: {
    type: Number,
    required: true,
    min: 1,
  },
  half: {
    type: String,
    enum: ['top', 'middle', 'bottom', 'end'],
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

substitutionSchema.methods.toPublicJSON = function toPublicJSON() {
  const inSummary = this.playerIn && typeof this.playerIn === 'object' && this.playerIn.toPublicSummaryJSON
    ? this.playerIn.toPublicSummaryJSON()
    : this.playerIn;
  const outSummary = this.playerOut && typeof this.playerOut === 'object' && this.playerOut.toPublicSummaryJSON
    ? this.playerOut.toPublicSummaryJSON()
    : this.playerOut;
  return {
    id: this.id,
    game: this.game,
    type: this.type,
    playerIn: inSummary,
    playerOut: outSummary,
    side: this.side,
    inning: this.inning,
    half: this.half,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Substitution', substitutionSchema);
