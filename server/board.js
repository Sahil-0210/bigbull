'use strict';
// BIGBULL board data (plain data, no dependencies)

const REGIONS = [
  { id: 0, name: 'Africa',         color: '#8a4b1f', icon: '🌍' },
  { id: 1, name: 'South Asia',     color: '#e07b00', icon: '🪔' },
  { id: 2, name: 'Latin America',  color: '#0e9f6e', icon: '🌴' },
  { id: 3, name: 'Southeast Asia', color: '#0891b2', icon: '🛕' },
  { id: 4, name: 'Europe',         color: '#2f4fd1', icon: '🏰' },
  { id: 5, name: 'Middle East',    color: '#7c3aed', icon: '🕌' },
  { id: 6, name: 'East Asia',      color: '#d4246a', icon: '🗼' },
  { id: 7, name: 'North America',  color: '#c62828', icon: '🗽' },
];

// [pos, name, group, price, rent[6], towerCost]
const CITY_DATA = [
  [1,  'Lagos',        0,  60, [2, 10, 30, 90, 160, 250],        50],
  [3,  'Nairobi',      0,  60, [4, 20, 60, 180, 320, 450],       50],
  [6,  'Mumbai',       1, 100, [6, 30, 90, 270, 400, 550],       50],
  [8,  'Delhi',        1, 100, [6, 30, 90, 270, 400, 550],       50],
  [9,  'Dhaka',        1, 120, [8, 40, 100, 300, 450, 600],      50],
  [11, 'Mexico City',  2, 140, [10, 50, 150, 450, 625, 750],    100],
  [13, 'Buenos Aires', 2, 140, [10, 50, 150, 450, 625, 750],    100],
  [14, 'São Paulo',    2, 160, [12, 60, 180, 500, 700, 900],    100],
  [16, 'Jakarta',      3, 180, [14, 70, 200, 550, 750, 950],    100],
  [18, 'Bangkok',      3, 180, [14, 70, 200, 550, 750, 950],    100],
  [19, 'Singapore',    3, 200, [16, 80, 220, 600, 800, 1000],   100],
  [21, 'Berlin',       4, 220, [18, 90, 250, 700, 875, 1050],   150],
  [23, 'Paris',        4, 220, [18, 90, 250, 700, 875, 1050],   150],
  [24, 'London',       4, 240, [20, 100, 300, 750, 925, 1100],  150],
  [26, 'Riyadh',       5, 260, [22, 110, 330, 800, 975, 1150],  150],
  [27, 'Doha',         5, 260, [22, 110, 330, 800, 975, 1150],  150],
  [29, 'Dubai',        5, 280, [24, 120, 360, 850, 1025, 1200], 150],
  [31, 'Seoul',        6, 300, [26, 130, 390, 900, 1100, 1275], 200],
  [32, 'Hong Kong',    6, 300, [26, 130, 390, 900, 1100, 1275], 200],
  [34, 'Tokyo',        6, 320, [28, 150, 450, 1000, 1200, 1400],200],
  [37, 'Toronto',      7, 350, [35, 175, 500, 1100, 1300, 1500],200],
  [39, 'New York',     7, 400, [50, 200, 600, 1400, 1700, 2000],200],
];

const SQUARES = new Array(40).fill(null);
SQUARES[0]  = { type: 'start',    name: 'Opening Bell' };
SQUARES[10] = { type: 'jail',     name: 'Jail' };
SQUARES[20] = { type: 'parking',  name: 'Free Parking' };
SQUARES[30] = { type: 'gotojail', name: 'Busted!' };
[[5, 'JFK'], [15, 'Heathrow'], [25, 'Changi'], [35, 'Dubai Intl']].forEach(([p, n]) => {
  SQUARES[p] = { type: 'airport', name: n, price: 200, mortgage: 100 };
});
[[12, 'Power Grid'], [28, 'Data Center']].forEach(([p, n]) => {
  SQUARES[p] = { type: 'utility', name: n, price: 150, mortgage: 75 };
});
SQUARES[4]  = { type: 'tax', name: 'Capital Gains Tax', amount: 200 };
SQUARES[38] = { type: 'tax', name: 'SEC Fine', amount: 100 };
[7, 22].forEach(p => { SQUARES[p] = { type: 'wire', name: 'Market Wire' }; });
[2, 17].forEach(p => { SQUARES[p] = { type: 'boardroom', name: 'Boardroom' }; });
[33, 36].forEach(p => { SQUARES[p] = { type: 'alley', name: 'Back Alley' }; });
CITY_DATA.forEach(([p, name, group, price, rent, towerCost]) => {
  SQUARES[p] = { type: 'city', name, group, price, rent, towerCost, mortgage: price / 2 };
});
SQUARES.forEach((s, i) => { s.i = i; });

module.exports = { REGIONS, SQUARES };
