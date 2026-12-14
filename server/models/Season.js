import mongoose from 'mongoose';

const seasonSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Season name is required'],
    trim: true,
  },
  league: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'League',
    required: [true, 'League is required'],
  },
  year: {
    type: Number,
    required: [true, 'Year is required'],
    min: 1900,
    max: 2200,
  },
  startDate: {
    type: Date,
  },
  endDate: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['upcoming', 'active', 'completed'],
    default: 'upcoming',
  },
  // Preseason signup window: when true, teams may form (and players may join
  // them) while the season is still `upcoming`. The deadline is enforced
  // server-side — team creation and new join requests are rejected after it.
  registrationOpen: {
    type: Boolean,
    default: false,
  },
  registrationDeadline: {
    type: Date,
    default: null,
  },
  // Dates the commissioner has published as on-the-table game days. Players
  // mark their own yes/no per date in PlayerAvailability; team-level
  // availability is derived (≥3 effective yes; Saturdays count silence as yes).
  candidateDates: {
    type: [Date],
    default: [],
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

seasonSchema.index({ league: 1, name: 1 }, { unique: true });

seasonSchema.methods.toPublicJSON = function toPublicJSON() {
  const league = this.league && typeof this.league === 'object' && this.league.toPublicJSON
    ? this.league.toPublicJSON()
    : this.league;
  return {
    id: this.id,
    name: this.name,
    league,
    year: this.year,
    startDate: this.startDate,
    endDate: this.endDate,
    status: this.status,
    registrationOpen: !!this.registrationOpen,
    registrationDeadline: this.registrationDeadline || null,
    candidateDates: this.candidateDates || [],
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Season', seasonSchema);
