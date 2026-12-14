import express from 'express';
import News from '../models/News.js';

const router = express.Router();

/**
 * @swagger
 * /api/news:
 *   get:
 *     summary: Public list of active news posts, newest first
 *     tags: [News]
 */
router.get('/', async (req, res) => {
  try {
    const now = new Date();
    const posts = await News.find({ isActive: true, publishedAt: { $lte: now } })
      .populate('author')
      .populate('team')
      .sort({ publishedAt: -1 });
    res.json({ news: posts.map((p) => p.toPublicJSON()) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/news/{id}:
 *   get:
 *     summary: Fetch a single published news post by id
 *     tags: [News]
 */
router.get('/:id', async (req, res) => {
  try {
    const post = await News.findById(req.params.id).populate('author').populate('team');
    if (!post || !post.isActive || post.publishedAt > new Date()) {
      return res.status(404).json({ error: 'Post not found' });
    }
    return res.json({ post: post.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(404).json({ error: 'Post not found' });
    }
    return res.status(500).json({ error: error.message });
  }
});

export default router;
