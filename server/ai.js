// Live AI for BIGBULL, written on the server by Groq (GROQ_API_KEY) or Claude (ANTHROPIC_API_KEY) (the API key never reaches browsers).
//  - news:     breaking market news with structured price effects (JSON)
//  - tip:      an insider tip = a future headline that may or may not come true
//  - rumor:    a sabotage rumor about one asset
//  - earnings: quarterly earnings stories
//  - recap:    a TV market anchor's end-of-month line
//  - roast:    end-of-game roast of every player
// Without credentials, internet, or in time, the built-in library in fallbackNews.js is used.
const Anthropic = require('@anthropic-ai/sdk');
const FB = require('./fallbackNews');
const { ASSETS } = require('./assets');
const { REGIONS } = require('./board');

const GROQ = process.env.GROQ_API_KEY || '';
let MODEL = GROQ ? (process.env.GROQ_MODEL || 'openai/gpt-oss-120b') : (process.env.AI_MODEL || 'claude-opus-5-5');
let client = null;
try { client = new Anthropic(); } catch { client = null; }
const hasCreds = () => !!GROQ || !!(client && (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE || process.env.AI_FORCE));

const SYMS = ASSETS.map((a) => a.sym);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const WORLD = `You write for "BIGBULL", a light-hearted multiplayer board game with a SIMULATED stock and crypto market.
All news is fictional and clearly part of a game. Tradeable assets: ${ASSETS.map((a) => `${a.sym} (${a.name}, ${a.kind})`).join(', ')}.
Board regions (id: name: cities): ${REGIONS.map((r, i) => `${i}: ${r.name}`).join('; ')}.
Strict rules: only plausible, everyday business and market events (product launches, earnings, outages, supply chains, regulation, hype, macro, weather, tourism, city events). Never write about crimes, fraud, lawsuits accusing wrongdoing, scandals, deaths, or any real named person. PG, punchy, a little witty.`;

const NEWS_SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    body: { type: 'string' },
    effects: {
      type: 'array',
      items: {
        type: 'object',
        properties: { sym: { type: 'string', enum: SYMS }, pct: { type: 'number' } },
        required: ['sym', 'pct'],
        additionalProperties: false,
      },
    },
    region: { type: 'integer' },
    rentMult: { type: 'number' },
  },
  required: ['headline', 'body', 'effects', 'region', 'rentMult'],
  additionalProperties: false,
};

// Groq: OpenAI-compatible chat API. JSON mode + the schema in the prompt; clean() validates the result.
// If the configured model is gone (404), ask Groq what it serves and switch to the best match once.
const GROQ_PREFER = ['llama-3.3-70b-versatile', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'moonshotai/kimi-k2-instruct-0905', 'moonshotai/kimi-k2-instruct', 'meta-llama/llama-4-scout-17b-16e-instruct', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'];
let groqPicked = false;
async function pickGroqModel() {
  groqPicked = true;
  const res = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${GROQ}` } });
  if (!res.ok) throw new Error(`groq models ${res.status}`);
  const ids = ((await res.json()).data || []).filter((m) => m.active !== false).map((m) => m.id);
  const chat = ids.filter((id) => !/whisper|tts|guard|playai|orpheus|distil|compound|prompt-guard/i.test(id));
  const next = GROQ_PREFER.find((m) => chat.includes(m)) || chat.find((id) => /llama|kimi|qwen|gpt-oss|mistral|gemma/i.test(id)) || chat[0];
  if (!next) throw new Error('groq: no chat models');
  console.log(`  [ai] Groq model ${MODEL} unavailable, switching to ${next}`);
  MODEL = next;
}
async function callGroq(system, user, opts) {
  try { return await callGroqOnce(system, user, opts); }
  catch (e) {
    if (String(e.message).includes('groq 404') && !groqPicked) { await pickGroqModel(); return callGroqOnce(system, user, opts); }
    throw e;
  }
}
async function callGroqOnce(system, user, { json, timeout, maxTokens }) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${GROQ}` },
      body: JSON.stringify({
        model: MODEL, max_tokens: /gpt-oss|qwen3/.test(MODEL) ? maxTokens * 3 : maxTokens, temperature: 0.9,
        ...(/gpt-oss/.test(MODEL) ? { reasoning_effort: 'low' } : {}),
        messages: [
          { role: 'system', content: json ? `${system}\nReply with ONLY a JSON object that matches this JSON Schema: ${JSON.stringify(json)}` : system },
          { role: 'user', content: user },
        ],
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) { const t = await res.text().catch(() => ''); throw new Error(`groq ${res.status} ${t.slice(0, 160)}`); }
    const d = await res.json();
    let text = String((d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || '').trim();
    text = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    if (json) { const a = text.indexOf('{'), b = text.lastIndexOf('}'); if (a >= 0 && b > a) text = text.slice(a, b + 1); }
    if (!text) throw new Error('empty');
    return json ? JSON.parse(text) : text;
  } finally { clearTimeout(timer); }
}

async function call(system, user, { json, timeout = 9000, maxTokens = 1024 } = {}) {
  if (!hasCreds()) throw new Error('no-creds');
  if (GROQ) return callGroq(system, user, { json, timeout, maxTokens });
  const req = {
    model: MODEL,
    max_tokens: maxTokens,
    output_config: json ? { effort: 'low', format: { type: 'json_schema', schema: json } } : { effort: 'low' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content: user }],
  };
  const msg = await client.beta.messages.create(req, { timeout, maxRetries: 0 });
  if (msg.stop_reason === 'refusal') throw new Error('refusal');
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
  if (!text) throw new Error('empty');
  return json ? JSON.parse(text) : text;
}

