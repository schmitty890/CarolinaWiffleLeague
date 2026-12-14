import mongoose from 'mongoose';

function slugify(str) {
  return (str || '')
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const teamSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Team name is required'],
    trim: true,
  },
  slug: {
    type: String,
    required: [true, 'Slug is required'],
    lowercase: true,
    trim: true,
  },
  abbreviation: {
    type: String,
    required: [true, 'Abbreviation is required'],
    trim: true,
    uppercase: true,
    maxlength: [4, 'Abbreviation must be 4 characters or less'],
  },
  season: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Season',
    required: [true, 'Season is required'],
  },
  primaryColor: {
    type: String,
    default: '#002D62',
    trim: true,
  },
  secondaryColor: {
    type: String,
    default: '#FFFFFF',
    trim: true,
  },
  logoUrl: {
    type: String,
    default: '',
    trim: true,
  },
  captain: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  entryFeePaid: {
    type: Boolean,
    default: false,
  },
  entryFeeAmount: {
    type: Number,
    default: 30,
    min: 0,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  // Admin must explicitly activate a team before it appears on public
  // listings. Separate gate from `entryFeePaid` (which tracks accounting)
  // and from `isActive` (which is the soft-delete flag).
  isApproved: {
    type: Boolean,
    default: false,
    index: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  deactivatedAt: { type: Date, default: null },
});

teamSchema.index({ season: 1, slug: 1 }, { unique: true });

// Auto-generate slug from name when not provided (runs before `required` check)
teamSchema.pre('validate', function preValidate() {
  if (!this.slug && this.name) {
    this.slug = slugify(this.name);
  }
});

teamSchema.methods.toPublicJSON = function toPublicJSON() {
  const season = this.season && typeof this.season === 'object' && this.season.toPublicJSON
    ? this.season.toPublicJSON()
    : this.season;
  const captain = this.captain && typeof this.captain === 'object' && this.captain.toPublicSummaryJSON
    ? this.captain.toPublicSummaryJSON()
    : this.captain;
  return {
    id: this.id,
    name: this.name,
    slug: this.slug,
    abbreviation: this.abbreviation,
    season,
    primaryColor: this.primaryColor,
    secondaryColor: this.secondaryColor,
    logoUrl: this.logoUrl,
    captain,
    entryFeePaid: this.entryFeePaid,
    entryFeeAmount: this.entryFeeAmount,
    isActive: this.isActive,
    isApproved: this.isApproved,
    createdAt: this.createdAt,
    deactivatedAt: this.deactivatedAt || null,
  };
};

export default mongoose.model('Team', teamSchema);
