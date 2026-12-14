import mongoose from 'mongoose';

const newsSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
  },
  body: {
    type: String,
    required: [true, 'Body is required'],
    trim: true,
  },
  category: {
    type: String,
    enum: ['announcement', 'game_recap', 'schedule', 'roster_move', 'alert', 'rule_update'],
    default: 'announcement',
    index: true,
  },
  team: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team',
    default: null,
    index: true,
  },
  imageUrl: {
    type: String,
    trim: true,
    default: '',
  },
  imageCaption: {
    type: String,
    trim: true,
    default: '',
  },
  publishedAt: {
    type: Date,
    default: Date.now,
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  postAsSelf: {
    type: Boolean,
    default: false,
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

newsSchema.index({ publishedAt: -1 });

newsSchema.methods.toPublicJSON = function toPublicJSON() {
  const author = this.postAsSelf && this.author && typeof this.author === 'object' && this.author.toPublicSummaryJSON
    ? this.author.toPublicSummaryJSON()
    : null;
  const team = this.team && typeof this.team === 'object' && this.team.toPublicJSON
    ? {
      id: this.team.id,
      name: this.team.name,
      abbreviation: this.team.abbreviation,
      primaryColor: this.team.primaryColor,
      logoUrl: this.team.logoUrl,
    }
    : this.team;
  return {
    id: this.id,
    title: this.title,
    body: this.body,
    category: this.category,
    team,
    imageUrl: this.imageUrl,
    imageCaption: this.imageCaption,
    publishedAt: this.publishedAt,
    author,
    postAsSelf: this.postAsSelf,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('News', newsSchema);