const log = (kind, e) => console.log(`  [ai] ${kind} used a built-in line (${e.status || e.message || e.name})`);

// normalise a news item from Claude or the library into one shape
function clean(n, live) {
  const effects = {};
  if (Array.isArray(n.effects)) for (const e of n.effects) { if (SYMS.includes(e.sym)) effects[e.sym] = clamp(+e.pct || 0, -0.2, 0.2); }
  else for (const [k, v] of Object.entries(n.effects || {})) if (SYMS.includes(k)) effects[k] = clamp(+v || 0, -0.2, 0.2);
  let regions = {};
  if (n.regions) regions = n.regions;
  else if (Number.isInteger(n.region) && n.region >= 0 && n.region < REGIONS.length && Math.abs((n.rentMult || 1) - 1) > 0.01) {
    regions = { [n.region]: clamp(n.rentMult, 0.6, 1.5) };
  }
  return { headline: String(n.headline || '').slice(0, 110), body: String(n.body || '').slice(0, 240), effects, regions, live: !!live };
}

// focus = { sym, name, dir: 1|-1 } chosen by the game so coverage and direction stay balanced.
async function news(context, timeout = 9000, focus = null) {
  const steer = focus ? `\nThis story MUST be mainly about ${focus.name} (${focus.sym}) and push it ${focus.dir > 0 ? 'UP' : 'DOWN'} by 5-12%. You may add at most one smaller effect on a related asset.` : '\nMix good and bad news across stories.';
  try {
    const n = await call(WORLD, `Write ONE breaking news story for the in-game market right now.
Game context: ${context}${steer}
Give 1-3 asset effects as fractional price moves (e.g. 0.08 = +8%, -0.12 = -12%; stocks within ±0.15, crypto within ±0.2).
If the story is about a board region, set region to its id and rentMult between 0.7 and 1.4 (rent change for that region this month); otherwise region -1 and rentMult 1.
Headline max 70 characters. Body one sentence, max 150 characters.`, { json: NEWS_SCHEMA, timeout });
    return enforce(clean(n, true), focus);
  } catch (e) {
    log('news', e);
    // backup: prefer a library story that moves the focus asset the right way
    const fit = focus ? FB.NEWS.filter((x) => { const c = clean(x, false); return Math.sign(c.effects[focus.sym] || 0) === focus.dir; }) : [];
    return enforce(clean(pick(fit.length ? fit : FB.NEWS), false), focus);
  }
}

// make sure the story actually moves the chosen asset in the chosen direction
function enforce(item, focus) {
  if (!focus) return item;
  // side effects: at most one other asset, small, so the writer can't keep nudging a favourite
  const side = Object.entries(item.effects).filter(([k]) => k !== focus.sym).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const v = item.effects[focus.sym];
  item.effects = {};
  if (side) item.effects[side[0]] = Math.max(-0.04, Math.min(0.04, side[1]));
  if (v) item.effects[focus.sym] = v;
  if (!v || Math.sign(v) !== focus.dir || Math.abs(v) < 0.04) item.effects[focus.sym] = focus.dir * (0.05 + Math.random() * 0.07);
  return item;
}

