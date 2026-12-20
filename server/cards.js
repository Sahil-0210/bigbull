'use strict';

const MARKET_WIRE = [
  { text: 'Chip demand goes vertical. NVDA jumps 12% and everyone pretends they saw it coming.', action: { type: 'shock', sym: 'NVDA', pct: 0.12 } },
  { text: 'EV delivery numbers flop. TSLA sinks 10% on the news.', action: { type: 'shock', sym: 'TSLA', pct: -0.1 } },
  { text: 'A crypto ETF gets a surprise thumbs-up. BTC rips 15%. Laser eyes on.', action: { type: 'shock', sym: 'BTC', pct: 0.15 } },
  { text: 'A dog meme loses its mojo overnight. DOGE drops 18%. Much sad.', action: { type: 'shock', sym: 'DOGE', pct: -0.18 } },
  { text: 'Rally time! Advance to Opening Bell and collect your salary.', action: { type: 'move', to: 0 } },
  { text: 'Your broker books you a first-class seat to New York. Advance to the Big Apple.', action: { type: 'move', to: 39 } },
  { text: 'Fat finger! You hit "sell" instead of "hold". Go back 3 spaces.', action: { type: 'moveBy', n: -3 } },
  { text: 'The market regulator spotted your suspiciously perfect timing. Go directly to Jail.', action: { type: 'jail' } },
  { text: 'Hop on the next flight. Advance to the nearest airport.', action: { type: 'nearest', kind: 'airport' } },
  { text: 'Your lights flicker mid-trade. Advance to the nearest utility.', action: { type: 'nearest', kind: 'utility' } },
  { text: 'Social feed crashes under ad glitches. META falls 9%.', action: { type: 'shock', sym: 'META', pct: -0.09 } },
  { text: 'A big network upgrade lands on schedule. ETH surges 14%.', action: { type: 'shock', sym: 'ETH', pct: 0.14 } },
  { text: 'Tea time in London. Advance to London, and mind the rent.', action: { type: 'move', to: 24 } },
  { text: 'Tailwind from a rate chatter. Sprint forward 4 spaces.', action: { type: 'moveBy', n: 4 } },
  { text: 'A streaming hit has the whole planet on the couch. NFLX pops 10%.', action: { type: 'shock', sym: 'NFLX', pct: 0.1 } },
  { text: 'A rival chain gets a bad patch day. SOL slides 15%. Reboot your hopes.', action: { type: 'shock', sym: 'SOL', pct: -0.15 } }
];

const BOARDROOM = [
  { text: 'Quarterly bonus lands. Collect $200 and buy yourself a nice desk plant.', action: { type: 'money', amount: 200 } },
  { text: 'Overpriced office coffee budget. Pay $50 into the Free Parking pot.', action: { type: 'money', amount: -50 } },
  { text: 'Your intern found a tax loophole that is totally legal. Collect $100.', action: { type: 'money', amount: 100 } },
  { text: 'Compliance training you never finished. Pay $75 to the pot.', action: { type: 'money', amount: -75 } },
  { text: 'Get Out of Jail Free. Keep this card until you need it.', action: { type: 'jailFree' } },
  { text: 'Team offsite at a ski resort. Pay every other player $25 for the group chat.', action: { type: 'payEach', amount: 25 } },
  { text: 'It is your birthday! Every player slides you $20 in a card.', action: { type: 'collectEach', amount: 20 } },
  { text: 'Surprise building inspection. Pay $30 per tower you own.', action: { type: 'repairs', perTower: 30 } },
  { text: 'Investor swag drop: you receive 3 shares of AAPL.', action: { type: 'gift', sym: 'AAPL', qty: 3 } },
  { text: 'A friend gifts you 2 shares of MSFT for helping with a spreadsheet.', action: { type: 'gift', sym: 'MSFT', qty: 2 } },
  { text: 'Found a forgotten wallet seed in a drawer. Receive 1 ETH.', action: { type: 'gift', sym: 'ETH', qty: 1 } },
  { text: 'Dividend check arrives in the mail, ancient style. Collect $150.', action: { type: 'money', amount: 150 } },
  { text: 'Your fancy standing desk breaks. Pay $100 to the pot.', action: { type: 'money', amount: -100 } },
  { text: 'Airdrop alert! You receive 5 DOGE. It is basically a sandwich.', action: { type: 'gift', sym: 'DOGE', qty: 5 } },
  { text: 'Promotion party. Every player chips in $15 for a sheet cake.', action: { type: 'collectEach', amount: 15 } },
  { text: 'Roof leaks on your towers. Pay $20 per tower.', action: { type: 'repairs', perTower: 20 } }
];

module.exports = { MARKET_WIRE, BOARDROOM };
