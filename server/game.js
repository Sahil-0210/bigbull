// One BIGBULL room: lobby, the board rules, the live market, AI news, tips, police and sabotage.
// The server is the only authority; clients send intents and animate what comes back.
const { SQUARES, REGIONS } = require('./board');
const { ASSETS } = require('./assets');
const { MARKET_WIRE, BOARDROOM } = require('./cards');
const { Market } = require('./market');
const AI = require('./ai');
const Bot = require('./bot');
const Stats = require('./stats');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ROUNDS = 12;
const START_CASH = 1500;
const SALARY = 200;
const JAIL_FINE = 50;
const TURN_MS = 40000;
const TIP_COST = 100;
const FEE = 0.005; // trading fee
const SAB = { rumor: 150, snitch: 100, audit: 200 };
const COLORS = ['#ff4d6d', '#2be38b', '#4da3ff', '#ffc94a', '#b46bff', '#ff8a3d'];
const TOKENS = ['bull', 'rocket', 'car', 'diamond', 'briefcase', 'crown'];

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const id = () => Math.random().toString(36).slice(2, 10);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

const own = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
class Room {
  constructor(code, io, onEmpty) {
    this.code = code; this.io = io; this.onEmpty = onEmpty;
    this.players = []; // seat order
    this.hostId = null;
    this.phase = 'lobby';
    this.round = 1;
    this.market = new Market();
    this.feed = []; this.log = [];
    this.owners = {}; // square index -> { owner, towers, mortgaged }
    this.pot = 0;
    this.regionMult = {}; // region id -> rent multiplier this month
    this.tips = []; // pending insider tips
    this.timers = [];
    this.history = []; // net worth per month
  }

  // ---------------- people ----------------
  join(socket, info, token) {
    clearTimeout(this.emptyTimer);
    let p = typeof token === 'string' && token && this.players.find((x) => x.token === token);
    if (p) { p.sid = socket.id; p.connected = true; Stats.joined(this.code, p.name, socket.data.device || 'computer', true); }
    else {
      if (this.phase !== 'lobby') return { error: 'That game already started.' };
      if (this.players.length >= 6) return { error: 'Room is full (6 players max).' };
      const used = new Set(this.players.map((x) => x.color));
      const idx = this.players.length;
      p = {
        id: id(), token: id() + id(), sid: socket.id, connected: true,
        name: String(info.name || 'Trader').replace(/[<>]/g, '').slice(0, 14) || 'Trader',
        color: COLORS.find((c) => !used.has(c)) || COLORS[idx % 6],
        avatar: TOKENS.includes(info.avatar) && !this.players.some((x) => x.avatar === info.avatar) ? info.avatar : TOKENS.find((t) => !this.players.some((x) => x.avatar === t)),
        cash: START_CASH, pos: 0, jail: 0, jailFree: 0, holdings: {}, cost: {}, tipLots: [], heat: 0,
        frozenUntil: 0, sabRound: 0, out: false,
        stats: { jailed: 0, tipTrades: 0, sabotages: 0, rentPaid: 0, rentGot: 0 },
      };
      this.players.push(p);
      if (!this.hostId) this.hostId = p.id;
      Stats.joined(this.code, p.name, socket.data.device || 'computer', false);
    }
    socket.join(this.code);
    socket.data.room = this.code; socket.data.pid = p.id;
    this.sync();
    return { ok: true, code: this.code, pid: p.id, token: p.token };
  }

  leave(socket) {
    const p = this.players.find((x) => x.sid === socket.id);
    if (!p || p.sid !== socket.id) return;
    p.connected = false;
    if (this.phase === 'lobby') {
      this.players = this.players.filter((x) => x !== p);
      if (this.hostId === p.id) { const h = this.players.find((x) => !x.bot); this.hostId = h && h.id; }
    } else {
      this.say(`${p.name} disconnected`);
      if (this.hostId === p.id) { const h = this.players.find((x) => x.connected && !x.bot); if (h) this.hostId = h.id; }
    }
    if (!this.players.some((x) => x.connected && !x.bot)) {
      clearTimeout(this.emptyTimer);
      this.emptyTimer = setTimeout(() => { if (!this.players.some((x) => x.connected && !x.bot)) { this.stop(); this.onEmpty(this.code); } }, this.phase === 'lobby' ? 30000 : 180000);
      return;
    }
    this.sync();
  }

