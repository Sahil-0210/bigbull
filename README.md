# 📈 BIGBULL

A world-tour property board game with a **live, AI-driven stock and crypto market**.
- **Players:** 2–6, on laptops and phones.
- **Length:** 12 rounds, one per month, January to December. The richest player wins.

> All news, prices and company moves in the game are **fictional and simulated**. No real market data is used and nothing is really traded.

## Run it

Install once:

```bash
npm install
```

To play on the **same Wi-Fi**, start the server:

```bash
npm start
```

Then open http://localhost:4000. The lobby shows a link and a QR code for friends.

To play **from anywhere** (friends on other networks), you need `cloudflared` installed once. It is free and needs no account:

```bash
brew install cloudflared
```

Then start the game with a public link:

```bash
npm run online
```

The terminal prints a public `https://…trycloudflare.com` link and a QR code.

**Turning on live AI.** Without it, a built-in library of 120 stories is used. To turn it on, start the server with your API key:

```bash
GROQ_API_KEY=your-key npm run online   # or ANTHROPIC_API_KEY
```

`AI_MODEL` picks the model. The default is `claude-opus-5-5`; `claude-haiku-5-5` is faster and cheaper.

## How to play
- **Your turn:**
  - Roll, then hop around the board.
  - Buy cities, airports and utilities. Other players pay you rent when they land on them.
  - Own a whole **region** (a colour group) to double its rent and build towers. Five towers make a skyscraper.
- **Monthly money:**
  - Pass the **Opening Bell** to collect your $200 salary.
  - At the end of every month, each property you own pays you passive income.
- **Earnings season:** at the end of March, June, September and December, companies report earnings and prices jump.
- **Trade any time,** even on other players' turns. This works on the Market tab on phones, or the right-hand panel on desktop.
  - Prices tick every second.
  - **Breaking news** moves them. Live Claude news carries the ⚡ LIVE AI tag.
  - News can also change the rents in a whole region.
- **Card squares:**
  - **Market Wire** cards bring big swings.
  - **Boardroom** cards move money in and out.
  - **Free Parking** collects every fine.
- **Back Alley: insider tips.** For $100 you get a headline before it happens.
  - About 75% of tips come true.
  - Trading on a tip raises your 🔥 heat. Regulators may bust you: you go to jail and lose what you bought on the tip.
- **Sabotage,** once per month:
  - 🗞️ **Rumor:** an AI-written rumor pumps or dumps one asset for about 25s, then gets debunked.
  - 🐀 **Snitch:** if your target has traded on a tip, they're busted. If not, you pay them $200.
  - 🧾 **Audit:** freezes a rival's trading for 30s.
- **Jail:** you can't trade from jail. Pay $50, roll doubles, or use a Get-Out card.
- **Winning:** after December, the highest **net worth** wins. Net worth is cash, plus properties and towers, plus holdings at live prices.

If a phone locks or drops, reopen the link and you rejoin the same seat.

## Where the AI is used
`server/ai.js` calls Claude on the server; the API key never reaches the browser. It writes:
- **Breaking news** as structured JSON: headline, body, effect on each ticker, regional rent change.
- **Insider tips.**
- **Sabotage rumors.**
- **Earnings reports.**
- **A TV anchor's monthly recap.**
- **The end-of-game roast.**

Every AI feature falls back to `server/fallbackNews.js` when there is no key or no network, so the game always works.

## Code map
| File | What it does |
|---|---|
| `server.js` | Express + socket.io server, rooms by 4-letter code, invite QR |
| `online.js` | `npm run online`: server plus a Cloudflare quick tunnel |
| `server/game.js` | All rules: turns, rent, cards, jail, months, earnings, tips, police, sabotage, net worth |
| `server/market.js` | Simulated price engine: random walk plus news shocks that ease in |
| `server/ai.js` | Claude calls, with fallbacks |
| `server/board.js` | Squares, regions, prices |
| `server/assets.js` | Tradeable assets |
| `server/cards.js` | Card decks |
| `server/fallbackNews.js` | Offline news library |
| `public/src/main.js` | Screens, market panel, sheets, effects |
| `public/src/board3d.js` | The 3D board (Three.js): printed board texture, dice, camera that follows the moving piece |
| `public/src/pieces.js` | The metal playing pieces, square props and towers, all built in code |
| `public/src/icons.js` | Line icons used in the UI |
| `public/src/sound.js` | Synthesized sound effects and the music loop |
| `public/art/` | Board icons (made with Canva) and city photos (`art/cities/<city>.jpg`, from Unsplash) |
| `public/music/` | Background music |
| `public/style.css` | Look and feel, phone layout |

## Credits
- Music: "Casino Lounge Jazz" by BudgetPixel AI (https://budgetpixel.com/background-music/casino-lounge-jazz-a1e01cf8), CC BY 4.0.
- City photos: from Unsplash (Unsplash License); photographers are listed in `public/art/cities/CREDITS.md`.
- Board icons and centre art: generated with Canva.
