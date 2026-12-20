// Simulated price engine. Each asset random-walks around a "target" price; news moves the
// target and the live price eases towards it over ~20s, with a light pull back to fair value.
// Nothing here touches real market data.
const { ASSETS } = require('./assets');

const HISTORY = 180; // points kept per asset (1 per second)

class Market {
  constructor() {
    this.a = {};
    for (const s of ASSETS) {
      this.a[s.sym] = { ...s, p: s.price, target: s.price, fair: s.price, open: s.price, hist: [s.price], temp: [] };
    }
  }

  // one tick per second
  tick() {
    for (const x of Object.values(this.a)) {
      // temporary shocks (rumors) expire
      const now = Date.now();
      x.temp = x.temp.filter((t) => t.until > now);
      const tempMul = x.temp.reduce((m, t) => m * (1 + t.pct), 1);
      // the target drifts slowly back towards fair value
      x.target += (x.fair - x.target) * 0.004;
      // and fair value itself slowly forgets old news (half-life ~15 min), so no stock trends forever
      x.fair += (x.price - x.fair) * 0.0008;
      const goal = x.target * tempMul;
      const noise = (Math.random() * 2 - 1) * x.vol * 1.7;
      x.p = Math.max(x.price * 0.05, x.p + (goal - x.p) * 0.09 + x.p * noise);
      x.hist.push(+x.p.toFixed(4));
      if (x.hist.length > HISTORY) x.hist.shift();
    }
  }

  // permanent-ish move from news: pct like 0.1 = +10%
  shock(sym, pct) {
    const x = this.a[sym];
    if (!x || !Number.isFinite(pct)) return;
    pct = Math.max(-0.35, Math.min(0.35, pct));
    x.target *= 1 + pct;
    x.fair *= 1 + pct * 0.6; // most of the move sticks
  }

  // short-lived move (rumors): gone after ms
  tempShock(sym, pct, ms) {
    const x = this.a[sym];
    if (x) x.temp.push({ pct: Math.max(-0.3, Math.min(0.3, pct)), until: Date.now() + ms });
  }

  price(sym) { return this.a[sym] ? this.a[sym].p : 0; }
  prices() { const o = {}; for (const [k, x] of Object.entries(this.a)) o[k] = +x.p.toFixed(4); return o; }
  // the month's opening price, for "% this month"
  markOpen() { for (const x of Object.values(this.a)) x.open = x.p; }
  full() {
    const o = {};
    for (const [k, x] of Object.entries(this.a)) {
      o[k] = { sym: k, name: x.name, kind: x.kind, sector: x.sector, color: x.color, short: x.short, p: x.p, open: x.open, hist: x.hist };
    }
    return o;
  }
}

module.exports = { Market };
