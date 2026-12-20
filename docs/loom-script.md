# BIGBULL: Loom walkthrough script (Milestone 4)

**Target length:** 4-5 minutes. **What graders want:** a walkthrough of the agents in the game.

## Before you hit record (5 minutes)
1. Open **https://bigbull-game.vercel.app** about a minute early so the server wakes up.
2. Create a room with your name, then add **2 computer players**. Don't start yet.
3. Open these in other tabs, ready to switch to:
   - `docs/BIGBULL-Component-Map.pdf`
   - `server/ai.js` in your editor, scrolled to the `WORLD` prompt (around line 23)
   - `server/bot.js`
4. Turn the game music down to about 30% so your voice is clear.
5. Optional: open the game on your phone too, to show that it works on mobile.

---

## 0:00-0:25 · Intro (the game lobby is on screen)
> "Hi, I'm ___. This is **BIGBULL**: a 3D board game where you buy cities around the world while a live stock and crypto market runs beside the board. The twist is that **AI writes the news, and the news moves the market**. I'll walk you through the AI agents that run the game, and the computer players you can play against."

## 0:25-0:55 · The map of the agents (component map PDF on screen)
> "Here's how it fits together. A trigger, like a timer or a player buying a tip, goes to the game server. The server adds context, like the month, recent headlines and players' stats, plus a fixed set of world rules. It checks the request, and then the AI writes the story on Groq. Before anything reaches players, the server validates it and caps how much it can move prices. If the AI is slow or fails, a built-in library takes over, so the game never breaks."

Point at each column as you say it: Trigger → Input → Context → Processing → AI → Output.

## 0:55-1:40 · Agent 1: the News Desk (start the game, roll once or twice)
> "Let's start. Every 45 to 60 seconds the **News Desk agent** writes a breaking story. Watch the news button: it wiggles when a story lands."

When the news button wiggles, tap it and read a headline out loud.
> "This one says ___. Notice the **LIVE AI** badge: the model wrote it just now. It came back as structured JSON with price effects, so this stock just moved ___%. Some stories also change rent for a whole board region for the month."

Switch to the **Market** tab and show the price moving.

## 1:40-2:15 · Agent 2: the Insider (Back Alley tip)
If you land on a **Back Alley** square, buy the tip. If you don't land on one, just explain it over the board.
> "The **Insider agent** writes a story about the *future*. Only I can see it, and it goes public 30 to 60 seconds later. It comes true about 75% of the time. If I trade on it before it lands, my heat goes up, and every tipped trade has a chance of the police catching me. The AI creates the temptation; the game's rules create the danger."

## 2:15-2:50 · Agent 3: the Rumor Mill (sabotage)
Open **Sabotage → Rumor**, pick a stock you don't own, and choose **down**.
> "This is my favourite: the player directs the AI. I pick a stock and a direction, and the **Rumor agent** writes a fake story to push it. It moves the price for about 25 seconds, and then the game automatically publishes a debunk. It's a weapon, but a fair one."

Show the RUMOR headline in the news feed and the price dipping.

## 2:50-3:20 · Agent 4: the Anchor (month recap + earnings)
Wait for a month to end. The recap pops up as a toast.
> "At the end of every month, the **Anchor agent** writes a one-line recap that names the players and what they did. It's built from real game stats, so it's different every game. And every quarter, in March, June, September and December, an **Earnings agent** writes results for every company. The code decides beat or miss, and the AI writes the story."

## 3:20-4:00 · The computer players (bot.js on screen, then back to the game)
> "The computer players are a deliberate design choice: they're **rule-based agents, not AI calls**. A bot makes a decision every 0.7 seconds. Calling a language model that often would be slow and expensive, and its play would be unpredictable. Instead each bot follows clear rules: keep a cash cushion, buy cities that complete a region, build evenly, take profit around 6 to 15%, cut losses, trade on its tips, and sabotage whoever is leading. They still react to the AI, because the AI's news moves the prices they watch."

Back in the game, point at a bot buying a city or trading in the log.

## 4:00-4:25 · Safety and reliability (ai.js, the WORLD prompt)
> "Because the game uses real company names, the prompt keeps every story to everyday business events. No crimes, no scandals, no real people, and every screen says the news is fictional. Every reply is checked: unknown tickers are dropped and price moves are capped at 20%. And if there's no network, the game falls back to 120 prewritten stories, so it always works."

## 4:25-4:45 · Wrap-up (end screen, or the board)
> "So that's BIGBULL: AI agents that write the world, and rule-based bots and real players who react to it. You can play it on any phone at **bigbull-game.vercel.app**. Thanks for watching!"

---

### If something goes wrong while recording
- **No news yet?** The first story arrives about 12 seconds after the start. Keep talking over the board.
- **Never landed on a Back Alley square?** Explain the Insider tip in words; that's fine.
- **The month recap is slow?** Mention it and move on, then show it at the end if it appears.
- **Server asleep?** The Vercel page shows a countdown. Wait for "Market is open" before you start recording.
