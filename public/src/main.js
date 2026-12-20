// BIGBULL client: screens, live state, 3D board, market panel, sheets and every animation.
import { Board3D } from './board3d.js';
import { PIECES, PIECE_NAMES, pieceThumb } from './pieces.js';
import { ico, noEmoji } from './icons.js';
import { sfx } from './sound.js';

const gsap = window.gsap;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (n) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const fmtP = (p) => (p >= 1000 ? p.toLocaleString('en-US', { maximumFractionDigits: 0 }) : p >= 10 ? p.toFixed(2) : p.toFixed(3));
const pct = (a, b) => (b ? (a / b - 1) * 100 : 0);
let gesture = false;
addEventListener('pointerdown', () => { gesture = true; }, true); addEventListener('keydown', () => { gesture = true; }, true);
const buzz = (ms) => { if (!gesture) return; try { navigator.vibrate && navigator.vibrate(ms); } catch { /* no vibration */ } };
const thumb = (kind, cls = 'av') => `<img class="${cls}" src="${pieceThumb(kind)}" alt="">`;
const SAB = { rumor: 150, snitch: 100, audit: 200 };

const socket = io({ transports: ['websocket', 'polling'] });
let DATA = null, board = null;
let S = null; // public state
let ME = { id: null, heat: 0, tips: [], cost: {} };
let M = {}; // market: sym -> {sym,name,kind,color,short,p,open,hist}
let mKind = 'stock';
let lastFeedId = null;
let avatar = PIECES.includes(localStorage.getItem('br_avatar')) ? localStorage.getItem('br_avatar') : PIECES[0];
let seenRound = 0, seenTurn = null, newsSeen = 0, newsOpen = false;

// ---------------- screens ----------------
function show(id) { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('show', s.id === id); }

// ---------------- home ----------------
$('name').value = localStorage.getItem('br_name') || '';
function drawAvatars() {
  $('avatars').innerHTML = PIECES.map((a) => `<button class="${a === avatar ? 'on' : ''}" data-a="${a}" title="${PIECE_NAMES[a]}">${thumb(a, 'pt')}<span>${PIECE_NAMES[a]}</span></button>`).join('');
}
drawAvatars();
$('avatars').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; avatar = b.dataset.a; localStorage.setItem('br_avatar', avatar); sfx.unlock(); sfx.click(); drawAvatars(); };
const params = new URLSearchParams(location.search);
if (params.get('room')) $('codeIn').value = params.get('room').toUpperCase();

function enter(kind) {
  sfx.unlock(); sfx.click();
  const name = $('name').value.trim() || 'Trader ' + Math.floor(Math.random() * 90 + 10);
  localStorage.setItem('br_name', name);
  const code = $('codeIn').value.trim().toUpperCase();
  if (kind === 'join' && code.length !== 4) { $('homeErr').textContent = 'Enter the 4-letter room code.'; return; }
  const saved = JSON.parse(sessionStorage.getItem('br_seat') || 'null');
  const token = saved && saved.code === code ? saved.token : null;
  socket.emit(kind, { name, avatar, code, token }, (res) => {
    if (res.error) { $('homeErr').textContent = res.error; sfx.error(); return; }
    ME.id = res.pid;
    sessionStorage.setItem('br_seat', JSON.stringify({ code: res.code, token: res.token }));
    history.replaceState(null, '', '?room=' + res.code);
    wakeLock();
  });
}
$('createBtn').onclick = () => enter('create');
$('joinBtn').onclick = () => enter('join');
$('codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') enter('join'); });

// auto-rejoin after a refresh or a phone sleeping
socket.on('connect', () => {
  const saved = JSON.parse(sessionStorage.getItem('br_seat') || 'null');
  if (saved && params.get('room') === saved.code && !ME.id) {
    socket.emit('join', { code: saved.code, token: saved.token, name: localStorage.getItem('br_name') || '', avatar }, (res) => { if (res && !res.error) ME.id = res.pid; else lostRoom(res && res.error); });
  } else if (ME.id && saved) {
    socket.emit('join', { code: saved.code, token: saved.token }, (res) => { if (res && res.error) lostRoom(res.error); });
  }
});

function lostRoom(err) {
  sessionStorage.removeItem('br_seat'); ME.id = null; S = null; history.replaceState(null, '', location.pathname);
  show('home'); $('homeErr').textContent = err || 'That room is gone.'; toast('Room closed. Start or join a new one.', 'bad');
}
let lock = null;
async function wakeLock() { try { lock = await navigator.wakeLock.request('screen'); } catch { /* not supported */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && lock) wakeLock(); });


// ---------------- lobby ----------------
async function lobby() {
  show('lobby');
  $('roomCode').textContent = S.code;
  const info = await fetch('/info').then((r) => r.json()).catch(() => ({ lan: [] }));
  const base = info.public || (location.hostname === 'localhost' && info.lan[0]) || location.origin;
  const link = `${base}/?room=${S.code}`;
  $('shareLinks').innerHTML = esc(link) + (info.public ? '' : '<br><span style="color:#ffc94a">Same Wi-Fi only. Use <b>npm run online</b> for other networks.</span>');
  $('qr').src = '/qr?u=' + encodeURIComponent(link);
  $('copyBtn').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(link); toast('Invite link copied', 'good'); sfx.click(); };
  renderLobby();
}
function renderLobby() {
  const host = S.hostId === ME.id;
  $('lobbyPlayers').innerHTML = S.players.map((p) => `<li style="border-color:${p.color}">${thumb(p.avatar)}<span class="lpName">${esc(p.name)}${p.id === S.hostId ? ' <span class="muted small">host</span>' : ''}${p.bot ? '<small class="lpSub">computer player</small>' : ''}</span>${p.bot && host ? `<button class="kick" data-kick="${esc(p.id)}" aria-label="Remove bot">&times;</button>` : ''}</li>`).join('');
  $('lobbyPlayers').querySelectorAll('[data-kick]').forEach((b) => { b.onclick = () => send({ type: 'removeBot', id: b.dataset.kick }); });
  $('botBtn').style.display = host && S.players.length < 6 ? '' : 'none';
  $('startBtn').style.display = host ? '' : 'none';
  $('startBtn').disabled = S.players.length < 2;
  $('startBtn').textContent = S.players.length < 2 ? 'Need at least 2 players' : 'Ring the opening bell';
  $('lobbyWait').style.display = host ? 'none' : '';
}
$('botBtn').onclick = () => { sfx.unlock(); send({ type: 'addBot' }); };
$('startBtn').onclick = () => { sfx.unlock(); send({ type: 'start' }); };

