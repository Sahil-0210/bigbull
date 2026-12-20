'use strict';

// Fictional, playful market news. Not real events.
const N = (headline, body, effects, regions) => {
  const o = { headline, body, effects };
  if (regions) o.regions = regions;
  return o;
};

const NEWS = [
  // Product launches
  N('Apple unveils a phone with a battery that survives a full workday', 'Early testers report they finally stopped hunting for chargers in cafes.', { AAPL: 0.08 }),
  N('Apple event leaves fans shrugging at "slightly different" colors', 'Analysts note the new lineup feels a lot like the old lineup in a hat.', { AAPL: -0.06 }),
  N('Microsoft rolls out an assistant that actually answers emails politely', 'Office workers cheer as the inbox starts shrinking on its own.', { MSFT: 0.07 }),
  N('Microsoft update accidentally resets everyone\'s wallpaper', 'The patch is fixed within hours, but the meme wave lasts all week.', { MSFT: -0.05 }),
  N('Amazon expands same-hour delivery to 40 more cities', 'Shoppers receive packages before they finish clicking "buy".', { AMZN: 0.09 }),
  N('Amazon warehouse robots go on a "very slow day"', 'A software hiccup delays holiday parcels, and customer sighs are heard worldwide.', { AMZN: -0.07 }),
  N('Tesla debuts a cheaper compact model with a funny horn', 'Pre-orders reportedly crash the site before lunch.', { TSLA: 0.11 }),
  N('Tesla recalls a batch of cars over a squeaky door seal', 'A free fix is promised, though the squeak is described as "legendary".', { TSLA: -0.07 }),
  N('Google launches search that answers in rhyme on request', 'Users are delighted; ad buyers are cautiously curious.', { GOOGL: 0.06 }),
  N('Google maps glitch sends delivery drivers to a lake', 'Engineers apologize and promise the ducks will no longer be rerouted.', { GOOGL: -0.05 }),
  N('Nvidia reveals a new chip that trains models in half the time', 'Data centers place orders faster than the press release loads.', { NVDA: 0.12 }),
  N('Nvidia warns next-gen chips arrive one quarter later than hoped', 'Shares dip as buyers refresh their order pages anxiously.', { NVDA: -0.1 }),
  N('Meta launches lightweight smart glasses at a friendly price', 'Fans line up, and mirrors worldwide are suddenly very nervous.', { META: 0.08 }),
  N('Meta tests an "ad-free Fridays" plan and advertisers panic', 'Marketing teams quietly update their spreadsheets in a hurry.', { META: -0.08 }),
  N('Netflix drops a heist series everyone binges in one weekend', 'Sign-ups spike as group chats fill with theories.', { NFLX: 0.1 }),
  N('Netflix raises prices by a latte, subscribers raise eyebrows', 'Cancellations tick up, but the queue of unfinished shows keeps growing.', { NFLX: -0.07 }),

  // Earnings
  N('Cloud giant posts record quarter, beats the forecast', 'Revenue from business customers jumped as companies moved more work to the cloud.', { MSFT: 0.09, AMZN: 0.04 }),
  N('Streaming earnings miss as users rewatch old comedies', 'Subscriber growth was lower than expected despite a flood of new shows.', { NFLX: -0.1 }),
  N('Chipmaker raises full-year outlook on strong data center sales', 'The company said orders now stretch well into next year.', { NVDA: 0.11 }),
  N('Social platform earnings beat as video ads surge', 'Short clips keep eyeballs glued and advertising budgets flowing.', { META: 0.1 }),
  N('Phone maker warns of softer holiday demand', 'Executives cite longer upgrade cycles as customers hang onto old phones.', { AAPL: -0.08 }),
  N('Search giant earnings cheer investors, cloud arm grows fast', 'Ad revenue ticked up and costs were lower than analysts feared.', { GOOGL: 0.08 }),
  N('Online retailer margin squeeze spooks the market', 'Higher shipping costs trimmed profits for the quarter.', { AMZN: -0.09 }),
  N('Carmaker delivers a record quarter, beating forecasts', 'Strong overseas sales more than offset a few factory pauses.', { TSLA: 0.12 }),

  // Outages and tech hiccups
  N('Major cloud region suffers a three-hour wobble', 'Apps worldwide stutter before engineers restore service and share a mild apology.', { AMZN: -0.06, MSFT: -0.04, NFLX: -0.03 }),
  N('Video call app crashes during Monday meetings', 'Workers cheer quietly; managers reschedule everything to Tuesday.', { MSFT: -0.05 }),
  N('Social app goes dark for an afternoon, productivity soars', 'Offices report suspiciously high output until service returns.', { META: -0.06 }),
  N('Streaming service crashes during a season finale', 'Millions refresh in unison; the company offers a free popcorn emoji.', { NFLX: -0.08 }),
  N('Search outage lasts 20 minutes, the internet notices', 'Brief panic spread across trivia nights and homework desks.', { GOOGL: -0.05 }),
  N('Payments glitch stalls online checkouts for an hour', 'Shopping carts sit full while stores wait for the fix.', { AMZN: -0.05, AAPL: -0.02 }),

  // Regulation
  N('Regulators propose new rules for chat app privacy labels', 'Platforms say compliance costs will rise, and lawyers rejoice quietly.', { META: -0.07 }),
  N('Antitrust panel opens broad review of app store fees', 'No finding has been made; the review is expected to take months.', { AAPL: -0.08, GOOGL: -0.04 }),
  N('Government fast-tracks permits for new chip fabs', 'Industry groups say new plants will ease supply worries.', { NVDA: 0.07, MSFT: 0.02 }),
  N('Lawmakers float tighter rules on self-driving tests', 'Carmakers say they welcome clarity but fear delays.', { TSLA: -0.09 }),
  N('Tax holiday for data center equipment announced', 'Cloud builders cheer as the bill for servers drops.', { AMZN: 0.06, MSFT: 0.05, GOOGL: 0.04 }),
  N('Regulators approve a cloud gaming merger with few conditions', 'Gamers hope for cheaper subscriptions; investors hope for the same.', { MSFT: 0.07 }),

  // Chip shortage
  N('Global chip shortage returns after a factory power flicker', 'Carmakers and phone makers both warn of delayed shipments.', { TSLA: -0.08, AAPL: -0.05, NVDA: 0.05 }),
  N('Memory chip prices spike as supply tightens', 'Device makers say they may pass along costs to shoppers.', { AAPL: -0.06, NVDA: -0.03 }),
  N('Chip shortage eases as new plants ramp up', 'Lead times shrink and shipments start to catch up.', { NVDA: 0.06, TSLA: 0.05, AAPL: 0.04 }),
  N('Shipping delays leave graphics cards "out of stock" again', 'Gamers sigh, scalpers do not, and the stock market notes the scarcity.', { NVDA: 0.08 }),

  // Streaming and entertainment
  N('Animated family film smashes opening weekend records', 'Streaming tie-in deals push subscriber sign-ups up overnight.', { NFLX: 0.09, GOOGL: 0.02 }),
  N('Reality dating show becomes a viral phenomenon', 'Social feeds overflow with clips, memes, and strong opinions.', { NFLX: 0.07, META: 0.04 }),
  N('Big sports league moves games to streaming exclusively', 'Viewers gather around phones and laptops in record numbers.', { NFLX: 0.06, AMZN: 0.05 }),
  N('Hit show ends and subscribers vanish into thin air', 'Analysts call it the "finale cliff" and wait for the next season.', { NFLX: -0.09 }),

  // EV sales
  N('EV sales jump 30 percent as gas prices tick higher', 'Showrooms report waiting lists and a surprising love for heated seats.', { TSLA: 0.1 }),
  N('EV demand cools as buyers wait for cheaper models', 'Dealers report test drives are up but signatures are down.', { TSLA: -0.09 }),
  N('Charging network opens 5,000 new fast stations', 'Road trippers rejoice; coffee shops with outlets rejoice louder.', { TSLA: 0.06 }),
  N('Battery supplier warns about a lithium crunch', 'Carmakers fear production slowdowns and price hikes.', { TSLA: -0.06 }),

  // Crypto
  N('Bitcoin ETF sees record inflows in a single day', 'Funds cheer as traditional investors finally dip toes in the digital sea.', { BTC: 0.13, ETH: 0.07 }),
  N('Unnamed exchange loses access to wallets after a technical error', 'Traders panic-sell while the exchange promises everyone will be made whole.', { BTC: -0.12, ETH: -0.1, SOL: -0.14 }),
  N('Ethereum upgrade goes smoothly, fees tumble', 'Developers celebrate lower costs and a fast confirmation time.', { ETH: 0.12, SOL: -0.03 }),
  N('Solana network pauses for maintenance, traders get restless', 'The pause was brief but jittery crypto fans sold first and asked later.', { SOL: -0.16 }),
  N('Solana app boom drives record daily transactions', 'Gamers and traders flock to the fast, cheap chain.', { SOL: 0.17, ETH: -0.02 }),
  N('Dogecoin trends after a viral meme contest', 'Millions of posts later, the dog is back on the chart.', { DOGE: 0.18 }),
  N('Dogecoin sags as meme fatigue sets in', 'Online enthusiasm fades like a tired joke at a family dinner.', { DOGE: -0.17 }),
  N('Crypto lending platform pauses withdrawals for a "systems check"', 'Customers wait nervously while the market scrolls red.', { BTC: -0.09, ETH: -0.11, DOGE: -0.15 }),
  N('Large retailer starts accepting crypto at checkout', 'Shoppers can now buy socks with digital coins, and a few already did.', { BTC: 0.08, ETH: 0.06 }),
  N('Mining costs plunge as energy prices drop', 'Miners smile; so do coin holders waiting for a break.', { BTC: 0.1 }),
  N('Bitcoin drifts lower as holiday volume dries up', 'Quiet trading and thin books lead to a modest slide.', { BTC: -0.07 }),
  N('Stablecoin supply hits new high, risk appetite returns', 'Analysts see cash waiting on the sidelines for a rally.', { BTC: 0.09, ETH: 0.08, SOL: 0.1 }),

  // Meme rallies
  N('Online forum starts "buy the dip" challenge on a streaming stock', 'Retail traders pile in; veterans munch popcorn.', { NFLX: 0.09, META: 0.03 }),
  N('Retail traders rally around a car maker, charts go vertical', 'Posts of rocket emojis outnumber earnings reports ten to one.', { TSLA: 0.13 }),
  N('Meme rally cools as traders go back to day jobs', 'Volume dries up and the rockets return to the launch pad.', { TSLA: -0.08, NFLX: -0.04 }),
  N('Pet-themed token mania floods group chats', 'Prices zoom, then wobble; everyone says they were early.', { DOGE: 0.17, SOL: 0.08 }),

  // Macro
  N('Central bank cuts interest rates by a quarter point', 'Tech and crypto both rally as borrowing gets cheaper.', { AAPL: 0.05, MSFT: 0.05, NVDA: 0.07, BTC: 0.09, ETH: 0.08 }),
  N('Central bank signals rates will stay higher for longer', 'Growth stocks wobble as expectations of cuts fade.', { NVDA: -0.08, TSLA: -0.07, BTC: -0.08 }),
  N('Oil prices surge on supply worries', 'Fuel costs rise, and shipping firms look nervously at their budgets.', { AMZN: -0.06, TSLA: 0.05 }, { 5: 1.25 }),
  N('Oil prices slide as inventories pile up', 'Cheaper gas lifts spirits across commuting nations.', { AMZN: 0.05, TSLA: -0.04 }, { 5: 0.8 }),
  N('Inflation cools more than expected', 'Markets exhale as grocery prices stop making headlines.', { AAPL: 0.05, AMZN: 0.06, META: 0.04 }),
  N('Jobs report comes in hot, investors fret about rates', 'Strong hiring is good news, though markets treat it as bad news again.', { NVDA: -0.06, MSFT: -0.03, ETH: -0.07 }),
  N('Dollar strengthens against major currencies', 'Multinationals warn that overseas revenue will look a little smaller.', { AAPL: -0.05, MSFT: -0.04 }),
  N('Holiday shopping forecast beats expectations', 'Early-season spending is brisk across stores and screens.', { AMZN: 0.08, AAPL: 0.04 }),
  N('Consumer confidence dips for a second month', 'Shoppers are trimming budgets and canceling that third streaming plan.', { AMZN: -0.05, NFLX: -0.05 }),
  N('Global shipping costs drop sharply', 'Container rates fall and online retailers smile.', { AMZN: 0.06 }),

  // AI and cloud
  N('Cloud provider announces massive new data center campus', 'The build is expected to power the next wave of AI tools.', { MSFT: 0.07, NVDA: 0.06 }),
  N('AI training costs fall as new methods spread', 'Smaller chips, bigger smiles for developers; chip makers shrug it off.', { MSFT: 0.04, GOOGL: 0.05, NVDA: -0.08 }),
  N('Big AI model release wows testers', 'Users call it fast, funny, and slightly too good at crosswords.', { GOOGL: 0.09, MSFT: 0.04 }),
  N('AI hype check: customers ask where the profits are', 'Analysts want to see revenue before the next round of buzzwords.', { NVDA: -0.09, MSFT: -0.04, GOOGL: -0.04 }),
  N('Enterprise software deals surge as firms automate paperwork', 'Boardrooms are buying tools that promise to fill out forms for them.', { MSFT: 0.08, AMZN: 0.04 }),
  N('Cloud pricing war breaks out among the big three', 'Customers enjoy discounts; shareholders enjoy less.', { AMZN: -0.07, MSFT: -0.06, GOOGL: -0.05 }),

  // Misc corporate
  N('Streaming bundle deal pairs shows with free shipping', 'Subscribers are pleased; rival services are rewriting their promo emails.', { AMZN: 0.05, NFLX: -0.05 }),
  N('Phone maker adds satellite messaging to the base model', 'Hikers and spaceship enthusiasts alike are thrilled.', { AAPL: 0.07 }),
  N('Wearables sales set a record on strong holiday promos', 'Smartwatch fans insist their steps count more than yours.', { AAPL: 0.06 }),
  N('Ad market rebounds after a quiet quarter', 'Brands are spending again, mostly on videos of cats and cars.', { META: 0.07, GOOGL: 0.06 }),
  N('Ad spending dips as brands tighten belts', 'Marketers cut budgets and ask the interns for "organic reach".', { META: -0.08, GOOGL: -0.06 }),
  N('New browser feature blocks more trackers by default', 'Advertisers sigh and begin drafting "innovative strategies".', { GOOGL: -0.05, META: -0.04, AAPL: 0.03 }),
  N('Video game console bundle sells out in minutes', 'Retailers report lines wrapping around the block, then around the block again.', { MSFT: 0.05, NVDA: 0.04 }),
  N('Streaming ad tier hits ten million viewers', 'The cheaper plan proves surprisingly popular with bargain hunters.', { NFLX: 0.08 }),
  N('Delivery drone program takes flight in five more regions', 'Packages arrive in minutes; birds file no complaints.', { AMZN: 0.07 }),
  N('Self-driving taxi pilot logs a million smooth rides', 'Passengers report mostly boring trips, which is the whole point.', { TSLA: 0.09, GOOGL: 0.04 }),
  N('Self-driving pilot paused after a confused cone incident', 'Engineers promise a patch and ask drivers to be nice to traffic cones.', { TSLA: -0.08, GOOGL: -0.04 }),
  N('Quarterly buyback announced, shareholders get a spring in step', 'The company plans to purchase billions of its own shares.', { AAPL: 0.06 }),
  N('Cloud storage price hike annoys millions of photo hoarders', 'Users are clearing out old selfies in record numbers.', { GOOGL: 0.02, AAPL: 0.02, MSFT: -0.03 }),
  N('Smart speaker sales stall as people prefer talking to themselves', 'Voice assistants report fewer "play something" requests.', { AMZN: -0.04, GOOGL: -0.03 }),
  N('Hardware supplier fire halts parts shipments for a week', 'Minor fire, major spreadsheet panic across device makers.', { AAPL: -0.07, NVDA: -0.04 }),
  N('Tech conference delivers few surprises, many snacks', 'Traders say the news was fully priced in and the muffins were not.', { MSFT: -0.04, AAPL: -0.03 }),

  // Regional events
  N('Bangkok tourism boom fills every hotel and street stall', 'Visitor numbers hit a record as direct flights multiply.', { AMZN: 0.03 }, { 3: 1.3 }),
  N('Dubai mega-expo opens with record crowds', 'Hotels, taxis, and cafes report sold-out weeks ahead.', { MSFT: 0.03 }, { 5: 1.3 }),
  N('Lagos tech hub lands major cloud investment', 'Startups celebrate new data centers and cheaper bandwidth.', { MSFT: 0.04, AMZN: 0.03 }, { 0: 1.25 }),
  N('Tokyo blackout darkens downtown for an evening', 'Neon dimmed, trains paused, and vending machines kept their cool.', { AAPL: -0.03 }, { 6: 0.75 }),
  N('Mumbai film festival breaks attendance records', 'Hotels bloom and streaming deals follow the red carpet.', { NFLX: 0.06 }, { 1: 1.25 }),
  N('Monsoon floods slow business in Dhaka and Delhi', 'Offices close early and delivery apps ask riders to stay dry.', { AMZN: -0.05 }, { 1: 0.75 }),
  N('Singapore hosts a sold-out tech summit', 'Visitors fill hotels and conference rooms from sunrise to midnight.', { GOOGL: 0.04, MSFT: 0.04 }, { 3: 1.25 }),
  N('Jakarta ferry strike snarls morning commutes', 'Commuters improvise; offices improvise worse.', { AMZN: -0.03 }, { 3: 0.8 }),
  N('Berlin hosts a giant music and tech week', 'Clubs and co-working spaces both report overflowing crowds.', { META: 0.03 }, { 4: 1.25 }),
  N('Paris heat wave sends tourists to museums with air conditioning', 'Cafes see fewer terrace customers and more ice cream.', { NFLX: -0.02 }, { 4: 0.85 }),
  N('London rail strike keeps commuters at home', 'Home offices thrive while city lunch spots do not.', { MSFT: 0.03 }, { 4: 0.8 }),
  N('Riyadh unveils a giant entertainment district', 'Concerts, esports, and flashy attractions are set to open next month.', { MSFT: 0.03, NFLX: 0.03 }, { 5: 1.25 }),
  N('Doha sports week fills hotels and fan zones', 'Visitors pour in for an international tournament and nonstop games.', { AAPL: 0.02 }, { 5: 1.25 }),
  N('Seoul K-pop mega-concert crashes ticket sites', 'Fans line up for hours and the economy hums along happily.', { NFLX: 0.04, GOOGL: 0.03 }, { 6: 1.3 }),
  N('Hong Kong harbor festival glows with lasers and drones', 'Hotels sell out and ferries run at full speed.', { META: 0.03 }, { 6: 1.25 }),
  N('Mexico City food festival draws a million visitors', 'Taco prices hold steady; hotel prices do not.', { AMZN: 0.03 }, { 2: 1.3 }),
  N('Buenos Aires peso wobble rattles local shops', 'Merchants rework price tags more often than they sweep.', { AMZN: -0.03 }, { 2: 0.75 }),
  N('Sao Paulo carnival season begins with dazzling floats', 'Streets fill, bars overflow, and cash registers sing.', { META: 0.03 }, { 2: 1.3 }),
  N('Nairobi safari season sets a visitor record', 'Hotels report full lodges and happy giraffes.', { GOOGL: 0.02 }, { 0: 1.25 }),
  N('Toronto film festival lights up downtown', 'Premieres, parties, and pop-ups pack the streets.', { NFLX: 0.04 }, { 7: 1.25 }),
  N('New York subway delays frustrate commuters for a week', 'Offices report lots of "stuck underground" excuses.', { AMZN: -0.02 }, { 7: 0.8 }),
  N('New York marathon weekend packs the five boroughs', 'Runners and cheerers fill hotels and every bagel shop.', { AAPL: 0.03 }, { 7: 1.25 }),
  N('Dubai flight hub reports record passenger numbers', 'Airlines add routes while shops in the terminals sell more luggage.', { AMZN: 0.03 }, { 5: 1.2 }),
  N('Big storm cancels flights across Europe for a day', 'Travelers camp in terminals with snacks and suspicious sandwiches.', { AMZN: -0.02 }, { 4: 0.85 }),
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const between = (lo, hi) => Math.round((lo + Math.random() * (hi - lo)) * 1000) / 1000;
const pct = (v) => Math.round(Math.abs(v) * 100);

const BEAT = [
  (n) => ({ headline: `${n} beats earnings forecasts`, body: `${n} reported a stronger quarter than analysts expected, and sounded cheerful about it.` }),
  (n) => ({ headline: `${n} posts a blowout quarter`, body: `Sales and profit both came in above expectations, and the call lasted exactly one happy hour.` }),
  (n) => ({ headline: `${n} raises its outlook after a strong quarter`, body: `Management told investors demand is running hotter than planned.` }),
  (n) => ({ headline: `Surprise profit jump lifts ${n}`, body: `Better margins and busy customers gave ${n} a quarter worth framing.` }),
  (n) => ({ headline: `${n} crushes the quarter, analysts scramble to update models`, body: `Estimates were beaten across the board, which made spreadsheets very busy.` }),
  (n) => ({ headline: `${n} earnings top estimates on healthy demand`, body: `The company cited steady customers and tight cost control for the upbeat results.` })
];
const MISS = [
  (n) => ({ headline: `${n} misses earnings forecasts`, body: `${n} reported a weaker quarter than analysts expected, and the call was very short.` }),
  (n) => ({ headline: `${n} stumbles in a soft quarter`, body: `Sales fell short of estimates and the outlook sounded cautious.` }),
  (n) => ({ headline: `${n} trims its outlook after a quiet quarter`, body: `Management said customers are being more careful with their wallets.` }),
  (n) => ({ headline: `Profit dip leaves ${n} shareholders sighing`, body: `Higher costs and softer demand squeezed the numbers for ${n}.` }),
  (n) => ({ headline: `${n} comes up short, analysts rewrite their notes`, body: `Estimates were missed across the board, so the red pens came out.` }),
  (n) => ({ headline: `${n} earnings land below estimates`, body: `The company blamed timing and tougher conditions, and promised a better next quarter.` })
];

function earnings(sym, name, beat) {
  const t = pick(beat ? BEAT : MISS)(name);
  const p = beat ? between(0.06, 0.14) : -between(0.06, 0.14);
  return { headline: t.headline, body: t.body, effects: { [sym]: p } };
}

const RUMOR_UP = [
  (n) => ({ headline: `Unconfirmed: whispers of a big ${n} announcement`, body: `A "totally reliable" group chat claims ${n} has a surprise coming, but nobody can find the source.` }),
  (n) => ({ headline: `Rumor mill: ${n} may be cooking up a hit product`, body: `An anonymous post says a launch is near; the company has not said a word.` }),
  (n) => ({ headline: `Traders swear ${n} is about to pop`, body: `Unverified chatter says insiders are excited, though the insiders are mostly cousins of the posters.` }),
  (n) => ({ headline: `Hearsay: ${n} reportedly eyeing a major partnership`, body: `Nothing is confirmed and a blurry screenshot is the only evidence.` })
];
const RUMOR_DOWN = [
  (n) => ({ headline: `Unconfirmed: whispers of trouble at ${n}`, body: `A "totally reliable" group chat claims ${n} has a rough quarter coming, but nobody can find the source.` }),
  (n) => ({ headline: `Rumor mill: ${n} may be delaying a big launch`, body: `An anonymous post says plans have slipped; the company has not said a word.` }),
  (n) => ({ headline: `Traders swear ${n} is about to slide`, body: `Unverified chatter says things look gloomy, though the source is a guy who also predicts the weather.` }),
  (n) => ({ headline: `Hearsay: ${n} reportedly facing slower sales`, body: `Nothing is confirmed and a blurry chart is the only evidence.` })
];

function rumor(sym, name, up) {
  return pick(up ? RUMOR_UP : RUMOR_DOWN)(name);
}

const DEBUNKS = [
  (n) => ({ headline: `${n} says the rumors were just that, rumors`, body: `A spokesperson called the chatter "creative fiction" and asked everyone to relax.` }),
  (n) => ({ headline: `Fact check: that ${n} rumor was nonsense`, body: `Nobody could find a source, a document, or even a decent screenshot.` }),
  (n) => ({ headline: `Rumor about ${n} fizzles out`, body: `The company said there is nothing to see here, and traders went back to refreshing charts.` }),
  (n) => ({ headline: `${n} responds to the rumor mill with a polite shrug`, body: `The statement was short, calm, and mildly amused.` }),
  (n) => ({ headline: `Analysts say the ${n} buzz had no basis`, body: `The "inside tip" turned out to be a forum post written at 3 a.m.` })
];

function debunk(sym, name) {
  return pick(DEBUNKS)(name);
}

const RECAPS = [
  'And that was {month}: charts went up, charts went down, and somebody lost a sandwich on the trading floor.',
  'That wraps {month}, folks. If you made money, it was skill. If you lost, it was the algorithm.',
  '{month} is in the books: bulls charged, bears yawned, and the coffee machine took the biggest hit.',
  'Closing out {month}, the market behaved exactly as predicted by nobody.',
  '{month} wrapped with more twists than a pretzel factory, and just as salty.',
  'Another {month} down: portfolios shook, wallets rattled, and a few brave souls checked their balance.',
  'That is {month} for you: volatile, dramatic, and somehow still better than a Monday meeting.',
  'And so ends {month}, a month that proved prices can go sideways, up, down, and occasionally all three.',
  '{month} closes with a flourish. Traders everywhere are pretending they planned this.',
  'Back to you in the studio: {month} had spice, surprise, and at least one fat-finger moment.',
  'That is the bell for {month}. Remember, past performance is no guarantee of anything, including lunch.',
  'Wrapping {month}: the bulls got their exercise and the bears got their naps.',
  '{month} is over. Experts will explain exactly what happened, right after it stops being a surprise.',
  'This just in: {month} is finished, and so are several diversification plans.',
  'That was {month}: some people bought the dip, some dipped their bought, and one dog coin did a cartwheel.',
  'Markets wrapped {month} in a mood best described as "optimistic but hiding under the desk".',
  '{month} ends with plenty of headlines, a few miracles, and one anchor who forgot what a bond is.',
  'And scene. {month} delivered drama, delivered charts, and did not deliver a refund.',
  'Good night from the desk. {month} had its moments, and we have the antacids to prove it.',
  '{month} is history. Next month promises to be calm, unless it is not, which is typical.'
];

const ROASTS = [
  '{name} finished with {worth} and still insists it was a "learning year".',
  '{name} turned a fortune into {worth}. Turns out buying high is a lifestyle.',
  '{name} wrapped up at {worth}, proving that confidence and returns are unrelated.',
  '{name} ends the game at {worth}. The portfolio was diversified into "vibes".',
  'Final worth for {name}: {worth}. Somewhere, an index fund is laughing politely.',
  '{name} checked prices every ten seconds and still got {worth}. Impressive, in a way.',
  '{name} walks away with {worth} and a firm belief that the market owes them an apology.',
  'With {worth}, {name} has achieved something rare: consistent mediocrity with great posture.',
  '{name} bought every dip and every dip bought back. Final: {worth}.',
  '{name} scored {worth}. Financial advisors have asked to study this "approach".',
  '{name} ends at {worth}, a number that looks better when you squint.',
  'Final tally: {name} with {worth}. The towers were shaky but the spirit was strong.',
  '{name} reached {worth} through a bold strategy of pressing buttons and hoping.',
  '{name}, worth {worth}, would like everyone to know the other players got lucky.',
  '{name} finished at {worth} after trusting a rumor from a "guy online". Classic.',
  'In the end, {name} had {worth} and a very detailed excuse sheet.',
  '{name} reports {worth} and an unshakable belief in the next dip.',
  '{name} held on to everything for dear life and ended with {worth}. Hands of cardboard.',
  'Congratulations to {name} on {worth}. The jail cell sends its regards.',
  '{name} ended with {worth}, which is technically a number and technically theirs.'
];

module.exports = { NEWS, EARNINGS: earnings, RUMOR: rumor, DEBUNK: debunk, RECAPS, ROASTS };
