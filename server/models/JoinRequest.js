import mongoose from 'mongoose';

const joinRequestSchema = new mongoose.Schema({
  player: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  team: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    required: true,
    index: true,
  },
  message: { type: String, trim: true, default: '' },
  // Who started it: 'player' = the player asked to join (captain/admin
  // decides); 'team' = the captain invited the player (the player decides).
  initiatedBy: {
    type: String,
    enum: ['player', 'team'],
    default: 'player',
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'declined'],
    default: 'pending',
    index: true,
  },
  decidedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  decidedAt: { type: Date, default: null },
}, { timestamps: true });

// One pending request per (player, team) pair.
joinRequestSchema.index(
  { player: 1, team: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } },
);

function summary(ref) {
  if (!ref) return null;
  if (typeof ref === 'object' && ref.toPublicSummaryJSON) return ref.toPublicSummaryJSON();
  if (typeof ref === 'object' && ref.toPublicJSON) return ref.toPublicJSON();
  return ref;
}

joinRequestSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this.id,
    player: summary(this.player),
    team: summary(this.team),
    message: this.message,
    initiatedBy: this.initiatedBy || 'player',
    status: this.status,
    decidedBy: summary(this.decidedBy),
    decidedAt: this.decidedAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model('JoinRequest', joinRequestSchema);
