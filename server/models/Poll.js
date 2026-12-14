import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema({
  label: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200,
  },
  votes: {
    type: Number,
    default: 0,
    min: 0,
  },
});

const pollSchema = new mongoose.Schema({
  question: {
    type: String,
    required: [true, 'Question is required'],
    trim: true,
    maxlength: 500,
  },
  options: {
    type: [optionSchema],
    validate: [(arr) => arr.length >= 2 && arr.length <= 6, 'Polls need 2–6 options'],
  },
  // Cached total — kept in sync via PollVote creation. Source of truth is
  // PollVote aggregation if these ever drift.
  totalVotes: {
    type: Number,
    default: 0,
    min: 0,
  },
  isOpen: {
    type: Boolean,
    default: true,
    index: true,
  },
  // Optional auto-close timestamp. If set and now >= closesAt, treated as closed
  // for display + voting (server enforces).
  closesAt: {
    type: Date,
    default: null,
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

pollSchema.virtual('isEffectivelyOpen').get(function isEffectivelyOpen() {
  if (!this.isOpen) return false;
  if (this.closesAt && new Date() >= this.closesAt) return false;
  return true;
});

// Public shape. `revealResults` controls whether per-option vote counts are
// emitted. Caller decides (e.g., team-member who hasn't voted = false; voted
// or non-voter / closed poll = true).
pollSchema.methods.toPublicJSON = function toPublicJSON({ revealResults = false } = {}) {
  return {
    id: this.id,
    question: this.question,
    options: this.options.map((o) => ({
      id: o.id,
      label: o.label,
      votes: revealResults ? o.votes : null,
    })),
    totalVotes: revealResults ? this.totalVotes : null,
    isOpen: this.isEffectivelyOpen,
    closesAt: this.closesAt,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Poll', pollSchema);