  addBot(pid) {
    if (pid !== this.hostId || this.phase !== 'lobby') return 'Only the host can add bots';
    if (this.players.length >= 6) return 'Room is full';
    const used = new Set(this.players.map((x) => x.color));
    const p = {
      id: id(), token: id() + id(), sid: null, connected: true, bot: true,
      name: Bot.botName(this.players.map((x) => x.name)),
      color: COLORS.find((c) => !used.has(c)) || COLORS[this.players.length % 6],
      avatar: TOKENS.find((t) => !this.players.some((x) => x.avatar === t)),
      cash: START_CASH, pos: 0, jail: 0, jailFree: 0, holdings: {}, cost: {}, tipLots: [], heat: 0,
      frozenUntil: 0, sabRound: 0, out: false,
      stats: { jailed: 0, tipTrades: 0, sabotages: 0, rentPaid: 0, rentGot: 0 },
    };
    this.players.push(p);
    Stats.botAdded(this.code);
    this.sync();
    return null;
  }
  removeBot(pid, botId) {
    if (pid !== this.hostId || this.phase !== 'lobby') return 'Only the host can remove bots';
    this.players = this.players.filter((x) => !(x.bot && x.id === botId));
    this.sync();
    return null;
  }

  byId(pid) { return this.players.find((x) => x.id === pid); }

  // ---------------- output ----------------
  fx(ev) { this.io.to(this.code).emit('fx', ev); }
  say(text) { this.log.push({ t: Date.now(), text }); if (this.log.length > 40) this.log.shift(); }
  toast(p, text, kind = 'info') { if (p && p.sid) this.io.to(p.sid).emit('toast', { text, kind }); }

