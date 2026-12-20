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
  let creates = 0;
  socket.on('create', (info, ack) => {
    if (typeof ack !== 'function') return;
    if (socket.data.room && rooms.has(socket.data.room)) return ack({ error: 'Already in a room. Refresh to start over.' });
    if (++creates > 5 || rooms.size > 500) return ack({ error: 'Too many rooms right now.' });
    const code = newCode();
    const room = new Room(code, io, (c) => rooms.delete(c));
    rooms.set(code, room);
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
