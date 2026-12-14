import express from 'express';
import User from '../../models/User.js';
import { auth, requireAdmin } from '../../middleware/auth.js';
import { sendAnnouncementEmail, emailConfigured } from '../../lib/email.js';

const router = express.Router();

router.use(auth, requireAdmin);

/**
 * @swagger
 * /api/admin/announcements/email:
 *   post:
 *     summary: Email an announcement to every active, opted-in user
 *       (admin only). Recipients are emailed individually, never CC'd.
 *     tags: [Admin/Announcements]
 *     security:
 *       - bearerAuth: []
 */
router.post('/email', async (req, res) => {
  try {
    const { subject, body, link } = req.body || {};
    if (!subject || !subject.trim()) {
      return res.status(400).json({ error: 'Subject is required' });
    }
    if (!body || !body.trim()) {
      return res.status(400).json({ error: 'Body is required' });
    }
    if (!emailConfigured()) {
      return res.status(503).json({
        error: 'Email is not configured on the server (SMTP_HOST / SMTP_USER / SMTP_PASS).',
      });
    }

    const recipients = await User.find({
      isActive: true,
      allowsLeagueEmails: { $ne: false },
    }).select('email');
    const optedOut = await User.countDocuments({ isActive: true, allowsLeagueEmails: false });

    const result = await sendAnnouncementEmail(recipients, {
      subject: subject.trim(),
      bodyText: body.trim(),
      link: typeof link === 'string' ? link.trim() : '',
    });

    return res.json({
      sent: result.sent,
      failed: result.failed,
      optedOut,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
