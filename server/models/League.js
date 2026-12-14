import mongoose from 'mongoose';

const leagueSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'League name is required'],
    trim: true,
    unique: true,
  },
  description: {
    type: String,
    trim: true,
    default: '',
  },
  tier: {
    type: String,
    enum: ['Inaugural'],
    default: 'Inaugural',
  },
  establishedYear: {
    type: Number,
    min: 1900,
    max: 2200,
  },
  commissioner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  discordUrl: {
    type: String,
    trim: true,
    default: '',
  },
  discordWebhookUrl: {
    type: String,
    trim: true,
    default: '',
  },
  instagramUrl: {
    type: String,
    trim: true,
    default: '',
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

leagueSchema.methods.toPublicJSON = function toPublicJSON() {
  const commissioner = this.commissioner && typeof this.commissioner === 'object' && this.commissioner.toPublicJSON
    ? this.commissioner.toPublicJSON()
    : this.commissioner;
  return {
    id: this.id,
    name: this.name,
    description: this.description,
    tier: this.tier,
    establishedYear: this.establishedYear,
    commissioner,
    discordUrl: this.discordUrl,
    discordWebhookUrl: this.discordWebhookUrl,
    instagramUrl: this.instagramUrl,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

leagueSchema.methods.toPublicSummaryJSON = function toPublicSummaryJSON() {
  return {
    id: this.id,
    name: this.name,
    description: this.description,
    tier: this.tier,
    establishedYear: this.establishedYear,
    discordUrl: this.discordUrl,
    instagramUrl: this.instagramUrl,
  };
};

export default mongoose.model('League', leagueSchema);
