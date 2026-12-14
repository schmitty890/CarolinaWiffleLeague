const CATEGORY_LABELS = {
  announcement: 'Announcement',
  game_recap: 'Game Recap',
  schedule: 'Schedule',
  roster_move: 'Roster Move',
  alert: 'Alert',
  rule_update: 'Rule Update',
};

function categoryLabel(c) {
  return CATEGORY_LABELS[c] || 'News';
}

const SNIPPET_LEN = 200;

async function postNewsToDiscord(post, league) {
  const url = league?.discordWebhookUrl;
  if (!url) return;

  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
  const body = post.body || '';
  const truncated = body.length > SNIPPET_LEN;
  const snippet = truncated ? `${body.slice(0, SNIPPET_LEN)}…` : body;

  const payload = {
    username: league?.name || 'Carolina Wiffle League',
    embeds: [{
      title: post.title,
      description: snippet,
      url: `${clientUrl}/news/${post.id}`,
      color: 0x002D62,
      footer: { text: `New post — ${categoryLabel(post.category)}` },
      timestamp: post.publishedAt,
    }],
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error('Discord webhook non-OK status:', res.status);
    }
  } catch (err) {
    console.error('Discord webhook failed:', err.message);
  }
}

export default postNewsToDiscord;
export { postNewsToDiscord };
