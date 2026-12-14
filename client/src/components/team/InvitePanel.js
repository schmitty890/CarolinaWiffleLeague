import { useState } from 'react';
import PropTypes from 'prop-types';
import { QRCodeSVG } from 'qrcode.react';
import Button from '../form/Button';

const quickActionClass = 'inline-flex items-center justify-center bg-white border '
  + 'border-gray-300 text-gray-700 hover:bg-gray-50 px-3 py-2 rounded-md '
  + 'text-xs font-semibold transition';

function defaultMessage(teamName, joinUrl) {
  return `Hey — I'm captaining ${teamName} in the Carolina Wiffle League this season.\n`
    + 'Backyard wiffle ball, 3-inning games, monthly meetups around Charlotte.\n'
    + `Come join the team: ${joinUrl}`;
}

function InvitePanel({ team }) {
  const joinUrl = `${window.location.origin}/join/${team.slug}`;
  const [message, setMessage] = useState(() => defaultMessage(team.name, joinUrl));
  const [feedback, setFeedback] = useState('');
  const [showQR, setShowQR] = useState(false);

  const flash = (text) => {
    setFeedback(text);
    setTimeout(() => setFeedback(''), 2000);
  };

  const copyToClipboard = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      flash(`${label} copied ✓`);
    } catch (err) {
      flash('Copy failed — select and copy manually');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Carolina Wiffle League',
          text: message,
          url: joinUrl,
        });
      } catch (err) {
        if (err.name === 'AbortError') return;
        copyToClipboard(message, 'Message');
      }
      return;
    }
    copyToClipboard(message, 'Message');
  };

  const smsHref = `sms:?&body=${encodeURIComponent(message)}`;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(`Join ${team.name}`)}`
    + `&body=${encodeURIComponent(message)}`;

  return (
    <div
      className="mt-8 p-5 rounded-md bg-cwl-cream border border-cwl-navy/20 border-l-4"
      style={{ borderLeftColor: team.primaryColor || '#002D62' }}
    >
      <h2 className="text-xs font-bold uppercase tracking-wider text-cwl-navy">
        Invite players
      </h2>
      <p className="mt-1 text-sm text-gray-700">
        Send the join link to friends who&rsquo;d be a good fit. Edit the
        message, then share it any way you like.
      </p>

      <textarea
        aria-label="Invite message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={4}
        className="mt-4 w-full px-3 py-2 bg-white border border-gray-300 rounded-md text-sm
          text-gray-900 focus:outline-none focus:ring-2 focus:ring-cwl-navy
          focus:border-cwl-navy transition"
      />

      <div className="mt-3">
        <Button variant="accent" onClick={handleShare} className="w-full sm:w-auto">
          Share invite
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
        <a href={smsHref} className={quickActionClass}>Text</a>
        <a href={mailtoHref} className={quickActionClass}>Email</a>
        <button
          type="button"
          onClick={() => copyToClipboard(message, 'Message')}
          className={quickActionClass}
        >
          Copy message
        </button>
        <button
          type="button"
          onClick={() => copyToClipboard(joinUrl, 'Link')}
          className={quickActionClass}
        >
          Copy link
        </button>
      </div>

      <p
        className="mt-2 text-xs font-semibold text-cwl-navy min-h-[1rem]"
        aria-live="polite"
      >
        {feedback}
      </p>

      <div className="mt-4 pt-4 border-t border-cwl-navy/10">
        <button
          type="button"
          onClick={() => setShowQR((v) => !v)}
          className="text-xs font-semibold text-cwl-navy hover:underline"
        >
          {showQR ? 'Hide QR code' : 'Show QR code'}
        </button>
        {showQR && (
          <div className="mt-3 flex flex-col items-center gap-2 p-4 bg-white
            rounded-md border border-gray-200"
          >
            <QRCodeSVG value={joinUrl} size={180} />
            <p className="text-xs text-gray-600 text-center">
              Scan to join — works at cookouts and game day.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

InvitePanel.propTypes = {
  team: PropTypes.shape({
    name: PropTypes.string.isRequired,
    slug: PropTypes.string.isRequired,
    primaryColor: PropTypes.string,
  }).isRequired,
};

export default InvitePanel;
