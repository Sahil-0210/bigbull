// Simple play analytics. Totals are kept in memory (they reset when the free server sleeps);
// every event is also printed as a "[stats]" line, so Render's log keeps the full history.
const started = Date.now();
const t = { roomsCreated: 0, playersJoined: 0, reconnects: 0, botsAdded: 0, gamesStarted: 0, gamesFinished: 0, phone: 0, tablet: 0, computer: 0, aiStoriesLive: 0, aiStoriesBackup: 0, peakPlayersOnline: 0 };
const names = new Set();
const recent = [];
let online = 0;

function device(ua = '') {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|Android/i.test(ua)) return 'phone';
  return 'computer';
}

function track(type, d = {}) {
  const ev = { at: new Date().toISOString(), type, ...d };
  console.log('[stats] ' + JSON.stringify(ev));
  recent.push({ at: ev.at, type, room: d.room, players: d.players, bots: d.bots, device: d.device, months: d.months });
  if (recent.length > 200) recent.shift();
}

module.exports = {
  device,
  connect() { online++; t.peakPlayersOnline = Math.max(t.peakPlayersOnline, online); },
  disconnect() { online = Math.max(0, online - 1); },
  roomCreated(room) { t.roomsCreated++; track('room_created', { room }); },
  joined(room, name, dev, reconnect) {
    if (reconnect) { t.reconnects++; return track('reconnect', { room, name }); }
    t.playersJoined++; t[dev]++; names.add(String(name).toLowerCase());
    track('player_joined', { room, name, device: dev });
  },
  botAdded(room) { t.botsAdded++; track('bot_added', { room }); },
  gameStarted(room, humans, bots) { t.gamesStarted++; track('game_started', { room, players: humans, bots }); },
  gameFinished(room, months, winner, minutes) { t.gamesFinished++; track('game_finished', { room, months, winner, minutes }); },
  ai(live) { if (live) t.aiStoriesLive++; else t.aiStoriesBackup++; },
  snapshot() { return { since: new Date(started).toISOString(), onlineNow: online, uniqueNames: names.size, ...t, recent: recent.slice(-40).reverse() }; },
};
