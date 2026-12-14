import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import News from '../../models/News.js';
import League from '../../models/League.js';
import { auth, requireAdmin } from '../../middleware/auth.js';
import { postNewsToDiscord } from '../../lib/discordWebhook.js';

const router = express.Router();

router.use(auth, requireAdmin);

const newsImageDir = path.resolve('uploads/news');
if (!fs.existsSync(newsImageDir)) fs.mkdirSync(newsImageDir, { recursive: true });

const ALLOWED_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];

const newsImageStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, newsImageDir),
  filename: (req, file, cb) => {
    const raw = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_EXTS.includes(raw) ? raw : '.jpg';
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});

const newsImageUpload = multer({
  storage: newsImageStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('Only image files are allowed'));
      return;
    }
    cb(null, true);
  },
});

/**
 * @swagger
 * /api/admin/news:
 *   get:
 *     summary: List news posts (admin only)
 *     tags: [Admin/News]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.includeInactive !== 'true') filter.isActive = true;
    const posts = await News.find(filter)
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
 * /api/admin/news/{id}:
 *   get:
 *     summary: Get a single news post
 *     tags: [Admin/News]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', async (req, res) => {
  try {
    const post = await News.findById(req.params.id).populate('author').populate('team');
    if (!post) return res.status(404).json({ error: 'Post not found' });
    return res.json({ post: post.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Post not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/news:
 *   post:
 *     summary: Create a news post
 *     tags: [Admin/News]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', async (req, res) => {
  try {
    const {
      title, body, category, team, postAsSelf, publishedAt, imageUrl, imageCaption,
    } = req.body;

    if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required' });
    if (!body || !body.trim()) return res.status(400).json({ error: 'Body is required' });

    const post = new News({
      title: title.trim(),
      body: body.trim(),
      category: category || undefined,
      team: team || null,
      postAsSelf: !!postAsSelf,
      publishedAt: publishedAt || undefined,
      author: req.user.id,
      imageUrl: (imageUrl || '').trim(),
      imageCaption: (imageCaption || '').trim(),
    });
    await post.save();
    await post.populate('author');
    await post.populate('team');

    // Best-effort fan-out to Discord. Only fires for posts that are published
    // right now (active + publishedAt <= now). Errors are swallowed inside
    // the helper so a flaky webhook can't break a publish.
    if (post.isActive && post.publishedAt && post.publishedAt <= new Date()) {
      const league = await League.findOne({ isActive: true }).sort({ createdAt: 1 });
      if (league?.discordWebhookUrl) {
        postNewsToDiscord(post, league).catch(() => {});
      }
    }

    return res.status(201).json({ post: post.toPublicJSON() });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/news/{id}:
 *   patch:
 *     summary: Update a news post
 *     tags: [Admin/News]
 *     security:
 *       - bearerAuth: []
 */
router.patch('/:id', async (req, res) => {
  try {
    const post = await News.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    const {
      title, body, category, team, postAsSelf, publishedAt, isActive,
      imageUrl, imageCaption,
    } = req.body;

    if (title !== undefined) post.title = title.trim();
    if (body !== undefined) post.body = body.trim();
    if (category !== undefined) post.category = category;
    if (team !== undefined) post.team = team || null;
    if (postAsSelf !== undefined) post.postAsSelf = !!postAsSelf;
    if (publishedAt !== undefined) post.publishedAt = publishedAt || undefined;
    if (isActive !== undefined) post.isActive = !!isActive;
    if (imageUrl !== undefined) post.imageUrl = (imageUrl || '').trim();
    if (imageCaption !== undefined) post.imageCaption = (imageCaption || '').trim();

    await post.save();
    await post.populate('author');
    await post.populate('team');
    return res.json({ post: post.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Post not found' });
    if (error.name === 'ValidationError') return res.status(400).json({ error: error.message });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/news/{id}:
 *   delete:
 *     summary: Soft-delete a news post (sets isActive=false)
 *     tags: [Admin/News]
 *     security:
 *       - bearerAuth: []
 */
router.delete('/:id', async (req, res) => {
  try {
    const post = await News.findById(req.params.id);
    if (!post) return res.status(404).json({ error: 'Post not found' });
    post.isActive = false;
    await post.save();
    await post.populate('author');
    await post.populate('team');
    return res.json({ post: post.toPublicJSON() });
  } catch (error) {
    if (error.name === 'CastError') return res.status(404).json({ error: 'Post not found' });
    return res.status(500).json({ error: error.message });
  }
});

/**
 * @swagger
 * /api/admin/news/image:
 *   post:
 *     summary: Upload an image for a news post (multipart "image" field). Returns { url }.
 *     tags: [Admin/News]
 *     security:
 *       - bearerAuth: []
 */
router.post('/image', (req, res, next) => {
  newsImageUpload.single('image')(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE'
        ? 'File too large (max 5MB)'
        : err.message;
      return res.status(400).json({ error: message });
    }
    return next();
  });
}, (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  return res.json({ url: `/uploads/news/${req.file.filename}` });
});

export default router;
