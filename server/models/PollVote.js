import mongoose from 'mongoose';

const pollVoteSchema = new mongoose.Schema({
  poll: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Poll',
    required: true,
    index: true,
  },
  voter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  optionId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// One vote per user per poll. Enforces the no-revote rule at the DB layer.
pollVoteSchema.index({ poll: 1, voter: 1 }, { unique: true });

export default mongoose.model('PollVote', pollVoteSchema);
