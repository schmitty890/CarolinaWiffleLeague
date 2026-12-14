// Generates marketing/flyer.html — a one-page, print-ready flyer with a QR
// code pointing at the league's join page. Print it to PDF from the browser
// (File → Print → Save as PDF) and drop copies at breweries, coffee shops,
// and park kiosks.
//
// Usage (from anywhere in the repo; uses server/node_modules for `qrcode`):
//   node marketing/generate-flyer.mjs https://yourdomain.com/join-the-league
//
// ── Edit these before each print run ────────────────────────────────────────
const EVENT_DATE_LABEL = 'Date TBD — early 2027'; // e.g. 'Saturday, Feb 21 · 1pm'
const EVENT_LOCATION = 'North NoDa Park';
// ─────────────────────────────────────────────────────────────────────────────

import { readFile, writeFile } from 'fs/promises';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import path from 'path';

// `qrcode` lives in server/node_modules; resolve it from there so this script
// works no matter which folder it's run from.
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'server', 'package.json'));
const QRCode = require('qrcode');

const url = process.argv[2];
if (!url) {
  console.error('Usage: node generate-flyer.mjs <public join URL>');
  console.error('  e.g. node ../marketing/generate-flyer.mjs https://yourdomain.com/join-the-league');
  process.exit(1);
}

// Inline the crest so the flyer is a single self-contained file.
let crestTag = '';
try {
  const crestPath = path.join(here, '..', 'client', 'src', 'assets', 'logos', 'crest.png');
  const crest = await readFile(crestPath);
  crestTag = `<img class="crest" src="data:image/png;base64,${crest.toString('base64')}" alt="Carolina Wiffle League crest" />`;
} catch {
  console.warn('Crest image not found — flyer will render without it.');
}

const qrDataUri = await QRCode.toDataURL(url, { width: 480, margin: 1 });
const shortUrl = url.replace(/^https?:\/\//, '');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Carolina Wiffle League — Free Pickup Day</title>
<style>
  @page { size: letter; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; }
  body {
    font-family: Georgia, 'Times New Roman', serif;
    color: #002D62;
    background: #FDF6E3;
    display: flex; align-items: center; justify-content: center;
  }
  .page {
    width: 8.5in; height: 11in; padding: 0.7in 0.8in;
    display: flex; flex-direction: column; align-items: center; text-align: center;
    background: #FDF6E3;
  }
  .crest { height: 2.6in; margin-bottom: 0.25in; }
  h1 {
    font-size: 40px; font-weight: 800; letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .event {
    margin-top: 0.3in; padding: 0.22in 0.4in;
    border: 4px solid #002D62; border-radius: 10px; background: #fff;
  }
  .event .kicker {
    font-size: 17px; font-weight: 700; letter-spacing: 3px;
    text-transform: uppercase; color: #C8102E;
  }
  .event .when { margin-top: 6px; font-size: 27px; font-weight: 800; }
  .event .free { margin-top: 6px; font-size: 18px; font-style: italic; }
  ul {
    margin-top: 0.32in; list-style: none; font-size: 18px; line-height: 1.8;
  }
  ul li::before { content: '⚾  '; }
  .qr-row {
    margin-top: auto; display: flex; align-items: center; gap: 0.45in;
    padding-top: 0.3in;
  }
  .qr-row img { width: 2.1in; height: 2.1in; border: 4px solid #002D62; border-radius: 8px; background:#fff; padding: 6px; }
  .qr-row .scan { text-align: left; }
  .qr-row .scan .big { font-size: 24px; font-weight: 800; }
  .qr-row .scan .url { margin-top: 6px; font-size: 17px; font-family: 'Courier New', monospace; color: #C8102E; font-weight: 700; }
  .qr-row .scan .sub { margin-top: 6px; font-size: 14px; color: #44546a; }
  @media print { body { background: #FDF6E3; } }
</style>
</head>
<body>
  <div class="page">
    ${crestTag}
    <h1>Carolina Wiffle League</h1>
    <div class="event">
      <div class="kicker">Free Pickup Day</div>
      <div class="when">${EVENT_DATE_LABEL} · ${EVENT_LOCATION}</div>
      <div class="free">No team. No fee. No commitment. Bats &amp; balls provided.</div>
    </div>
    <ul>
      <li>Backyard-style wiffle ball with a real rulebook, schedule &amp; live standings</li>
      <li>3 fielders a side, 3-inning games, weekends at parks around Charlotte</li>
      <li>Ages 18+ — bring your crew or come solo, we'll find you a team</li>
      <li>Like it? Teams register for the 2027 season — just $30 per team</li>
    </ul>
    <div class="qr-row">
      <img src="${qrDataUri}" alt="QR code to ${shortUrl}" />
      <div class="scan">
        <div class="big">Scan to join</div>
        <div class="url">${shortUrl}</div>
        <div class="sub">Sign up free as a player or register a team.</div>
      </div>
    </div>
  </div>
</body>
</html>
`;

const outPath = path.join(here, 'flyer.html');
await writeFile(outPath, html);
console.log(`Wrote ${outPath}`);
console.log(`QR points to: ${url}`);
console.log('Open it in a browser and print to PDF (letter size, no margins).');