// ---------------- networking ----------------
function send(m, cb) { socket.emit('msg', m, (r) => { if (r && r.error) { toast(r.error, 'bad'); sfx.error(); } cb && cb(r); }); }

socket.on('state', (st) => {
  const prev = S;
  S = st;
  if (S.phase === 'lobby') { if (!prev || prev.phase !== 'lobby' || !$('lobby').classList.contains('show')) lobby(); else renderLobby(); return; }
  if (S.phase === 'play') {
    if (!$('game').classList.contains('show')) startGame();
    render();
  }
  if (S.phase === 'over') { if (!$('end').classList.contains('show')) setTimeout(endScreen, prev && prev.phase === 'play' ? 1500 : 0); else drawRoast(); }
});
socket.on('me', (m) => { ME = { ...ME, ...m }; if (S && S.phase === 'play') renderMe(); });
socket.on('toast', (t) => { toast(t.text, t.kind); if (t.kind === 'tip') sfx.tip(); });
socket.on('prices', ({ p }) => onPrices(p));
socket.on('fx', (e) => onFx(e));

let gamePromise = null;
async function loadData() {
  for (let k = 0; k < 3 && !DATA; k++) {
    try { DATA = await fetch('/data').then((r) => r.json()); } catch { await new Promise((r) => setTimeout(r, 1000)); }
  }
  return DATA;
}
function startGame() {
  show('game');
  if (gamePromise) return gamePromise;
  gamePromise = (async () => {
    if (!(await loadData())) { gamePromise = null; toast('Could not load game data. Retrying…', 'bad'); setTimeout(() => { if (S && S.phase === 'play') startGame(); }, 2000); return; }
    if (!board) {
      board = new Board3D($('stage'), DATA);
      board.onSquare = showSquare;
      board.loadArt();
      $('months').innerHTML = Array.from({ length: 12 }, (_, i) => `<i class="${(i + 1) % 3 === 0 ? 'q' : ''}"></i>`).join('');
    }
    sfx.bell(); sfx.music();
    render();
  })();
  return gamePromise;
}

// ---------------- rendering ----------------
const meP = () => S && S.players.find((p) => p.id === ME.id);
const nameOf = (id) => { const p = S.players.find((x) => x.id === id); return p ? p.name : '?'; };

function render() {
  if (!board || !S || !DATA) return;
  board.paint(S);
  board.sync(S.players, ME.id, S.turn && S.turn.pid);
  $('monthName').textContent = `${S.month} · ${S.round}/12`;
  [...$('months').children].forEach((el, i) => { el.className = (i + 1 < S.round ? 'done' : i + 1 === S.round ? 'now' : '') + ((i + 1) % 3 === 0 ? ' q' : ''); });
  $('pot').textContent = money(S.pot);
  $('aiBadge').classList.toggle('off', !S.ai);
  $('aiBadge').textContent = S.ai ? 'LIVE AI' : innerWidth < 1000 ? 'AI off' : 'AI offline · built-in news';
  renderPlayers();
  renderActions();
  renderFeed();
  renderMe();
  if (S.round !== seenRound) { seenRound = S.round; }
}

const isFrozen = (p) => p.frozen === true || p.frozen > Date.now();
function renderPlayers() {
  const turnPid = S.turn && S.turn.pid;
  const sorted = [...S.players];
  $('playerList').innerHTML = $('miniPlayers').innerHTML = sorted.map((p) => `
    <div class="pl ${p.id === turnPid ? 'turn' : ''} ${p.out ? 'out' : ''}" data-pid="${p.id}">
      <div class="avw" style="background:${p.color}26;border:2px solid ${p.color}">${thumb(p.avatar)}</div>
      <div><div class="nm">${esc(p.name)}${p.id === ME.id ? ' (you)' : ''}${p.bot ? ' <span class="botTag">BOT</span>' : ''}</div>
        <div class="sub">${p.jail ? '<b class="down">in jail</b> · ' : ''}${isFrozen(p) ? '<b class="down">frozen</b> · ' : ''}${p.connected ? '' : 'offline · '}${money(p.cash)} cash</div></div>
      <div class="w">${money(p.worth)}<small>net worth</small></div>
    </div>`).join('');
}

const turnLen = (t) => (t.started && t.deadline > t.started ? t.deadline - t.started : 40000);
const clampOff = (left) => Math.min(94.2, Math.max(0, 94.2 * (1 - left)));
function ring(t) {
  const left = Math.min(1, Math.max(0, t.deadline - Date.now()) / turnLen(t));
  return `<svg class="ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="4"/>
    <circle id="ringArc" cx="18" cy="18" r="15" fill="none" stroke="${left < 0.25 ? '#ff4d6d' : '#ffc94a'}" stroke-width="4" stroke-linecap="round"
    stroke-dasharray="94.2" stroke-dashoffset="${clampOff(left)}" transform="rotate(-90 18 18)"/></svg>`;
}

