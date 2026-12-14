import nodemailer from 'nodemailer';

// League announcement email, modeled on lib/discordWebhook.js: configured
// entirely by env vars, and a silent no-op when they're missing so local
// dev never requires SMTP credentials.
//
// Required env: SMTP_HOST, SMTP_USER, SMTP_PASS
// Optional env: SMTP_PORT (default 587), EMAIL_FROM (default SMTP_USER)

function emailConfigured() {
  return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function buildTransport() {
  const port = Number(process.env.SMTP_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

function buildBody({ bodyText, link }) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
  const footer = [
    '—',
    'Carolina Wiffle League',
    `You're getting this because you have an account at ${clientUrl}.`,
    `To stop league announcement emails, turn them off on your profile: ${clientUrl}/profile`,
  ].join('\n');
  const parts = [bodyText.trim()];
  if (link) parts.push(link);
  parts.push(footer);
  return parts.join('\n\n');
}

/**
 * Send an announcement to each user individually (no shared To/BCC, so
 * addresses are never exposed to each other). Failures are logged and
 * counted, never thrown.
 *
 * @param {Array<{email: string}>} users recipients (already filtered for
 *   isActive + allowsLeagueEmails by the caller)
 * @param {{subject: string, bodyText: string, link?: string}} message
 * @returns {{sent: number, failed: number, skipped: boolean}} skipped=true
 *   means SMTP isn't configured and nothing was attempted.
 */
export async function sendAnnouncementEmail(users, { subject, bodyText, link }) {
  if (!emailConfigured()) {
    console.warn('[email] SMTP env vars not set — announcement email skipped.');
    return { sent: 0, failed: 0, skipped: true };
  }
  const transport = buildTransport();
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
  const text = buildBody({ bodyText, link });

  let sent = 0;
  let failed = 0;
  // Sequential on purpose: a backyard league's list is small, and serial
  // sends stay far away from SMTP rate limits.
  // eslint-disable-next-line no-restricted-syntax
  for (const user of users) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await transport.sendMail({
        from, to: user.email, subject, text,
      });
      sent += 1;
    } catch (err) {
      failed += 1;
      console.error(`[email] Failed to send to ${user.email}:`, err.message);
    }
  }
  return { sent, failed, skipped: false };
}

/**
 * Send a one-off transactional email to a single user (team invite, roster
 * assignment). No-ops when SMTP isn't configured or the user has opted out
 * of league emails; logs failures, never throws. Callers should NOT await
 * this on the request path — fire and forget.
 *
 * @param {{email: string, allowsLeagueEmails?: boolean}} user
 * @param {{subject: string, bodyText: string, link?: string}} message
 */
export async function sendDirectEmail(user, { subject, bodyText, link }) {
  if (!emailConfigured()) return { sent: 0, skipped: true };
  if (!user?.email || user.allowsLeagueEmails === false) return { sent: 0, skipped: true };
  const transport = buildTransport();
  const from = process.env.EMAIL_FROM || process.env.SMTP_USER;
  try {
    await transport.sendMail({
      from,
      to: user.email,
      subject,
      text: buildBody({ bodyText, link }),
    });
    return { sent: 1, skipped: false };
  } catch (err) {
    console.error(`[email] Failed to send to ${user.email}:`, err.message);
    return { sent: 0, skipped: false };
  }
}

export { emailConfigured };
export default sendAnnouncementEmail;
