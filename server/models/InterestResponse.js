import mongoose from 'mongoose';

// One anonymous(ish) response to the public "would you play?" interest
// survey at /interest. Email is optional and intentionally not unique —
// dedupe is an admin-side concern, not a submit-time rejection.
const interestResponseSchema = new mongoose.Schema({
  interest: {
    type: String,
    enum: ['in', 'maybe', 'curious'],
    required: [true, 'Interest level is required'],
  },
  format: {
    type: String,
    enum: ['seasonal', 'full_year', 'summer', 'whatever'],
    required: [true, 'Format preference is required'],
  },
  bringing: {
    type: String,
    enum: ['crew', 'solo', 'few'],
    required: [true, 'Bringing answer is required'],
  },
  comment: {
    type: String,
    trim: true,
    maxlength: 500,
    default: '',
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

interestResponseSchema.methods.toAdminJSON = function toAdminJSON() {
  return {
    id: this.id,
    interest: this.interest,
    format: this.format,
    bringing: this.bringing,
    comment: this.comment,
    email: this.email,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('InterestResponse', interestResponseSchema);