function renderActions() {
  const t = S.turn, el = $('actions');
  if (!DATA) return;
  if (!t) { el.innerHTML = ''; return; }
  const p = S.players.find((x) => x.id === t.pid);
  const mine = t.pid === ME.id;
  $('turnInfo').innerHTML = `${ring(t)}<span>${mine ? 'Your turn' : `<i class="dot" style="background:${p.color}"></i>${esc(p.name)}'s turn`}</span>`;
  const turnKey = t.pid + ':' + (t.id != null ? t.id : t.deadline);
  if (seenTurn !== turnKey) {
    seenTurn = turnKey;
    if (mine) { sfx.turn(); buzz(40); }
  }
  if (!mine) {
    const note = { roll: 'is about to roll…', moving: 'is moving…', decide: t.pending && t.pending.type === 'buy' ? `is thinking about ${DATA.SQUARES[t.pending.sq].name}…` : 'is deciding…', card: 'is reading a card…', done: 'is wrapping up…' }[t.stage] || '';
    el.innerHTML = `<div class="note">${esc(p.name)} ${note} Trade while you wait!</div>`;
    return;
  }
  let h = '';
  if (t.stage === 'roll') {
    if (t.pending && t.pending.type === 'jail') {
      h += `<button class="btn gold" data-a="roll">${ico('dice')} Roll for doubles</button><button class="btn" data-a="payJail">Pay $50 bail</button>`;
      if (meP().jailFree) h += `<button class="btn" data-a="useCard">Use Get-Out card</button>`;
    } else h += `<button class="btn gold big roll" data-a="roll">${ico('dice')} Roll dice</button>`;
  } else if (t.stage === 'decide' && t.pending) {
    if (t.pending.type === 'buy') {
      const sq = DATA.SQUARES[t.pending.sq];
      h += `<button class="btn green" data-a="buy" ${t.pending.afford ? '' : 'disabled'}>Buy ${esc(sq.name)} · $${sq.price}</button><button class="btn" data-a="pass">Pass</button>`;
    } else if (t.pending.type === 'tip') {
      h += `<button class="btn gold" data-a="buyTip" ${t.pending.afford ? '' : 'disabled'}>${ico('tip')} Buy insider tip · $${t.pending.price}</button><button class="btn" data-a="pass">Walk away</button>`;
    }
  } else if (t.stage === 'done') h += `<button class="btn gold" data-a="end">End turn ${ico('arrow')}</button>`;
  else h += `<div class="note">…</div>`;
  el.innerHTML = h;
}
$('actions').onclick = (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) return;
  sfx.unlock(); sfx.click();
  b.disabled = true;
  send({ type: 'act', a: b.dataset.a });
};
// keep the timer ring ticking
setInterval(() => {
  if (!S || S.phase !== 'play' || !S.turn) return;
  const arc = document.getElementById('ringArc');
  const left = Math.min(1, Math.max(0, S.turn.deadline - Date.now()) / turnLen(S.turn));
  if (arc) { arc.setAttribute('stroke-dashoffset', clampOff(left)); arc.setAttribute('stroke', left < 0.25 ? '#ff4d6d' : '#ffc94a'); }
  if (S.turn.pid === ME.id && left > 0 && left < 0.2 && !$('sheet').classList.contains('show')) sfx.tick();
}, 1000);

function renderMe() {
  const p = meP();
  if (!p || !DATA) return;
  $('myWorth').textContent = money(p.worth);
  const mine = Object.entries(S.owners).filter(([, o]) => o.owner === ME.id);
  $('myProps').innerHTML = mine.length ? mine.map(([i, o]) => {
    const sq = DATA.SQUARES[i];
    const col = sq.type === 'city' ? DATA.REGIONS[sq.group].color : '#8b98bd';
    const canBuild = sq.type === 'city';
    return `<div class="prop ${o.mortgaged ? 'mort' : ''}"><i style="background:${col}"></i>
      <div>${esc(sq.name)} ${o.towers ? `<span class="muted small">${o.towers >= 5 ? 'skyscraper' : o.towers + ' tower' + (o.towers > 1 ? 's' : '')}</span>` : ''}</div>
      <div class="pb">${canBuild && !o.mortgaged ? `<button data-b="${i}" title="Build ($${sq.towerCost})">${ico('build')}</button>` : ''}<button data-m="${i}" title="${o.mortgaged ? 'Pay off mortgage' : 'Mortgage'}">${ico(o.mortgaged ? 'unlock' : 'bank')}</button></div></div>`;
  }).join('') : '<div class="muted small">No properties yet. Land on a city to buy it.</div>';
  const tips = (ME.tips || []);
  $('tipBox').innerHTML = tips.map((t) => `<div class="tipCard">${ico('tip')} <b>Insider tip</b> (unverified)<br>${esc(noEmoji(t.headline))}<br><span class="muted small">Expected in ~${Math.max(0, Math.round((t.at - Date.now()) / 1000))}s · trading ${esc(t.sym)} on this raises your heat</span></div>`).join('')
    + (ME.heat ? `<div class="heat">${ico('fire')} Heat ${'<i></i>'.repeat(Math.min(5, ME.heat))} regulators are watching</div>` : '');
  $('sabBtn').disabled = p.sabUsed || p.out;
  $('sabBtn').innerHTML = ico('spy') + (p.sabUsed ? ' Sabotage used this month' : ' Sabotage');
  $('log').innerHTML = S.log.slice().reverse().map((l) => `<div>${esc(noEmoji(l.text))}</div>`).join('');
}
$('myProps').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  sfx.click();
  if (b.dataset.b) send({ type: 'build', sq: +b.dataset.b });
  if (b.dataset.m) send({ type: 'mortgage', sq: +b.dataset.m });
};

