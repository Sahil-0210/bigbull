// BIGBULL server: serves the game, runs every room's rules + market, and talks to Claude.
const express = require('express');
const http = require('http');
const path = require('path');
const os = require('os');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const { Room } = require('./server/game');
const AI = require('./server/ai');

const PORT = process.env.PORT || 4000;
const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingTimeout: 30000 });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/fonts', express.static(path.join(__dirname, 'node_modules/@fontsource-variable/inter/files')));
app.use('/fonts', express.static(path.join(__dirname, 'node_modules/@fontsource/jetbrains-mono/files')));
app.use('/gsap', express.static(path.join(__dirname, 'node_modules/gsap/dist')));
app.use('/three', express.static(path.join(__dirname, 'node_modules/three')));
app.get('/data', (req, res) => {
  const { SQUARES, REGIONS } = require('./server/board');
  res.json({ SQUARES, REGIONS });
});

function lanIPs() {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  return ips;
}
// the public link, once online.js has opened a tunnel
let publicUrl = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || null;
const HOSTED = !!process.env.RENDER;
app.get('/info', (req, res) => res.json({ lan: HOSTED ? [] : lanIPs().map((ip) => `http://${ip}:${PORT}`), public: publicUrl }));
app.get('/qr', async (req, res) => {
  const url = Array.from(String(req.query.u || '')).slice(0, 300).join('');
  if (!/^https?:\/\//.test(url)) return res.status(400).end();
  try { res.type('svg').send(await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#0a0f1f', light: '#ffffff' } })); }
  catch { res.status(400).end(); }
});

process.on('unhandledRejection', (e) => console.error('unhandled', e));
process.on('uncaughtException', (e) => console.error('uncaught', e));
const Stats = require('./server/stats');
app.get('/stats.json', (req, res) => res.json(Stats.snapshot()));
app.get('/stats', (req, res) => {
  const s = Stats.snapshot();
  const ist = (iso) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const card = (n, l) => `<div class="c"><b>${n}</b><span>${l}</span></div>`;
  const label = { room_created: 'Room created', player_joined: 'Player joined', reconnect: 'Player reconnected', bot_added: 'Bot added', game_started: 'Game started', game_finished: 'Game finished' };
  const rows = s.recent.map((e) => `<tr><td>${ist(e.at)}</td><td>${label[e.type] || e.type}</td><td>${e.room || ''}</td><td>${e.device || ''}${e.players != null ? `${e.players} players + ${e.bots} bots` : ''}${e.months ? `${e.months} months` : ''}</td></tr>`).join('');
  res.type('html').send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BIGBULL stats</title>
<style>body{margin:0;background:#0a0f1f;color:#e8ecf8;font-family:-apple-system,Helvetica,Arial,sans-serif;padding:22px}h1{margin:0}h1 b{color:#ffc94a}.m{color:#9aa6c8;font-size:13px;margin:4px 0 18px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.c{background:#161f3b;border-radius:12px;padding:14px}.c b{display:block;font-size:30px;color:#ffc94a}.c span{font-size:13px;color:#c3cbe4}
table{width:100%;border-collapse:collapse;margin-top:20px;font-size:13px}td,th{text-align:left;padding:7px 8px;border-bottom:1px solid #222c4d}th{color:#9aa6c8}</style></head><body>
<h1><b>BIGBULL</b> player stats</h1><div class="m">Since ${ist(s.since)} (IST) · totals reset when the free server sleeps; the full history is in the server log</div>
<div class="g">${card(s.playersJoined, 'players joined')}${card(s.uniqueNames, 'different player names')}${card(s.roomsCreated, 'rooms created')}${card(s.gamesStarted, 'games started')}${card(s.gamesFinished, 'games finished')}${card(s.onlineNow, 'online right now')}${card(s.peakPlayersOnline, 'most online at once')}${card(s.phone, 'joined on a phone')}${card(s.tablet, 'joined on a tablet')}${card(s.computer, 'joined on a computer')}${card(s.botsAdded, 'bots added')}${card(s.aiStoriesLive, 'live AI stories')}</div>
<table><tr><th>Time (IST)</th><th>Event</th><th>Room</th><th>Details</th></tr>${rows || '<tr><td colspan="4">No activity yet</td></tr>'}</table>
<script>setTimeout(()=>location.reload(),15000)</script></body></html>`);
});
const rooms = new Map();
const newCode = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do { c = Array.from({ length: 4 }, () => A[Math.floor(Math.random() * A.length)]).join(''); } while (rooms.has(c));
  return c;
};

app.get('/market', (req, res) => {
  const room = rooms.get(String(req.query.room || '').toUpperCase());
  res.json(room ? room.market.full() : {});
});

io.on('connection', (socket) => {
  Stats.connect();
  socket.data.device = Stats.device(socket.handshake.headers['user-agent']);
  let creates = 0;
  socket.on('create', (info, ack) => {
    if (typeof ack !== 'function') return;
    if (socket.data.room && rooms.has(socket.data.room)) return ack({ error: 'Already in a room. Refresh to start over.' });
    if (++creates > 5 || rooms.size > 500) return ack({ error: 'Too many rooms right now.' });
    const code = newCode();
    const room = new Room(code, io, (c) => rooms.delete(c));
    rooms.set(code, room);
    Stats.roomCreated(code);
    ack(room.join(socket, info || {}));
  });
  socket.on('join', (info, ack) => {
    if (typeof ack !== 'function') return;
    const room = rooms.get(String((info && info.code) || '').toUpperCase());
    if (!room) return ack({ error: 'No room with that code.' });
    if (socket.data.room && rooms.has(socket.data.room)) return ack({ error: 'Already in a room. Refresh to start over.' });
    ack(room.join(socket, info || {}, info && info.token));
  });
  socket.on('msg', (m, ack) => {
    const room = rooms.get(socket.data.room);
    if (room) room.onMsg(socket, m, ack).catch((e) => console.error('msg', e));
  });
  socket.on('disconnect', () => {
    Stats.disconnect();
    const room = rooms.get(socket.data.room);
    if (room) room.leave(socket);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n  📈 BIGBULL is running!\n');
  console.log(`  On this computer:   http://localhost:${PORT}`);
  for (const ip of lanIPs()) console.log(`  Same Wi-Fi:         http://${ip}:${PORT}`);
  console.log('  Other networks:     run  npm run online  instead\n');
  console.log(AI.aiEnabled() ? `  Live AI news: ON (${AI.MODEL})\n` : '  Live AI news: using the built-in news library (set GROQ_API_KEY or ANTHROPIC_API_KEY to turn on live AI)\n');
});

module.exports = { setPublicUrl: (u) => { publicUrl = u; } };
