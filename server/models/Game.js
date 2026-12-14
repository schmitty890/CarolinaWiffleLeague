import mongoose from 'mongoose';

const STATUSES = ['scheduled', 'in_progress', 'final', 'postponed', 'cancelled'];

const gameSchema = new mongoose.Schema({
  season: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Season',
    required: [true, 'Season is required'],
  },
  awayTeam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: [true, 'Away team is required'],
  },
  homeTeam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: [true, 'Home team is required'],
  },
  date: {
    type: Date,
    required: [true, 'Game date is required'],
  },
  location: {
    type: String,
    trim: true,
    default: '',
  },
  status: {
    type: String,
    enum: STATUSES,
    default: 'scheduled',
  },
  awayScore: {
    type: Number,
    default: 0,
    min: 0,
  },
  homeScore: {
    type: Number,
    default: 0,
    min: 0,
  },
  notes: {
    type: String,
    trim: true,
    default: '',
  },
  // Free-form text shown on the schedule + game-detail when a game is
  // postponed or cancelled (e.g., "rain", "field unsafe"). Empty string for
  // games still on track.
  postponedReason: {
    type: String,
    trim: true,
    default: '',
  },
  liveState: {
    inning: {
      type: Number, min: 1, default: 1,
    },
    half: { type: String, enum: ['top', 'middle', 'bottom', 'end'], default: 'top' },
    outs: {
      type: Number, min: 0, max: 2, default: 0,
    },
    bases: {
      first: { type: Boolean, default: false },
      second: { type: Boolean, default: false },
      third: { type: Boolean, default: false },
    },
    // Runs scored by the currently-batting team in the current half-inning.
    // Drives the 6-run mercy cap in innings 1 and 2. Resets on every half flip.
    halfRuns: { type: Number, min: 0, default: 0 },
  },
  lineups: {
    home: [{
      player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      order: { type: Number, required: true, min: 1 },
      status: { type: String, enum: ['active', 'left'], default: 'active' },
    }],
    away: [{
      player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      order: { type: Number, required: true, min: 1 },
      status: { type: String, enum: ['active', 'left'], default: 'active' },
    }],
    homeStartingPitcher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    awayStartingPitcher: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  // Non-pitcher fielders for each side. The pitcher is tracked separately on
  // lineups.${side}StartingPitcher; this array holds the other 1–2 fielders.
  // Position is a constrained enum: max 3 fielders per Rulebook §5, and
  // wiffle-specific outfield split (LF / RF) covers the typical alignments.
  fielding: {
    home: [{
      player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      position: { type: String, enum: ['LF', 'RF'], required: true },
      _id: false,
    }],
    away: [{
      player: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      position: { type: String, enum: ['LF', 'RF'], required: true },
      _id: false,
    }],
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

gameSchema.index({ season: 1, date: 1 });

function populatedOrId(ref) {
  if (ref && typeof ref === 'object' && ref.toPublicJSON) return ref.toPublicJSON();
  return ref;
}

function lineupSlotJSON(slot) {
  if (!slot) return null;
  const player = slot.player && typeof slot.player === 'object' && slot.player.toPublicSummaryJSON
    ? slot.player.toPublicSummaryJSON()
    : slot.player;
  return { player, order: slot.order, status: slot.status || 'active' };
}

function pitcherJSON(p) {
  if (!p) return null;
  if (typeof p === 'object' && p.toPublicSummaryJSON) return p.toPublicSummaryJSON();
  return p;
}

function fieldingSlotJSON(slot) {
  if (!slot) return null;
  const player = slot.player && typeof slot.player === 'object' && slot.player.toPublicSummaryJSON
    ? slot.player.toPublicSummaryJSON()
    : slot.player;
  return { player, position: slot.position || '' };
}

gameSchema.methods.toPublicJSON = function toPublicJSON() {
  const ls = this.liveState;
  // Emit liveState whenever it's set, regardless of status. Consumers that
  // only want to show a live badge during play should gate on status
  // themselves (see GameDetail); the scorekeep view needs the honest final
  // inning/half even after status flips to 'final'.
  const liveState = ls
    ? {
      inning: ls.inning,
      half: ls.half,
      outs: ls.outs,
      bases: {
        first: !!ls.bases?.first,
        second: !!ls.bases?.second,
        third: !!ls.bases?.third,
      },
      halfRuns: ls.halfRuns || 0,
    }
    : undefined;
  const lu = this.lineups || {};
  const lineups = {
    home: (lu.home || []).map(lineupSlotJSON).filter(Boolean),
    away: (lu.away || []).map(lineupSlotJSON).filter(Boolean),
    homeStartingPitcher: pitcherJSON(lu.homeStartingPitcher),
    awayStartingPitcher: pitcherJSON(lu.awayStartingPitcher),
  };
  const fl = this.fielding || {};
  const fielding = {
    home: (fl.home || []).map(fieldingSlotJSON).filter(Boolean),
    away: (fl.away || []).map(fieldingSlotJSON).filter(Boolean),
  };
  return {
    id: this.id,
    season: populatedOrId(this.season),
    awayTeam: populatedOrId(this.awayTeam),
    homeTeam: populatedOrId(this.homeTeam),
    date: this.date,
    location: this.location,
    status: this.status,
    awayScore: this.awayScore,
    homeScore: this.homeScore,
    notes: this.notes,
    postponedReason: this.postponedReason || '',
    liveState,
    lineups,
    fielding,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('Game', gameSchema);