function newsHTML(n) {
  const eff = Object.entries(n.effects || {}).map(([s, v]) => `<span class="chip ${v >= 0 ? 'up' : 'down'}">${esc(s)} ${v >= 0 ? '▲' : '▼'}${Math.abs(v * 100).toFixed(0)}%</span>`).join('');
  const reg = Object.entries(n.regions || {}).map(([g, k]) => `<span class="chip ${k >= 1 ? 'up' : 'down'}">${DATA.REGIONS[g].name} rent ${k >= 1 ? '▲' : '▼'}${Math.abs((k - 1) * 100).toFixed(0)}%</span>`).join('');
  const label = { rumor: 'RUMOR', debunk: 'DEBUNKED', earnings: 'EARNINGS' }[n.kind] || 'NEWS';
  return `<div class="news ${esc(n.kind)}"><div class="hl">${esc(noEmoji(n.headline))}</div><div class="bd">${esc(noEmoji(n.body))}</div>
    <div class="meta"><span class="tag ${n.live ? '' : 'off'}">${n.live ? 'LIVE AI' : 'WIRE'} · ${label}</span>${n.kind === 'rumor' ? '' : eff + reg}</div></div>`;
}
let feedShown = null;
function renderFeed() {
  const last = S.feed[S.feed.length - 1];
  if (newsOpen && $('feedS')) {
    const id = last ? last.id != null ? last.id : last.t : null;
    if (feedShown !== id || !$('feedS').children.length) { $('feedS').innerHTML = feedHTML(); feedShown = id; }
    newsSeen = last ? last.t : 0;
  }
  const unread = S.feed.filter((n) => n.t > newsSeen).length;
  $('newsCount').textContent = unread > 9 ? '9+' : unread || '';
  $('newsCount').classList.toggle('on', unread > 0);
}
const feedHTML = () => S.feed.slice().reverse().map(newsHTML).join('') || '<div class="muted small">The newswire is warming up…</div>';
$('newsIco').innerHTML = ico('news');
$('newsBtn').onclick = () => {
  sfx.unlock(); sfx.click();
  newsOpen = true; feedShown = null;
  openSheet(`<h2>${ico('news')} Market news</h2><div class="sub">Fictional, in-game stories. They move prices and city rents.</div><div id="feedS" class="feed"></div>`, () => { newsOpen = false; });
  renderFeed();
};
function wiggleNews() {
  gsap.timeline().to('#newsBtn', { rotation: -16, scale: 1.18, duration: 0.08 }).to('#newsBtn', { rotation: 14, duration: 0.08, repeat: 5, yoyo: true }).to('#newsBtn', { rotation: 0, scale: 1, duration: 0.2, ease: 'back.out(3)' });
  gsap.fromTo('#newsBtn', { boxShadow: '0 0 0 0 rgba(255,77,109,.8)' }, { boxShadow: '0 0 0 16px rgba(255,77,109,0)', duration: 0.9 });
}

// ---------------- market ----------------
function onPrices(p) {
  let first = !Object.keys(M).length;
  for (const [sym, price] of Object.entries(p)) {
    const x = M[sym];
    if (!x) { first = true; continue; }
    x.prev = x.p; x.p = price;
    x.hist.push(price); if (x.hist.length > 180) x.hist.shift();
  }
  if (first) { fetchMarket(); return; }
  renderMarket(true);
}
let mktBusy = false;
async function fetchMarket() {
  if (!S || !S.code || mktBusy) return;
  mktBusy = true;
  const r = await fetch('/market?room=' + S.code).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  if (r) { M = r; renderMarket(false); mktBusy = false; } else setTimeout(() => { mktBusy = false; fetchMarket(); }, 2000);
}
document.querySelectorAll('.mTab').forEach((b) => { b.onclick = () => { mKind = b.dataset.k; document.querySelectorAll('.mTab').forEach((x) => x.classList.toggle('on', x === b)); sfx.click(); renderMarket(false); }; });

