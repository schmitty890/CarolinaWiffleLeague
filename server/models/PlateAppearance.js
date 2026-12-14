import mongoose from 'mongoose';

export const OUTCOMES = [
  'single',
  'double',
  'triple',
  'home_run',
  'walk',
  'hit_by_pitch',
  'strikeout',
  'out',
  'sacrifice_fly',
  'fielders_choice',
];

const plateAppearanceSchema = new mongoose.Schema({
  game: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Game',
    required: true,
    index: true,
  },
  inning: {
    type: Number, min: 1, required: true,
  },
  half: { type: String, enum: ['top', 'bottom'], required: true },
  sequence: { type: Number, required: true },
  batter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  pitcher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  outcome: { type: String, enum: OUTCOMES, required: true },
  basesReached: {
    type: Number, min: 0, max: 4, default: 0,
  },
  rbi: { type: Number, min: 0, default: 0 },
  runsScored: { type: Number, min: 0, default: 0 },
  finalCount: {
    balls: {
      type: Number, min: 0, max: 4, default: 0,
    },
    strikes: {
      type: Number, min: 0, max: 3, default: 0,
    },
  },
  notes: { type: String, trim: true, default: '' },
  isActive: { type: Boolean, default: true },
  // Optional per-runner advancement overrides. Empty array = use the state
  // machine's default advancement rules. Non-empty = explicit from-base to
  // destination (including 'out' for runners thrown out on the basepaths).
  runnerMoves: {
    type: [{
      from: { type: String, enum: ['first', 'second', 'third'], required: true },
      to: { type: String, enum: ['first', 'second', 'third', 'home', 'out'], required: true },
      _id: false,
    }],
    default: [],
  },
}, { timestamps: true });

plateAppearanceSchema.index({ game: 1, sequence: 1 });

function populatedOrId(ref) {
  if (ref && typeof ref === 'object' && ref.toPublicSummaryJSON) return ref.toPublicSummaryJSON();
  return ref;
}

plateAppearanceSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this.id,
    game: this.game,
    inning: this.inning,
    half: this.half,
    sequence: this.sequence,
    batter: populatedOrId(this.batter),
    pitcher: populatedOrId(this.pitcher),
    outcome: this.outcome,
    basesReached: this.basesReached,
    rbi: this.rbi,
    runsScored: this.runsScored,
    finalCount: {
      balls: this.finalCount?.balls ?? 0,
      strikes: this.finalCount?.strikes ?? 0,
    },
    notes: this.notes,
    isActive: this.isActive,
    runnerMoves: (this.runnerMoves || []).map((m) => ({ from: m.from, to: m.to })),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model('PlateAppearance', plateAppearanceSchema);
