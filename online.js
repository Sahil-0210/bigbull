// `npm run online`: starts the game and opens a free Cloudflare quick tunnel so friends on
// ANY network can join. Needs cloudflared (brew install cloudflared). No account needed.
const { spawn } = require('child_process');
const QRCode = require('qrcode');
const srv = require('./server');

const PORT = process.env.PORT || 4000;
const cf = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`]);
cf.on('error', () => {
  console.log('\n  ⚠️  cloudflared is not installed. Install it with:  brew install cloudflared');
  console.log('     The game still works for people on the same Wi-Fi.\n');
});
let shown = false, url = null;
console.log('  🌍 Opening a public link (takes ~10-30 seconds)…');
const scan = async (buf) => {
  const s = String(buf);
  const m = s.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (m) url = m[0];
  // only share the link once Cloudflare has registered the connection
  if (!url || shown || !/Registered tunnel connection/.test(s)) return;
  shown = true;
  srv.setPublicUrl(url);
  console.log(`\n  🌍 Anyone, anywhere:  ${url}`);
  console.log('     (a brand-new link can take up to a minute before it opens)\n');
  console.log(await QRCode.toString(url, { type: 'terminal', small: true }));
};
cf.stdout.on('data', scan);
cf.stderr.on('data', scan);
process.on('SIGINT', () => { cf.kill(); process.exit(0); });