function renderMarket(tick) {
  const el = $('market');
  const list = Object.values(M).filter((x) => x.kind === mKind);
  const p = meP();
  if (!tick || el.children.length !== list.length) {
    el.innerHTML = list.map((x) => `<div class="row" data-sym="${esc(x.sym)}">
      <div class="badge" style="background:${x.color}">${esc(x.short)}</div>
      <div class="n">${esc(x.name)}<small>${esc(x.sym)}</small></div>
      <canvas width="148" height="60"></canvas>
      <div class="px"></div><div class="hold"></div></div>`).join('');
  }
  for (const x of list) {
    const row = el.querySelector(`[data-sym="${x.sym}"]`);
    const ch = pct(x.p, x.open);
    const px = row.querySelector('.px');
    px.innerHTML = `${fmtP(x.p)}<small class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(1)}%</small>`;
    if (tick && x.prev && Math.abs(x.p / x.prev - 1) > 0.004) { px.classList.remove('fu', 'fd'); void px.offsetWidth; px.classList.add(x.p > x.prev ? 'fu' : 'fd'); setTimeout(() => px.classList.remove('fu', 'fd'), 60); }
    spark(row.querySelector('canvas'), x.hist, ch >= 0);
    const q = p && p.holdings[x.sym];
    const cost = ME.cost && ME.cost[x.sym];
    row.querySelector('.hold').textContent = q ? `You own ${q} · ${money(q * x.p)}${cost ? ` (${pct(x.p, cost) >= 0 ? '+' : ''}${pct(x.p, cost).toFixed(1)}%)` : ''}` : '';
  }
  if (sheetSym) updateTradeSheet();
}
function spark(c, h, up) {
  const g = c.getContext('2d'), w = c.width, ht = c.height;
  g.clearRect(0, 0, w, ht);
  const d = h.slice(-90); if (d.length < 2) return;
  const mn = Math.min(...d), mx = Math.max(...d), rg = mx - mn || 1;
  const col = up ? '#2be38b' : '#ff4d6d';
  g.beginPath();
  d.forEach((v, i) => { const x = (i / (d.length - 1)) * w, y = ht - 4 - ((v - mn) / rg) * (ht - 8); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = col; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
  g.lineTo(w, ht); g.lineTo(0, ht); g.closePath();
  const grad = g.createLinearGradient(0, 0, 0, ht); grad.addColorStop(0, col + '55'); grad.addColorStop(1, col + '00');
  g.fillStyle = grad; g.fill();
}
$('market').onclick = (e) => { const r = e.target.closest('.row'); if (r) { sfx.unlock(); sfx.click(); openTrade(r.dataset.sym); } };

// ---------------- sheets ----------------
let sheetSym = null, sheetQty = 1, sheetClose = null;
let sheetTok = 0;
function setSheet(html) { $('sheetCard').innerHTML = html; }
function openSheet(html, onClose) { sheetTok++; gsap.killTweensOf('#sheetCard'); if (sheetClose) sheetClose(); sheetClose = onClose || null; $('sheetCard').onclick = null; $('sheetCard').scrollTop = 0; $('sheetCard').innerHTML = html; $('sheet').classList.add('show'); gsap.fromTo('#sheetCard', { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'back.out(1.6)' }); }
function closeSheet() { const tok = ++sheetTok; sheetSym = null; if (sheetClose) { sheetClose(); sheetClose = null; } gsap.killTweensOf('#sheetCard'); gsap.to('#sheetCard', { y: 40, opacity: 0, duration: 0.18, onComplete: () => { if (tok === sheetTok) $('sheet').classList.remove('show'); } }); }
$('sheet').onclick = (e) => { if (e.target.id === 'sheet') closeSheet(); };

function openTrade(sym) {
  sheetSym = sym; sheetQty = 1;
  const x = M[sym];
  openSheet(`<h2><span class="badge" style="background:${x.color}">${esc(x.short)}</span>${esc(x.name)}</h2>
    <div class="sub">${x.kind === 'crypto' ? 'Crypto · very volatile' : 'Stock'} · fee 0.5% · prices are simulated</div>
    <div class="bigPrice" id="tPrice"></div><canvas id="tSpark" width="840" height="160" style="width:100%;height:80px;margin:8px 0"></canvas>
    <div class="qtyRow" id="tQty">${[1, 5, 10, 25, 'MAX'].map((q) => `<button data-q="${q}">${q === 'MAX' ? 'MAX' : '×' + q}</button>`).join('')}</div>
    <div class="sub" id="tInfo"></div>
    <div class="sheetBtns"><button class="btn green" id="tBuy">Buy</button><button class="btn red" id="tSell">Sell</button></div>`);
  $('tQty').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sfx.click(); sheetQty = b.dataset.q === 'MAX' ? 'MAX' : +b.dataset.q; updateTradeSheet(); };
  $('tBuy').onclick = () => doTrade(1);
  $('tSell').onclick = () => doTrade(-1);
  updateTradeSheet();
}
function maxBuy(x) { const p = meP(); return Math.max(0, Math.floor(p.cash / (x.p * 1.005))); }
function updateTradeSheet() {
  const x = M[sheetSym]; if (!x || !$('tPrice')) return;
  const p = meP(), own = (p && p.holdings[x.sym]) || 0;
  const ch = pct(x.p, x.open);
  $('tPrice').innerHTML = `$${fmtP(x.p)} <span class="${ch >= 0 ? 'up' : 'down'}" style="font-size:16px">${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(2)}% this month</span>`;
  spark($('tSpark'), x.hist, ch >= 0);
  const q = sheetQty === 'MAX' ? maxBuy(x) : sheetQty;
  [...$('tQty').children].forEach((b) => b.classList.toggle('on', String(sheetQty) === b.dataset.q));
  const sq = Math.min(q, own);
  $('tInfo').innerHTML = `Buy ${q} ≈ <b>${money(q * x.p * 1.005)}</b> · Sell ${sq} ≈ <b>${money(sq * x.p * 0.995)}</b> · You own <b>${own}</b> (${money(own * x.p)}) · Cash ${money(p.cash)}`;
  const blocked = p.jail ? 'No trading from jail' : isFrozen(p) ? 'Frozen by audit' : '';
  $('tBuy').disabled = !!blocked || q < 1 || q * x.p * 1.005 > p.cash; $('tSell').disabled = !!blocked || !own;
  if (blocked) $('tInfo').innerHTML += `<br><span class="down">${blocked}</span>`;
}
function doTrade(dir) {
  const x = M[sheetSym], p = meP();
  let q = sheetQty === 'MAX' ? (dir > 0 ? maxBuy(x) : p.holdings[x.sym] || 0) : sheetQty;
  if (dir < 0) q = Math.min(q, p.holdings[x.sym] || 0);
  if (!q) return;
  send({ type: 'trade', sym: x.sym, qty: dir * q }, (r) => { if (!r || !r.error) { sfx.trade(); buzz(15); toast(`${dir > 0 ? 'Bought' : 'Sold'} ${q} ${x.sym} @ $${fmtP(x.p)}`, 'good'); } });
}

// sabotage
$('sabBtn').onclick = () => {
  sfx.unlock(); sfx.click();
  const rivals = S.players.filter((p) => p.id !== ME.id && !p.out);
  let kind = 'rumor', target = rivals[0] && rivals[0].id, sym = (() => { const k = Object.keys(M); return k[Math.floor(Math.random() * k.length)]; })(), up = Math.random() < 0.5;
  const draw = (first) => {
    const noTgt = kind !== 'rumor' && !target, poor = (meP() ? meP().cash : 0) < SAB[kind];
    (first ? openSheet : setSheet)(`<h2>${ico('spy')} Sabotage</h2><div class="sub">One per month. The cost goes into the Free Parking pot.</div>
      ${[['rumor', 'Spread a rumor', 'An AI-written rumor moves one asset for ~25s, then gets debunked.'], ['snitch', 'Snitch', 'Report a rival. If they traded on a tip, they are busted. If not, you pay them $200.'], ['audit', 'Call an audit', 'Freeze a rival\'s trading for 30 seconds.']]
        .map(([k, t, d]) => `<button class="opt ${k === kind ? 'on' : ''}" data-k="${k}">${ico(k)}<div><b>${t} · $${SAB[k]}</b><span>${d}</span></div></button>`).join('')}
      ${kind === 'rumor'
        ? `<div class="pick" id="sSym">${Object.keys(M).map((s) => `<button class="${s === sym ? 'on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
           <div class="pick" id="sDir"><button class="${up ? 'on' : ''}" data-d="1">${ico('pump')} Pump it</button><button class="${!up ? 'on' : ''}" data-d="0">${ico('dump')} Dump it</button></div>`
        : `<div class="pick" id="sTgt">${rivals.map((r) => `<button class="${r.id === target ? 'on' : ''}" data-t="${esc(r.id)}">${thumb(r.avatar, 'mini')} ${esc(r.name)}</button>`).join('')}</div>`}
      <button class="btn danger" id="sGo" style="margin-top:12px" ${noTgt || poor ? 'disabled' : ''}>Do it · $${SAB[kind]}</button>`);
    $('sheetCard').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k) { kind = b.dataset.k; sfx.click(); draw(); }
      else if (b.dataset.s) { sym = b.dataset.s; sfx.click(); draw(); }
      else if (b.dataset.d) { up = b.dataset.d === '1'; sfx.click(); draw(); }
      else if (b.dataset.t) { target = b.dataset.t; sfx.click(); draw(); }
      else if (b.id === 'sGo' && !b.disabled) { send({ type: 'sabotage', kind, target, sym, up }, (r) => { if (!r || !r.error) { closeSheet(); sfx.tip(); } }); }
    };
  };
  draw(true);
};

// tab bar (phones)
document.querySelectorAll('#tabbar button').forEach((b) => {
  b.onclick = () => {
    sfx.unlock(); sfx.click();
    document.querySelectorAll('#tabbar button').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('#layout .pane').forEach((p) => p.classList.toggle('show', p.dataset.pane === b.dataset.tab));
    if (board && S && S.phase === 'play') board.setActive(b.dataset.tab === 'board' || innerWidth >= 1000);
    if (b.dataset.tab === 'board') setTimeout(() => board && board.resize(), 30);
    if (b.dataset.tab === 'market') renderMarket(false);
  };
});
document.querySelectorAll('.ti').forEach((e) => { e.innerHTML = ico(e.dataset.i); });
$('muteBtn').innerHTML = ico(sfx.muted ? 'mute' : 'sound');
$('muteBtn').onclick = () => { sfx.unlock(); const m = sfx.toggleMute(); $('muteBtn').innerHTML = ico(m ? 'mute' : 'sound'); };
// ---------------- how to play ----------------
const HOW = [
  ['Goal', 'Be the richest player after 12 months (one round = one month). Net worth = cash + cities + towers + shares, minus loans.'],
  ['Your turn', 'Tap <b>Roll</b>. Land on a free city to buy it, or pay rent if someone owns it. Pass the Opening Bell to collect $200.'],
  ['Regions', 'Each colour is a region. Own a whole region to double its rent and build towers, which raise rent a lot.'],
  ['The market (any time)', 'Open <b>Market</b> to buy and sell stocks and crypto, even on other players\' turns. Prices move every second.'],
  ['AI news', 'Every minute or so the AI writes breaking news that moves prices. When the news button wiggles, read it fast and trade before others do.'],
  ['Insider tips', 'Land on a <b>Back Alley</b> square to buy a tip about future news. Trading on it is risky: you might get caught and sent to jail.'],
  ['Sabotage', 'Spend cash to spread a rumor that moves a price for a short time, freeze a rival with an audit, or snitch on someone trading on a tip.'],
  ['Jail', 'Pay $50, roll doubles, or use a card to get out. You can still trade stocks while in jail.'],
];
function showHow() {
  sfx.unlock(); sfx.click();
  openSheet(`<h2>How to play</h2><p class="muted small">The quick version. You'll get it after a couple of turns.</p>
    <ol class="howList">${HOW.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ol>
    <button class="btn gold big" id="howOk" style="width:100%">Got it</button>`);
  $('howOk').onclick = closeSheet;
}
$('howBtn').onclick = showHow;
$('helpBtn').onclick = showHow;
$('musicBtn').innerHTML = ico('music');
$('musicBtn').classList.toggle('off', localStorage.getItem('br_music') === '0');
$('musicBtn').onclick = () => { sfx.unlock(); const on = sfx.toggleMusic(); $('musicBtn').classList.toggle('off', !on); };
$('potBox').querySelector('.potI').innerHTML = ico('parking');

// ---------------- effects ----------------
function toast(text, kind = 'info') {
  const d = document.createElement('div');
  d.className = 'toast ' + kind; d.textContent = noEmoji(text);
  const box = $('toasts');
  if (endDone || document.hidden) return;
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => d.remove(), 4500);
  gsap.fromTo(d, { y: -20, opacity: 0, scale: 0.9 }, { y: 0, opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' });
  gsap.to(d, { opacity: 0, y: -10, delay: 3.2, duration: 0.4, onComplete: () => d.remove() });
}
function flash(color, a = 0.35) { gsap.fromTo('#flash', { background: color, opacity: a }, { opacity: 0, duration: 0.8 }); }
function floatMoney(pid, amount) {
  const at = board && board.screenPos(pid);
  if (!at) return;
  const d = document.createElement('div');
  d.className = 'money'; d.textContent = (amount >= 0 ? '+' : '-') + money(Math.abs(amount)).replace('-', '');
  d.style.color = amount >= 0 ? '#2be38b' : '#ff4d6d';
  d.style.left = at.x + 'px'; d.style.top = at.y + 'px';
  $('fxLayer').appendChild(d);
  gsap.fromTo(d, { y: 0, opacity: 0, scale: 0.6 }, { y: -50, opacity: 1, scale: 1.1, duration: 0.6, ease: 'back.out(2)' });
  gsap.to(d, { opacity: 0, y: -80, delay: 1.1, duration: 0.5, onComplete: () => d.remove() });
}
function rollDice(d) {
  sfx.dice(); buzz([20, 30, 20]);
  if (board) board.roll(d);
}
function showCard(deck, text) {
  sfx.card();
  const c = $('cardFlip');
  c.querySelector('.deck').textContent = deck === 'wire' ? 'Market Wire' : 'Boardroom';
  c.querySelector('.ctext').textContent = noEmoji(text);
  c.querySelector('.flipFront').innerHTML = deck === 'wire' ? 'MARKET<br>WIRE' : 'BOARD<br>ROOM';
  c.querySelector('.flipFront').className = 'flipFront ' + deck;
  c.style.display = 'grid';
  const inner = c.querySelector('.flipInner');
  gsap.killTweensOf(inner);
  gsap.timeline()
    .fromTo(inner, { y: 300, rotationY: 0, scale: 0.6, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.4)' })
    .to(inner, { rotationY: 180, duration: 0.6, ease: 'power2.inOut' }, '+=0.15')
    .to(inner, { y: -40, opacity: 0, scale: 0.85, duration: 0.35, delay: 2.2, onComplete: () => { c.style.display = 'none'; } });
}
function breaking(n) {
  const el = $('breaking');
  const label = { rumor: 'RUMOR', debunk: 'DEBUNKED', earnings: 'EARNINGS' }[n.kind] || 'BREAKING NEWS';
  const eff = n.kind === 'rumor' ? '' : Object.entries(n.effects || {}).map(([s, v]) => `<span class="chip ${v >= 0 ? 'up' : 'down'}">${esc(s)} ${v >= 0 ? '▲' : '▼'}${Math.abs(v * 100).toFixed(0)}%</span>`).join('');
  el.innerHTML = `<div class="bh" style="background:${n.kind === 'rumor' ? '#c98a00' : n.kind === 'debunk' ? '#3b4766' : n.kind === 'earnings' ? '#7c3fd6' : ''}">${label}<span class="live">${n.live ? 'LIVE AI' : 'WIRE'}</span></div>
    <div class="bb"><div class="hl">${esc(noEmoji(n.headline))}</div><div class="bd muted small">${esc(noEmoji(n.body))}</div><div class="eff">${eff}</div></div>`;
  el.style.display = 'block';
  gsap.killTweensOf(el);
  gsap.fromTo(el, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out' });
  gsap.to(el, { opacity: 0, y: 20, delay: 8, duration: 0.5, onComplete: () => { el.style.display = 'none'; } });
}

// how a news item hits me: dollars on my holdings, and how big the move is overall
function newsMood(item) {
  const p = meP(); let mine = 0, tot = 0;
  for (const [sym, v] of Object.entries(item.effects || {})) { tot += v; const q = p && p.holdings[sym]; if (q && M[sym]) mine += q * M[sym].p * v; }
  return { mine, tot };
}
function shake() { gsap.fromTo('#stage', { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1,0.3)' }); }

function onFx(e) {
  if (!S) return;
  const me = e.id === ME.id;
  switch (e.t) {
    case 'roll': rollDice(e.d); break;
    case 'move': if (board) board.hop(e.id, e.path, () => sfx.land(), e.jump); break;
    case 'pay': {
      if (e.to !== 'bank' && e.to !== 'pot') floatMoney(e.to, e.amount);
      if (e.from !== 'bank') floatMoney(e.from, -e.amount);
      if (e.to === ME.id) { sfx.kaching(); buzz(25); } else if (e.from === ME.id) { if (e.amount >= 100) sfx.loss(); else sfx.pay(); buzz(40); }
      break;
    }
    case 'buy': if (me) { sfx.buy(); setTimeout(() => sfx.kaching(), 250); buzz(30); flash('#ffc94a', 0.18); } else sfx.kaching(); board && board.flash(e.sq); break;
    case 'card': showCard(e.deck, e.text); break;
    case 'jail': sfx.jail(); if (me) { flash('#ff4d6d'); buzz([80, 40, 80]); toast('Off to jail!', 'bad'); } break;
    case 'free': if (me) toast('You are out of jail', 'good'); break;
    case 'busted': sfx.siren(); setTimeout(() => sfx.loss(), 900); flash('#4da3ff', 0.5); setTimeout(() => flash('#ff4d6d', 0.5), 250); toast(`${nameOf(e.id)} BUSTED for insider trading! ${money(e.lost)} seized`, 'bad'); if (me) buzz([200, 100, 200]); break;
    case 'news': {
      sfx.news(); breaking(e.item); wiggleNews();
      const { mine, tot } = newsMood(e.item);
      const good = mine > 30 || (Math.abs(mine) <= 30 && tot >= 0.08);
      const bad = mine < -30 || (Math.abs(mine) <= 30 && tot <= -0.08);
      if (good) setTimeout(() => sfx.kaching(), 450);
      if (bad) { setTimeout(() => sfx.loss(), 450); if (Object.values(e.item.effects || {}).some((v) => v <= -0.1)) { sfx.crash(); shake(); } }
      if (mine && Math.abs(mine) > 30) floatMoney(ME.id, mine);
      break;
    }
    case 'shock': toast(`${e.sym} ${e.pct >= 0 ? 'jumps' : 'drops'} ${Math.abs(e.pct * 100).toFixed(0)}%`, e.pct >= 0 ? 'good' : 'bad'); break;
    case 'trade': {
      if (!me) { const p = S.players.find((x) => x.id === e.id); if (p) toast(`${p.name} ${e.qty > 0 ? 'bought' : 'sold'} ${Math.abs(e.qty)} ${e.sym}`); if (e.qty > 0) sfx.kaching(); }
      break;
    }
    case 'audit': if (me) { toast(`${nameOf(e.by)} called an audit on you. Trading frozen 30s!`, 'bad'); sfx.loss(); buzz(100); } else toast(`${nameOf(e.id)}'s account is frozen`); break;
    case 'build': sfx.build(); setTimeout(() => sfx.kaching(), 300); board && board.flash(e.sq); break;
    case 'month': sfx.bell(); toast(`${e.month} begins${[3, 6, 9, 12].includes(e.round) ? ' · earnings season at month end' : ''}`, 'good');
      gsap.fromTo('#monthName', { scale: 1.6, color: '#ffc94a' }, { scale: 1, color: '#eaf0ff', duration: 0.8, ease: 'back.out(2)' }); break;
    case 'recap': toast(`${e.month} recap: ${noEmoji(e.text)}`, 'info'); break;
    case 'bankrupt': toast(`${nameOf(e.id)} is bankrupt!`, 'bad'); sfx.crash(); sfx.loss(); shake(); break;
    case 'chat': toast(`${nameOf(e.id)}: ${e.text}`); break;
    default: break;
  }
}

// tap a square on the board: photo card with prices and rents
function showSquare(i) {
  if (!DATA) return;
  const sq = DATA.SQUARES[i], o = S && S.owners[i];
  if (!sq) return;
  sfx.click();
  const reg = sq.type === 'city' ? DATA.REGIONS[sq.group] : null;
  const owner = o && S.players.find((p) => p.id === o.owner);
  const img = sq.type === 'city' ? `/art/cities/${slugify(sq.name)}.jpg` : { airport: '/art/icons/airport.png', tax: '/art/icons/tax.png', utility: /Power/.test(sq.name) ? '/art/icons/power.png' : '/art/icons/data.png' }[sq.type];
  const rents = sq.rent ? ['Rent', '1 tower', '2 towers', '3 towers', '4 towers', 'Skyscraper'].map((l, k) => `<div class="${o && o.towers === k ? 'on' : ''}"><span>${l}</span><b>$${sq.rent[k]}</b></div>`).join('') : '';
  const mult = reg && S.regionMult[sq.group];
  openSheet(`<div class="sqPhoto" style="--c:${reg ? reg.color : '#2f6bff'}">${img ? `<img src="${img}" onerror="this.remove()" alt="">` : ''}<div class="sqName">${esc(sq.name)}<small>${reg ? reg.name : { airport: 'Airport', utility: 'Utility', tax: 'Tax', wire: 'Card deck', boardroom: 'Card deck', alley: 'Insider tips' }[sq.type] || ''}</small></div></div>
    <div class="sqInfo">${sq.price ? `<div><span>Price</span><b>$${sq.price}</b></div>` : ''}${sq.amount ? `<div><span>Pay</span><b>$${sq.amount}</b></div>` : ''}
      ${sq.towerCost ? `<div><span>Tower cost</span><b>$${sq.towerCost}</b></div>` : ''}${sq.mortgage ? `<div><span>Mortgage</span><b>$${sq.mortgage}</b></div>` : ''}
      <div><span>Owner</span><b style="color:${owner ? owner.color : 'inherit'}">${owner ? esc(owner.name) + (o.mortgaged ? ' (mortgaged)' : '') : sq.price ? 'For sale' : '—'}</b></div>
      ${mult && Math.abs(mult - 1) > 0.01 ? `<div><span>News effect on rent</span><b class="${mult > 1 ? 'up' : 'down'}">${mult > 1 ? '+' : '−'}${Math.round(Math.abs(mult - 1) * 100)}%</b></div>` : ''}</div>
    ${rents ? `<div class="rents">${rents}</div><div class="sub" style="margin-top:8px">Own every city in ${reg.name} to double the base rent and build towers.</div>` : ''}`);
}
const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---------------- end ----------------
let endDone = false;
function endScreen() {
  if (endDone || !S || !S.result) return;
  endDone = true; $('toasts').innerHTML = '';
  const r = S.result;
  closeSheet(); $('cardFlip').style.display = 'none'; gsap.killTweensOf($('cardFlip').querySelector('.flipInner'));
  if (board) board.setActive(false);
  show('end');
  sfx.win(); sfx.music(false);
  const order = [1, 0, 2].filter((k) => r.ranking[k]);
  const H = [150, 200, 110];
  $('podium').innerHTML = order.map((k) => { const p = r.ranking[k]; return `<div class="pod">${thumb(p.avatar, 'av')}<div class="nm">${esc(p.name)}</div><div class="w">${money(p.worth)}</div>
    <div class="bar" style="height:${H[order.indexOf(k)]}px;background:linear-gradient(180deg,${p.color},${p.color}88)">${k + 1}</div></div>`; }).join('');
  gsap.from('.pod .bar', { height: 0, duration: 0.9, ease: 'power3.out', stagger: 0.15 });
  gsap.from('.pod .av', { y: -60, opacity: 0, duration: 0.6, delay: 0.6, ease: 'bounce.out', stagger: 0.15 });
  drawChart();
  drawRoast();
  confetti();
}
function drawChart() {
  const c = $('worthChart'), g = c.getContext('2d'), W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  const hist = S.history; if (!hist.length) return;
  const all = hist.flatMap((h) => Object.values(h.worth)); const mx = Math.max(...all, 1), mn = Math.min(...all, 0);
  g.font = '12px Inter'; g.fillStyle = '#8b98bd';
  hist.forEach((h, i) => g.fillText(h.month, 30 + (i / Math.max(1, hist.length - 1)) * (W - 60) - 10, H - 6));
  for (const p of S.players) {
    g.beginPath();
    hist.forEach((h, i) => { const x = 30 + (i / Math.max(1, hist.length - 1)) * (W - 60), y = H - 24 - ((h.worth[p.id] - mn) / (mx - mn || 1)) * (H - 40); i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = p.color; g.lineWidth = 3; g.stroke();
  }
}
function drawRoast() {
  const r = S.result; if (!r) return;
  $('roast').innerHTML = r.roast
    ? `<div class="muted small">${r.roastLive ? 'LIVE AI · closing segment' : 'Closing segment'}</div>` + r.ranking.map((p) => `<div><b style="color:${p.color}">${esc(p.name)}:</b> ${esc(noEmoji(r.roast[p.id] || ''))}</div>`).join('')
    : '<div class="muted">The anchor is writing the closing segment…</div>';
}
$('againBtn').onclick = () => { sessionStorage.removeItem('br_seat'); location.href = '/'; };
function confetti() {
  const c = $('confetti'), g = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const cols = ['#ffc94a', '#2be38b', '#4da3ff', '#ff4d6d', '#b46bff'];
  const bits = Array.from({ length: 160 }, () => ({ x: Math.random() * c.width, y: -20 - Math.random() * c.height * 0.5, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6.28, s: 6 + Math.random() * 6, c: cols[Math.floor(Math.random() * 5)] }));
  let f = 0;
  (function step() {
    g.clearRect(0, 0, c.width, c.height);
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.r += 0.1; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); g.restore(); }
    if (++f < 260) requestAnimationFrame(step); else g.clearRect(0, 0, c.width, c.height);
  })();
}

// debugging / bot testing hook
window.__br = { get S() { return S; }, get ME() { return ME; }, get M() { return M; }, send, socket };
