// BIGBULL computer players. They act through the same Room methods as people,
// so every rule check still applies. Called by the room every 700ms.
const { SQUARES } = require('./board');

const NAMES = ['Warren Bot', 'Crypto Kai', 'Margin Mo', 'Lady Ledger', 'HODL Hank', 'Bear Bianca', 'Dividend Dee', 'Pump Pete'];
const rnd = (a, b) => a + Math.random() * (b - a);
const later = (p, a, b) => { p.botNext = Date.now() + rnd(a, b); };

function botName(taken) {
  const free = NAMES.filter((n) => !taken.includes(n));
  return free[Math.floor(Math.random() * free.length)] || 'Bot ' + (taken.length + 1);
}

function tick(room) {
  if (room.phase !== 'play') return;
  const now = Date.now();
  for (const p of room.players) {
    if (!p.bot || p.out || (p.botNext || 0) > now) continue;
    if (room.turn && room.turn.pid === p.id) turnStep(room, p);
    else { offTurn(room, p); later(p, 3000, 7000); }
  }
}

// ---------- my turn ----------
function turnStep(room, p) {
  const t = room.turn;
  later(p, 900, 1800);
  if (t.stage === 'roll') {
    if (p.jail > 0 && p.jailFree > 0) return room.act(p.id, { a: 'useCard' });
    if (p.jail > 0 && p.cash > 450 && room.round <= 9) return room.act(p.id, { a: 'payJail' });
    return room.act(p.id, { a: 'roll' });
  }
  if (t.stage === 'decide') {
    const pd = t.pending;
    if (pd && pd.type === 'buy') {
      const sq = SQUARES[pd.sq];
      // completes or extends a region? stretch for it
      const mine = SQUARES.filter((s) => s.group === sq.group && s.type === 'city' && room.owners[s.i] && room.owners[s.i].owner === p.id).length;
      const reserve = mine ? 120 : 250;
      return room.act(p.id, { a: p.cash - sq.price >= reserve ? 'buy' : 'pass' });
    }
    if (pd && pd.type === 'tip') return room.act(p.id, { a: p.cash > 450 && Math.random() < 0.7 ? 'buyTip' : 'pass' });
    return room.act(p.id, { a: 'pass' });
  }
  if (t.stage === 'done') {
    manageProperty(room, p);
    return room.act(p.id, { a: 'end' });
  }
  // moving / card: wait
  later(p, 400, 700);
}

function manageProperty(room, p) {
  // pay off mortgages when rich
  for (const [i, o] of Object.entries(room.owners)) {
    if (o.owner === p.id && o.mortgaged && p.cash > SQUARES[i].mortgage * 1.1 + 600) room.mortgage(p, +i);
  }
  // build evenly while keeping a cushion
  for (let n = 0; n < 6; n++) {
    let built = false;
    for (const [i, o] of Object.entries(room.owners)) {
      const sq = SQUARES[i];
      if (o.owner !== p.id || sq.type !== 'city' || p.cash < sq.towerCost + 350) continue;
      if (room.build(p, +i, false) === null) built = true;
    }
    if (!built) break;
  }
}

// ---------- any time ----------
function offTurn(room, p) {
  if (p.jail > 0 || p.frozenUntil > Date.now()) return;
  const m = room.market;

  // insider tip: trade on it (risky, which is the fun)
  const tip = room.tips.find((x) => x.pid === p.id && !x.done && !x.botTraded);
  if (tip && Math.random() < 0.8) {
    tip.botTraded = true;
    const price = m.price(tip.sym);
    if (tip.dir > 0) { const q = Math.floor((p.cash * 0.3) / price); if (q > 0) return room.trade(p, tip.sym, q); }
    else if (p.holdings[tip.sym] > 0) return room.trade(p, tip.sym, -p.holdings[tip.sym]);
  }

  // sabotage the leader once in a while
  if (p.sabRound !== room.round && Math.random() < 0.12) {
    const rivals = room.players.filter((x) => x !== p && !x.out).sort((a, b) => room.worth(b) - room.worth(a));
    const lead = rivals[0];
    if (lead && room.worth(lead) > room.worth(p)) {
      const kind = lead.heat > 0 && Math.random() < 0.5 ? 'snitch' : Math.random() < 0.5 ? 'audit' : 'rumor';
      const held = Object.keys(p.holdings).filter((s) => p.holdings[s] > 0);
      const sym = held.length ? held[Math.floor(Math.random() * held.length)] : Object.keys(m.a)[Math.floor(Math.random() * Object.keys(m.a).length)];
      const cost = { rumor: 150, snitch: 100, audit: 200 }[kind];
      if (p.cash > cost + 400) return room.sabotage(p, { kind, target: lead.id, sym, up: true }).catch(() => {});
    }
  }

  // take profits / cut losses
  for (const [sym, q] of Object.entries(p.holdings)) {
    if (!(q > 0)) continue;
    const ch = m.price(sym) / (p.cost[sym] || m.price(sym)) - 1;
    if (ch > rnd(0.06, 0.15) || ch < -rnd(0.08, 0.14)) return room.trade(p, sym, -q);
  }

  // buy the dip / ride momentum with spare cash
  if (p.cash > 700 && Math.random() < 0.35) {
    const syms = Object.keys(m.a);
    const sym = syms[Math.floor(Math.random() * syms.length)];
    const q = Math.floor((p.cash * rnd(0.08, 0.18)) / m.price(sym));
    if (q > 0) room.trade(p, sym, q);
  }
}

module.exports = { tick, botName };
