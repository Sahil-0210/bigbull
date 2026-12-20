'use strict';
// BIGBULL tradeable assets (fictional simulation, no real market data)

const ASSETS = [
  { sym: 'AAPL',  name: 'Apple',     kind: 'stock',  sector: 'tech',   price: 190,  vol: 0.0016, color: '#555555', short: 'AAPL' },
  { sym: 'MSFT',  name: 'Microsoft', kind: 'stock',  sector: 'tech',   price: 400,  vol: 0.0015, color: '#0067b8', short: 'MSFT' },
  { sym: 'AMZN',  name: 'Amazon',    kind: 'stock',  sector: 'retail', price: 180,  vol: 0.0020, color: '#b45f06', short: 'AMZN' },
  { sym: 'TSLA',  name: 'Tesla',     kind: 'stock',  sector: 'auto',   price: 220,  vol: 0.0030, color: '#c8102e', short: 'TSLA' },
  { sym: 'GOOGL', name: 'Alphabet',  kind: 'stock',  sector: 'tech',   price: 165,  vol: 0.0018, color: '#1a73e8', short: 'GOOG' },
  { sym: 'NVDA',  name: 'Nvidia',    kind: 'stock',  sector: 'chips',  price: 120,  vol: 0.0030, color: '#3f7d0b', short: 'NVDA' },
  { sym: 'META',  name: 'Meta',      kind: 'stock',  sector: 'media',  price: 350,  vol: 0.0022, color: '#0866ff', short: 'META' },
  { sym: 'NFLX',  name: 'Netflix',   kind: 'stock',  sector: 'media',  price: 60,   vol: 0.0025, color: '#c40812', short: 'NFLX' },
  { sym: 'BTC',   name: 'Bitcoin',   kind: 'crypto', sector: 'crypto', price: 900,  vol: 0.0045, color: '#c26a00', short: 'BTC' },
  { sym: 'ETH',   name: 'Ethereum',  kind: 'crypto', sector: 'crypto', price: 250,  vol: 0.0055, color: '#5b6bc0', short: 'ETH' },
  { sym: 'SOL',   name: 'Solana',    kind: 'crypto', sector: 'crypto', price: 60,   vol: 0.0070, color: '#7b3fe4', short: 'SOL' },
  { sym: 'DOGE',  name: 'Dogecoin',  kind: 'crypto', sector: 'crypto', price: 0.8,  vol: 0.0080, color: '#a8821a', short: 'DOGE' },
];

module.exports = { ASSETS };