  publicState() {
    return {
      code: this.code, phase: this.phase, hostId: this.hostId, round: this.round, month: MONTHS[this.round - 1], rounds: ROUNDS,
      turn: this.turn ? { pid: this.turn.pid, stage: this.turn.stage, pending: this.turn.pending, dice: this.turn.dice, deadline: this.turn.deadline } : null,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, color: p.color, avatar: p.avatar, cash: Math.round(p.cash), pos: p.pos, jail: p.jail, jailFree: p.jailFree,
        holdings: p.holdings, frozen: p.frozenUntil > Date.now() ? p.frozenUntil : 0, out: p.out, connected: p.connected,
        worth: Math.round(this.worth(p)), sabUsed: p.sabRound === this.round, bot: !!p.bot,
      })),
      owners: this.owners, pot: this.pot, regionMult: this.regionMult, feed: this.feed.slice(-25), log: this.log.slice(-12),
      history: this.history, result: this.result || null, ai: AI.aiEnabled(),
    };
  }

  sync() {
    this.io.to(this.code).emit('state', this.publicState());
    for (const p of this.players) {
      if (!p.sid) continue;
      this.io.to(p.sid).emit('me', {
        id: p.id, heat: p.heat, cost: p.cost,
        tips: this.tips.filter((t) => t.pid === p.id && !t.done).map((t) => ({ id: t.id, headline: t.item.headline, sym: t.sym, dir: t.dir, at: t.at })),
      });
    }
  }

  // ---------------- money ----------------
  worth(p) {
    let w = p.cash;
    for (const [sym, q] of Object.entries(p.holdings)) w += q * this.market.price(sym);
    for (const [i, o] of Object.entries(this.owners)) {
      if (o.owner !== p.id) continue;
      const sq = SQUARES[i];
      w += o.mortgaged ? sq.price - sq.mortgage : sq.price + (o.towers || 0) * (sq.towerCost || 0);
    }
    return w;
  }

  // pay from p to `to` (player or null = bank / pot). Raises money if short.
  pay(p, amount, to, why, toPot = false) {
    amount = Math.round(amount);
    if (amount <= 0) return;
    if (p.cash < amount) this.raise(p, amount);
    const paid = Math.min(amount, Math.max(0, p.cash));
    p.cash -= amount;
    if (to) to.cash += paid; else if (toPot) this.pot += paid;
    this.fx({ t: 'pay', from: p.id, to: to ? to.id : toPot ? 'pot' : 'bank', amount, why });
    if (p.cash < 0) this.bankrupt(p, to);
  }
  gain(p, amount, why) {
    amount = Math.round(amount);
    if (!amount) return;
    p.cash += amount;
    this.fx({ t: 'pay', from: 'bank', to: p.id, amount, why });
  }
  // sell holdings, then mortgage properties, until cash >= need
  raise(p, need) {
    for (const sym of Object.keys(p.holdings)) {
      while (p.cash < need && p.holdings[sym] > 0) {
        const q = Math.min(p.holdings[sym], Math.ceil((need - p.cash) / Math.max(0.01, this.market.price(sym) * (1 - FEE))));
        this.trade(p, sym, -q, true);
      }
    }
    for (const [i, o] of Object.entries(this.owners)) {
      if (p.cash >= need) break;
      if (o.owner === p.id && !o.mortgaged) {
        p.cash += (o.towers || 0) * ((SQUARES[i].towerCost || 0) / 2); o.towers = 0;
        o.mortgaged = true; p.cash += SQUARES[i].mortgage;
        this.say(`${p.name} mortgaged ${SQUARES[i].name}`);
      }
    }
  }
  bankrupt(p, creditor) {
    p.out = true;
    for (const [i, o] of Object.entries(this.owners)) if (o.owner === p.id) { if (creditor) o.owner = creditor.id; else delete this.owners[i]; }
    p.cash = 0;
    this.say(`💥 ${p.name} went bankrupt!`);
    this.fx({ t: 'bankrupt', id: p.id });
    p.holdings = {}; p.tipLots = []; p.jail = 0;
    if (this.players.filter((x) => !x.out).length <= 1) return this.finish();
    if (this.turn && this.turn.pid === p.id) { this.turn.stage = 'done'; this.turn.pending = null; this.later(() => { if (this.turn && this.turn.pid === p.id) this.nextTurn(); }, 0); }
  }

  // ---------------- game flow ----------------
  start(pid) {
    if (pid !== this.hostId || this.phase !== 'lobby' || this.players.length < 2) return;
    this.phase = 'play';
    this.startedAt = Date.now();
    Stats.gameStarted(this.code, this.players.filter((x) => !x.bot).length, this.players.filter((x) => x.bot).length);
    this.order = this.players.map((p) => p.id);
    this.wire = shuffle(MARKET_WIRE); this.board = shuffle(BOARDROOM);
    this.say('🔔 The market is open. Good luck!');
    this.timers.push(setInterval(() => this.tickMarket(), 1000));
    if (this.players.some((x) => x.bot)) this.timers.push(setInterval(() => { try { Bot.tick(this); } catch (e) { console.error('bot', e); } }, 700));
    this.scheduleNews(12000);
    this.beginTurn(this.order[0]);
  }

  stop() { this.dead = true; for (const t of this.timers) { clearInterval(t); clearTimeout(t); } this.timers = []; clearTimeout(this.turnTimer); }
  later(fn, ms) { if (this.dead) return 0; const t = setTimeout(() => { if (this.phase === 'play' && !this.dead) fn(); }, ms); this.timers.push(t); return t; }

  beginTurn(pid) {
    const p = this.byId(pid);
    if (!p || p.out) return this.nextTurnFrom(pid);
    this.turn = { pid, stage: 'roll', pending: null, dice: null, doubles: 0, deadline: Date.now() + TURN_MS };
    if (p.jail > 0) this.turn.pending = { type: 'jail' };
    this.armTimer();
    this.sync();
  }

  armTimer() {
    clearTimeout(this.turnTimer);
    this.turn.deadline = Date.now() + TURN_MS;
    this.turnTimer = setTimeout(() => this.autoplay(), TURN_MS);
  }

  // the player ran out of time: do the safe thing
  autoplay() {
    if (this.phase !== 'play' || !this.turn) return;
    const pid = this.turn.pid;
    if (this.turn.stage === 'roll') this.act(pid, { a: 'roll' });
    else if (this.turn.stage === 'decide') this.act(pid, { a: 'pass' });
    else if (this.turn.stage === 'done') this.act(pid, { a: 'end' });
    if (this.turn && this.turn.pid === pid) this.armTimer();
  }

  // turn actions from the current player
  act(pid, m) {
    if (this.phase !== 'play' || !this.turn || this.turn.pid !== pid) return;
    const p = this.byId(pid), t = this.turn;
    switch (m.a) {
      case 'roll': if (t.stage === 'roll') this.roll(p); break;
      case 'payJail':
        if (t.stage === 'roll' && p.jail > 0) { this.pay(p, JAIL_FINE, null, 'Bail', true); if (p.out) break; p.jail = 0; t.pending = null; this.say(`${p.name} posted bail`); this.fx({ t: 'free', id: p.id }); }
        break;
      case 'useCard':
        if (t.stage === 'roll' && p.jail > 0 && p.jailFree > 0) { p.jailFree--; p.jail = 0; t.pending = null; this.say(`${p.name} used a Get Out card`); this.fx({ t: 'free', id: p.id }); }
        break;
      case 'buy':
        if (t.stage === 'decide' && t.pending && t.pending.type === 'buy') {
          const sq = SQUARES[t.pending.sq];
          if (p.cash >= sq.price && !this.owners[sq.i]) {
            p.cash -= sq.price; this.owners[sq.i] = { owner: p.id, towers: 0, mortgaged: false };
            this.say(`🏙️ ${p.name} bought ${sq.name} for ${money(sq.price)}`);
            this.fx({ t: 'buy', id: p.id, sq: sq.i, amount: sq.price });
            this.afterResolve();
          }
        }
        break;
      case 'buyTip':
        if (t.stage === 'decide' && t.pending && t.pending.type === 'tip' && p.cash >= TIP_COST) {
          p.cash -= TIP_COST; this.pot += TIP_COST;
          this.makeTip(p);
          this.afterResolve();
        }
        break;
      case 'pass': if (t.stage === 'decide') this.afterResolve(); break;
      case 'end': if (t.stage === 'done') this.nextTurn(); break;
      default: return;
    }
    this.sync();
  }

  roll(p) {
    const t = this.turn;
    const d = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    const dbl = d[0] === d[1];
    t.dice = d;
    this.fx({ t: 'roll', id: p.id, d });
    if (p.jail > 0) {
      if (dbl) { p.jail = 0; this.say(`${p.name} rolled doubles and broke out!`); this.fx({ t: 'free', id: p.id }); }
      else {
        p.jail++;
        if (p.jail > 3) { this.pay(p, JAIL_FINE, null, 'Bail', true); if (p.out) return; p.jail = 0; this.fx({ t: 'free', id: p.id }); }
        else { this.say(`${p.name} is still in jail`); t.stage = 'done'; return; }
      }
      t.doubles = 0;
      return this.move(p, d[0] + d[1], false);
    }
    if (dbl) t.doubles++;
    if (t.doubles >= 3) { this.say(`${p.name} rolled 3 doubles: speeding ticket, go to jail!`); return this.toJail(p); }
    this.move(p, d[0] + d[1], dbl);
  }

  move(p, steps, again) {
    if (p.out) return;
    const path = [];
    let pos = p.pos;
    const dir = steps < 0 ? -1 : 1;
    for (let i = 0; i < Math.abs(steps); i++) { pos = (pos + dir + 40) % 40; path.push(pos); if (pos === 0 && dir > 0) this.payday(p); }
    p.pos = pos;
    this.fx({ t: 'move', id: p.id, path });
    this.turn.again = again;
    this.turn.stage = 'moving';
    this.sync();
    // let the token animation play before the square resolves
    this.later(() => this.resolve(p), 300 + path.length * 230);
  }

  moveTo(p, to, viaStart = true) {
    let steps = (to - p.pos + 40) % 40;
    if (!viaStart) { p.pos = to; this.fx({ t: 'move', id: p.id, path: [to], jump: true }); return this.later(() => this.resolve(p), 500); }
    this.move(p, steps, this.turn.again);
  }

  payday(p) { this.gain(p, SALARY, 'Opening Bell salary'); this.say(`🔔 ${p.name} passed the Opening Bell: +${money(SALARY)}`); }

  resolve(p) {
    if (!this.turn || this.turn.pid !== p.id || p.out) return;
    const sq = SQUARES[p.pos], t = this.turn;
    t.stage = 'decide'; t.pending = null;
    if (sq.type === 'city' || sq.type === 'airport' || sq.type === 'utility') {
      const o = this.owners[sq.i];
      if (!o) { t.pending = { type: 'buy', sq: sq.i, price: sq.price, afford: p.cash >= sq.price }; return this.sync(); }
      if (o.owner !== p.id && !o.mortgaged) {
        const owner = this.byId(o.owner);
        if (owner && !owner.out) {
          const rent = this.rent(sq.i, (t.dice || [3, 4])[0] + (t.dice || [3, 4])[1]);
          this.say(`💸 ${p.name} paid ${money(rent)} rent to ${owner.name} for ${sq.name}`);
          p.stats.rentPaid += rent; owner.stats.rentGot += rent;
          this.pay(p, rent, owner, `Rent: ${sq.name}`);
        }
      }
    } else if (sq.type === 'tax') { this.say(`${p.name} paid ${sq.name}: ${money(sq.amount)}`); this.pay(p, sq.amount, null, sq.name, true); }
    else if (sq.type === 'wire' || sq.type === 'boardroom') return this.draw(p, sq.type);
    else if (sq.type === 'alley') { t.pending = { type: 'tip', price: TIP_COST, afford: p.cash >= TIP_COST }; return this.sync(); }
    else if (sq.type === 'gotojail') return this.toJail(p);
    else if (sq.type === 'parking' && this.pot > 0) { this.say(`🅿️ ${p.name} scooped the Free Parking pot: ${money(this.pot)}`); this.gain(p, this.pot, 'Free Parking pot'); this.pot = 0; }
    t.cardRent = null;
    this.afterResolve();
  }

  afterResolve() {
    const t = this.turn;
    if (!t) return;
    t.pending = null; t.cardRent = null;
    const p = this.byId(t.pid);
    if (p.out) return this.nextTurn();
    t.stage = t.again && p.jail === 0 ? 'roll' : 'done';
    t.again = false;
    this.armTimer();
    this.sync();
  }

  rent(i, diceSum) {
    const sq = SQUARES[i], o = this.owners[i];
    const mine = Object.entries(this.owners).filter(([, x]) => x.owner === o.owner).map(([k]) => SQUARES[k]);
    const card = this.turn && this.turn.cardRent === sq.type;
    if (sq.type === 'airport') return 25 * 2 ** (mine.filter((s) => s.type === 'airport').length - 1) * (card ? 2 : 1);
    if (sq.type === 'utility') return diceSum * (card || mine.filter((s) => s.type === 'utility').length >= 2 ? 10 : 4);
    let r = sq.rent[o.towers || 0];
    if (!o.towers && this.ownsSet(o.owner, sq.group)) r *= 2;
    return Math.round(r * (this.regionMult[sq.group] || 1));
  }
  ownsSet(pid, group) { return SQUARES.filter((s) => s.group === group && s.type === 'city').every((s) => this.owners[s.i] && this.owners[s.i].owner === pid); }

  draw(p, deck) {
    const pile = deck === 'wire' ? 'wire' : 'board';
    if (!this[pile].length) this[pile] = shuffle(deck === 'wire' ? MARKET_WIRE : BOARDROOM);
    const card = this[pile].shift();
    this.fx({ t: 'card', id: p.id, deck, text: card.text });
    this.say(`🃏 ${p.name}: ${card.text}`);
    const a = card.action;
    this.turn.stage = 'card';
    this.sync();
    this.later(() => {
      if (p.out || !this.turn || this.turn.pid !== p.id) return;
      const others = this.players.filter((x) => x !== p && !x.out);
      switch (a.type) {
        case 'money': if (a.amount >= 0) this.gain(p, a.amount, 'Card'); else this.pay(p, -a.amount, null, 'Card', true); break;
        case 'move': return this.moveTo(p, a.to);
        case 'moveBy': return this.move(p, a.n, this.turn.again);
        case 'jail': return this.toJail(p);
        case 'jailFree': p.jailFree++; break;
        case 'payEach': for (const o of others) this.pay(p, a.amount, o, 'Card'); break;
        case 'collectEach': for (const o of others) this.pay(o, a.amount, p, 'Card'); break;
        case 'repairs': {
          const n = Object.values(this.owners).filter((o) => o.owner === p.id).reduce((s, o) => s + (o.towers >= 5 ? 4 : o.towers || 0), 0);
          if (n) this.pay(p, n * a.perTower, null, 'Repairs', true);
          break;
        }
        case 'nearest': {
          let i = p.pos;
          do { i = (i + 1) % 40; } while (SQUARES[i].type !== a.kind);
          this.turn.cardRent = a.kind;
          return this.moveTo(p, i);
        }
        case 'shock': this.market.shock(a.sym, a.pct); this.fx({ t: 'shock', sym: a.sym, pct: a.pct }); break;
        case 'gift': p.holdings[a.sym] = (p.holdings[a.sym] || 0) + a.qty; break;
        default: break;
      }
      this.afterResolve();
    }, 1600);
  }

  toJail(p, turns = 1) {
    p.pos = 10; p.jail = turns; p.stats.jailed++;
    this.fx({ t: 'jail', id: p.id });
    if (this.turn && this.turn.pid === p.id) { this.turn.again = false; this.turn.stage = 'done'; this.turn.pending = null; this.armTimer(); }
    this.sync();
  }

  nextTurnFrom(pid) { this.turn = { pid }; return this.nextTurn(); }
  nextTurn() {
    const alive = this.order.filter((pid) => !this.byId(pid).out);
    if (alive.length <= 1) return this.finish();
    let i = this.order.indexOf(this.turn.pid);
    let wrapped = false;
    do { i++; if (i >= this.order.length) { i = 0; wrapped = true; } } while (this.byId(this.order[i]).out);
    if (wrapped) {
      this.endMonth();
      if (this.phase !== 'play') return;
    }
    this.beginTurn(this.order[i]);
  }

  endMonth() {
    const month = MONTHS[this.round - 1];
    // passive income: every owned, unmortgaged property pays its owner a month of rent
    for (const p of this.players.filter((x) => !x.out)) {
      let inc = 0;
      for (const [i, o] of Object.entries(this.owners)) if (o.owner === p.id && !o.mortgaged) inc += Math.round(this.rent(i, 7) * 0.5);
      if (inc) { this.gain(p, inc, `${month} property income`); this.say(`🏢 ${p.name} collected ${money(inc)} property income`); }
    }
    this.history.push({ month: month.slice(0, 3), worth: Object.fromEntries(this.players.map((p) => [p.id, Math.round(this.worth(p))])) });
    // quarterly earnings
    if ((this.round % 3) === 0) this.earningsSeason();
    // market anchor recap
    const best = [...this.players].sort((a, b) => this.worth(b) - this.worth(a));
    const movers = Object.values(this.market.a).map((x) => [x.sym, (x.p / x.open - 1) * 100]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2);
    const summary = `Leader: ${best[0].name} (${money(this.worth(best[0]))}). Last: ${best[best.length - 1].name}. Biggest movers: ${movers.map(([s, c]) => `${s} ${c.toFixed(1)}%`).join(', ')}. Notable: ${this.log.slice(-6).map((l) => l.text).join(' | ')}`;
    AI.recap(month, summary).then((r) => { this.fx({ t: 'recap', month, text: r.text, live: r.live }); });
    this.market.markOpen();
    this.regionMult = {};
    if (this.round >= ROUNDS) return this.finish();
    this.round++;
    this.say(`📅 ${MONTHS[this.round - 1]} begins`);
    this.fx({ t: 'month', round: this.round, month: MONTHS[this.round - 1] });
  }

  earningsSeason() {
    const list = shuffle(ASSETS.filter((a) => a.kind === 'stock')).slice(0, 4).map((a) => ({ sym: a.sym, name: a.name, beat: Math.random() < 0.55 }));
    AI.earnings(list).then((items) => {
      items.forEach((it, k) => this.later(() => this.publish({ ...it, kind: 'earnings' }), 1500 + k * 1800));
    });
  }

  finish() {
    if (this.phase === 'over') return;
    this.phase = 'over';
    clearTimeout(this.turnTimer);
    const ranking = [...this.players].map((p) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, worth: Math.round(this.worth(p)), cash: Math.round(p.cash), props: Object.values(this.owners).filter((o) => o.owner === p.id).length, ...p.stats })).sort((a, b) => b.worth - a.worth || b.cash - a.cash);
    this.result = { ranking, roast: null };
    this.say(`🏆 ${ranking[0].name} wins with ${money(ranking[0].worth)}!`);
    Stats.gameFinished(this.code, this.round, ranking[0].name, Math.round((Date.now() - (this.startedAt || Date.now())) / 60000));
    this.sync();
    this.stop();
    AI.roast(ranking).then((r) => { this.result.roast = r.lines; this.result.roastLive = r.live; this.sync(); });
  }

  // ---------------- market ----------------
  tickMarket() {
    this.market.tick();
    this.io.to(this.code).emit('prices', { p: this.market.prices(), t: Date.now() });
    // unfreeze notices are handled client-side via `frozen`
  }

  scheduleNews(ms) {
    this.later(async () => {
      const context = `Month ${MONTHS[this.round - 1]}. Recent: ${this.feed.filter((n) => n.kind !== 'rumor' && n.kind !== 'debunk').slice(-3).map((n) => n.headline).join(' | ') || 'none'}.`;
      const focus = this.pickFocus();
      const item = this.calm(await AI.news(context, 9000, focus), focus);
      this.publish({ ...item, kind: 'news' });
      this.scheduleNews(rnd(45000, 60000));
    }, ms);
  }

  publish(item) {
    if (this.phase !== 'play') return;
    if (item.kind !== 'debunk') Stats.ai(!!item.live);
    for (const [sym, pct] of Object.entries(item.effects || {})) this.market.shock(sym, pct);
    for (const [g, m] of Object.entries(item.regions || {})) this.regionMult[g] = Math.max(0.5, Math.min(1.6, (this.regionMult[g] || 1) * m));
    const n = { id: id(), t: Date.now(), kind: item.kind || 'news', headline: item.headline, body: item.body, effects: item.effects || {}, regions: item.regions || {}, live: !!item.live };
    this.feed.push(n); if (this.feed.length > 60) this.feed.shift();
    this.fx({ t: 'news', item: n });
    this.sync();
  }

  // ---------------- trading ----------------
  trade(p, sym, qty, forced = false) {
    if (typeof sym !== 'string' || !own(this.market.a, sym)) return 'Bad order';
    const x = this.market.a[sym];
    qty = Math.trunc(Number(qty));
    if (!Number.isFinite(qty) || !qty || Math.abs(qty) > 1e6 || p.out) return 'Bad order';
    if (!forced) {
      if (this.phase !== 'play') return 'Market is closed';
      if (p.jail > 0) return 'No trading from jail!';
      if (p.frozenUntil > Date.now()) return 'Your account is frozen by an audit';
    }
    const price = x.p;
    if (qty > 0) {
      const cost = qty * price * (1 + FEE);
      if (cost > p.cash) return 'Not enough cash';
      p.cash -= cost;
      const had = p.holdings[sym] || 0;
      p.cost[sym] = ((p.cost[sym] || 0) * had + price * qty) / (had + qty);
      p.holdings[sym] = had + qty;
    } else {
      const q = Math.min(-qty, p.holdings[sym] || 0);
      if (!q) return 'You do not own any';
      p.cash += q * price * (1 - FEE);
      p.holdings[sym] -= q;
      if (!p.holdings[sym]) { delete p.holdings[sym]; delete p.cost[sym]; }
      qty = -q;
    }
    if (!forced) {
      this.fx({ t: 'trade', id: p.id, sym, qty, price });
      // trading on an insider tip?
      const tip = this.tips.find((t) => t.pid === p.id && !t.done && t.sym === sym && Math.sign(qty) === t.dir);
      if (tip) { p.heat++; p.stats.tipTrades++; tip.lots.push(Math.abs(qty)); }
      this.sync();
    }
    return null;
  }

  // ---------------- insider tips & police ----------------
  // Balance the market: rotate which asset gets news, and tilt the direction against its trend
  // (an asset already up a lot is more likely to get bad news, and vice versa).
  pickFocus() {
    this.coverage = this.coverage || {};
    const xs = Object.values(this.market.a);
    const least = Math.min(...xs.map((x) => this.coverage[x.sym] || 0));
    const pool = xs.filter((x) => (this.coverage[x.sym] || 0) <= least + 1);
    const x = pool[Math.floor(Math.random() * pool.length)];
    this.coverage[x.sym] = (this.coverage[x.sym] || 0) + 1;
    const drift = x.p / x.price - 1;
    const pUp = Math.max(0.15, Math.min(0.85, 0.5 - drift * 2.5));
    return { sym: x.sym, name: x.name, dir: Math.random() < pUp ? 1 : -1 };
  }

  // side effects may not push an asset that has already run >15% further the same way
  calm(item, focus) {
    for (const [sym, v] of Object.entries(item.effects || {})) {
      if (focus && sym === focus.sym) continue;
      const x = this.market.a[sym]; if (!x) continue;
      const drift = x.p / x.price - 1;
      if ((drift > 0.15 && v > 0) || (drift < -0.15 && v < 0)) delete item.effects[sym];
    }
    return item;
  }

  async makeTip(p) {
    this.toast(p, '🕶️ A stranger slips you a note…', 'tip');
    const item = await AI.news(`Month ${MONTHS[this.round - 1]}. This will be an INSIDER TIP: make it about one asset with a clear, strong move (at least 8%).`, 9000, this.pickFocus());
    const [sym, pct] = Object.entries(item.effects).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0] || [pick(ASSETS).sym, 0.1];
    if (Math.abs(item.effects[sym] || 0) < 0.06) item.effects[sym] = Math.sign(pct || 1) * rnd(0.08, 0.14);
    const tip = { id: id(), pid: p.id, sym, dir: Math.sign(item.effects[sym]) || 1, item, at: Date.now() + rnd(30000, 60000), real: Math.random() < 0.75, lots: [], done: false };
    this.tips.push(tip);
    this.say(`🕶️ ${p.name} bought something in the Back Alley…`);
    this.later(() => this.resolveTip(tip), tip.at - Date.now());
    this.sync();
  }

  resolveTip(tip) {
    tip.done = true;
    const p = this.byId(tip.pid);
    if (tip.real) this.publish({ ...tip.item, kind: 'news' });
    else this.toast(p, `🕶️ Your tip on ${tip.sym} was a dud. Nothing happened.`, 'bad');
    // the regulators look at suspicious trades
    if (tip.lots.length && p && !p.out) {
      const chance = 0.25 + 0.1 * (p.heat - 1);
      if (Math.random() < chance) this.later(() => this.bust(p, 'Regulators flagged your perfectly timed trades'), 3000);
      else this.toast(p, '😅 Nobody noticed your timing… this time.', 'good');
    }
    this.sync();
  }

  bust(p, why) {
    // confiscate everything bought on tips
    let lost = 0;
    for (const t of this.tips.filter((x) => x.pid === p.id && x.lots.length)) {
      const q = Math.min(p.holdings[t.sym] || 0, t.lots.reduce((a, b) => a + b, 0));
      if (q > 0) { lost += q * this.market.price(t.sym); p.holdings[t.sym] -= q; if (!p.holdings[t.sym]) delete p.holdings[t.sym]; }
      t.lots = [];
    }
    p.heat = 0;
    this.say(`🚨 ${p.name} was BUSTED for insider trading! Assets worth ${money(lost)} seized.`);
    this.fx({ t: 'busted', id: p.id, why, lost: Math.round(lost) });
    this.toJail(p, 1);
  }

  // ---------------- sabotage ----------------
  async sabotage(p, m) {
    if (this.phase !== 'play' || p.out) return 'Not now';
    if (p.sabRound === this.round) return 'One sabotage per month';
    if (!m || typeof m.kind !== 'string' || !own(SAB, m.kind)) return 'Unknown sabotage';
    const cost = SAB[m.kind];
    if (p.cash < cost) return 'Not enough cash';
    const target = typeof m.target === 'string' ? this.byId(m.target) : null;
    if (m.kind !== 'rumor' && (!target || target === p || target.out)) return 'Pick a rival';
    if (m.kind === 'rumor' && (typeof m.sym !== 'string' || !own(this.market.a, m.sym))) return 'Pick an asset';
    p.cash -= cost; this.pot += cost;
    p.sabRound = this.round; p.stats.sabotages++;
    if (m.kind === 'rumor') {
      const up = !!m.up;
      const r = await AI.rumor(m.sym, up);
      this.market.tempShock(m.sym, up ? rnd(0.08, 0.13) : -rnd(0.08, 0.13), 25000);
      this.publish({ headline: r.headline, body: r.body, effects: {}, live: r.live, kind: 'rumor' });
      this.toast(p, `🗞️ Your rumor is out. ${m.sym} should move for ~25s.`, 'good');
      const a = ASSETS.find((x) => x.sym === m.sym);
      this.later(() => this.publish({ ...AI.debunk(m.sym, a ? a.name : m.sym), effects: {}, kind: 'debunk' }), 26000);
    } else if (m.kind === 'snitch') {
      if (target.heat > 0) this.bust(target, `${p.name} tipped off the regulators`);
      else { this.say(`🐀 ${p.name} snitched on ${target.name}, but they were clean. Fined ${money(200)}.`); this.pay(p, 200, target, 'False report'); }
    } else if (m.kind === 'audit') {
      target.frozenUntil = Date.now() + 30000;
      this.say(`🧾 ${p.name} called an audit on ${target.name}: trading frozen for 30s`);
      this.fx({ t: 'audit', id: target.id, by: p.id });
    }
    this.sync();
    return null;
  }

  // ---------------- building ----------------
  build(p, i, sell) {
    const o = this.owners[i], sq = SQUARES[i];
    if (!o || o.owner !== p.id || sq.type !== 'city' || this.phase !== 'play' || p.out) return 'Not yours';
    const sibs = SQUARES.filter((s) => s.type === 'city' && s.group === sq.group && s.i !== sq.i).map((s) => this.owners[s.i]);
    if (sell) {
      if (!o.towers) return 'No towers';
      if (sibs.some((x) => x && (x.towers || 0) > o.towers)) return 'Sell evenly: sell from the most built city first';
      o.towers--; p.cash += sq.towerCost / 2; this.sync(); return null;
    }
    if (!this.ownsSet(p.id, sq.group)) return 'Own the whole region first';
    if (o.mortgaged || sibs.some((x) => x && x.mortgaged)) return 'Pay off the region\'s mortgages first';
    if (o.towers >= 5) return 'Fully built';
    if (sibs.some((x) => x && (x.towers || 0) < o.towers)) return 'Build evenly across the region';
    if (p.cash < sq.towerCost) return 'Not enough cash';
    p.cash -= sq.towerCost; o.towers++;
    this.say(`🏗️ ${p.name} built a ${o.towers === 5 ? 'skyscraper' : 'tower'} in ${sq.name}`);
    this.fx({ t: 'build', id: p.id, sq: i, towers: o.towers });
    this.sync();
    return null;
  }
  mortgage(p, i) {
    const o = this.owners[i], sq = SQUARES[i];
    if (!o || o.owner !== p.id || this.phase !== 'play' || p.out) return 'Not yours';
    if (!o.mortgaged) {
      if (SQUARES[i].type === 'city' && SQUARES.some((s) => s.type === 'city' && s.group === SQUARES[i].group && this.owners[s.i] && this.owners[s.i].towers)) return 'Sell the region\'s towers first';
      if (o.towers) return 'Sell its towers first';
      o.mortgaged = true; p.cash += sq.mortgage;
    } else {
      const cost = Math.round(sq.mortgage * 1.1);
      if (p.cash < cost) return 'Not enough cash';
      o.mortgaged = false; p.cash -= cost;
    }
    this.sync();
    return null;
  }

  // ---------------- socket messages ----------------
  async onMsg(socket, m, ack) {
    const p = this.byId(socket.data.pid);
    if (!p || p.sid !== socket.id || !m || typeof m !== 'object') return;
    let err = null;
    try {
    switch (m.type) {
      case 'start': this.start(p.id); break;
      case 'addBot': err = this.addBot(p.id); break;
      case 'removeBot': err = this.removeBot(p.id, m.id); break;
      case 'act': this.act(p.id, m); break;
      case 'trade': err = this.trade(p, m.sym, m.qty); break;
      case 'sabotage': err = await this.sabotage(p, m); break;
      case 'build': err = this.build(p, m.sq, m.sell); break;
      case 'mortgage': err = this.mortgage(p, m.sq); break;
      case 'chat': { const text = String(m.text || '').replace(/[<>]/g, '').slice(0, 120); if (text) this.fx({ t: 'chat', id: p.id, text }); break; }
      default: break;
    }
    } catch (e) { console.error('msg error', e); err = 'Something went wrong'; }
    if (typeof ack === 'function') ack({ error: err });
  }
}

module.exports = { Room, MONTHS };