async function rumor(sym, up, timeout = 7000) {
  const a = ASSETS.find((x) => x.sym === sym) || { name: String(sym) };
  try {
    const n = await call(WORLD, `Write an UNVERIFIED market rumor (it will be debunked later) that would push ${a.name} (${sym}) ${up ? 'UP' : 'DOWN'}. Start the headline with "RUMOR:". Return effects with just ${sym} (any pct; it is ignored), region -1, rentMult 1. Headline max 70 chars, body one sentence max 140 chars.`, { json: NEWS_SCHEMA, timeout });
    return { headline: String(n.headline).slice(0, 110), body: String(n.body).slice(0, 240), live: true };
  } catch (e) { log('rumor', e); return { ...FB.RUMOR(sym, a.name, up), live: false }; }
}

async function earnings(list, timeout = 12000) {
  // list: [{sym, name, beat}]
  const schema = { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { sym: { type: 'string', enum: SYMS }, headline: { type: 'string' }, body: { type: 'string' } }, required: ['sym', 'headline', 'body'], additionalProperties: false } } }, required: ['items'], additionalProperties: false };
  try {
    const r = await call(WORLD, `Quarterly earnings season. Write a short earnings headline (max 60 chars) and one-sentence body (max 120 chars) for each company, matching whether it beat or missed:
${list.map((x) => `${x.sym} ${x.name}: ${x.beat ? 'BEAT expectations' : 'MISSED expectations'}`).join('\n')}`, { json: schema, timeout, maxTokens: 2048 });
    return list.map((x) => {
      const it = (Array.isArray(r.items) ? r.items : []).find((i) => i && i.sym === x.sym) || null;
      const fb = FB.EARNINGS(x.sym, x.name, x.beat);
      return { headline: it ? it.headline.slice(0, 100) : fb.headline, body: it ? it.body.slice(0, 200) : fb.body, effects: fb.effects, live: !!it };
    });
  } catch (e) {
    log('earnings', e);
    return list.map((x) => ({ ...FB.EARNINGS(x.sym, x.name, x.beat), live: false }));
  }
}

async function recap(month, summary, timeout = 8000) {
  try {
    const t = await call(`${WORLD}\nYou are the game's TV market anchor. Reply with ONE punchy line (max 28 words) wrapping up the month, mentioning players by name. No emojis, no quotation marks.`, `Month: ${month}. What happened: ${summary}`, { timeout });
    return { text: t.replace(/^["']|["']$/g, '').slice(0, 260), live: true };
  } catch (e) { log('recap', e); return { text: pick(FB.RECAPS).replace(/\{month\}/g, month), live: false }; }
}

async function roast(players, timeout = 12000) {
  try {
    const t = await call(`${WORLD}\nThe game just ended. You are the anchor doing the closing segment. Roast every player in one short witty sentence each (max 25 words each), using their stats. Format: one line per player starting with their name and a colon. PG, no emojis.`,
      players.map((p) => `${p.name}: net worth $${p.worth}, cash $${p.cash}, properties ${p.props}, times jailed ${p.jailed}, insider trades ${p.tipTrades}, sabotages ${p.sabotages}`).join('\n'), { timeout });
    const lines = {};
    for (const line of t.split('\n')) {
      const m = line.match(/^\W*([^:]{1,20}):\s*(.+)$/);
      if (m) { const p = players.find((x) => x.name.toLowerCase() === m[1].trim().toLowerCase()); if (p) lines[p.id] = m[2].trim().slice(0, 200); }
    }
    for (const p of players) if (!lines[p.id]) lines[p.id] = pick(FB.ROASTS).replace(/\{name\}/g, p.name).replace(/\{worth\}/g, '$' + p.worth);
    return { lines, live: true };
  } catch (e) {
    log('roast', e);
    const lines = {};
    for (const p of players) lines[p.id] = pick(FB.ROASTS).replace(/\{name\}/g, p.name).replace(/\{worth\}/g, '$' + p.worth);
    return { lines, live: false };
  }
}

module.exports = { _enforce: enforce, news, rumor, earnings, recap, roast, debunk: FB.DEBUNK, aiEnabled: hasCreds, MODEL };
