import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long'],
  },
  // Legacy single-field name — kept for backwards-compat with the admin
  // Players form. New signups populate firstName/lastName instead and
  // toPublicJSON derives a computed `name` for consumers that still expect it.
  name: {
    type: String,
    trim: true,
    default: '',
  },
  role: {
    type: String,
    enum: ['player', 'admin'],
    default: 'player',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },

  // Profile identity
  firstName: { type: String, trim: true, default: '' },
  lastName: { type: String, trim: true, default: '' },
  displayName: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  avatarUrl: { type: String, trim: true, default: '' },

  // Playing attributes
  throws: { type: String, enum: ['R', 'L'] },
  bats: { type: String, enum: ['R', 'L', 'S'] },
  positions: [{ type: String, enum: ['P', 'IF', 'OF'] }],

  // Optional extras
  jerseyNumber: { type: Number, min: 0, max: 999 },
  shirtSize: { type: String, enum: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  dob: { type: Date },
  emergencyContactName: { type: String, trim: true, default: '' },
  emergencyContactPhone: { type: String, trim: true, default: '' },

  // Team assignment (admin-set). Null = free agent.
  currentTeam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    default: null,
  },

  // Player has explicitly opted in to be placed on a team. Used to surface
  // a free-agent pool to admins and captains. Auto-cleared when currentTeam
  // gets set.
  lookingForTeam: { type: Boolean, default: false, index: true },

  // League announcement emails (season signups, big news). Default on;
  // users can opt out from their profile. The announcement sender skips
  // anyone with this false.
  allowsLeagueEmails: { type: Boolean, default: true },

  // Timestamp when the user accepted the league's terms & liability waiver.
  // Null means they have not yet accepted (grandfathered existing users);
  // the app prompts them with a banner until they do.
  acceptedTermsAt: { type: Date, default: null },

});

userSchema.pre('save', async function preSave() {
  if (!this.isModified('password')) {
    return;
  }

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

function computeName(doc) {
  const fullName = [doc.firstName, doc.lastName].filter(Boolean).join(' ');
  return doc.displayName || fullName || doc.name || doc.email;
}

userSchema.methods.toPublicJSON = function toPublicJSON() {
  const currentTeam = this.currentTeam && typeof this.currentTeam === 'object' && this.currentTeam.toPublicJSON
    ? this.currentTeam.toPublicJSON()
    : this.currentTeam;
  return {
    id: this.id,
    email: this.email,
    name: computeName(this),
    firstName: this.firstName,
    lastName: this.lastName,
    displayName: this.displayName,
    phone: this.phone,
    avatarUrl: this.avatarUrl,
    throws: this.throws,
    bats: this.bats,
    positions: this.positions,
    jerseyNumber: this.jerseyNumber,
    shirtSize: this.shirtSize,
    dob: this.dob,
    emergencyContactName: this.emergencyContactName,
    emergencyContactPhone: this.emergencyContactPhone,
    currentTeam,
    lookingForTeam: !!this.lookingForTeam,
    allowsLeagueEmails: this.allowsLeagueEmails !== false,
    acceptedTermsAt: this.acceptedTermsAt,
    role: this.role,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

// Public-safe subset for the /players directory — excludes phone, email,
// DOB, emergency contact, password. For unauthenticated consumers.
userSchema.methods.toPublicSummaryJSON = function toPublicSummaryJSON() {
  const currentTeam = this.currentTeam && typeof this.currentTeam === 'object' && this.currentTeam.toPublicJSON
    ? this.currentTeam.toPublicJSON()
    : this.currentTeam;
  return {
    id: this.id,
    name: computeName(this),
    displayName: this.displayName,
    firstName: this.firstName,
    lastName: this.lastName,
    avatarUrl: this.avatarUrl,
    throws: this.throws,
    bats: this.bats,
    positions: this.positions,
    jerseyNumber: this.jerseyNumber,
    currentTeam,
    lookingForTeam: !!this.lookingForTeam,
  };
};

export default mongoose.model('User', userSchema);
