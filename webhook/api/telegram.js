// Vercel serverless webhook for @ShnoBajer_bot — answers instantly.
// No bot token here: the reply is returned in the HTTP response ("method" call), which Telegram executes.
// The bot logic (core/bot.js) and data are loaded from GitHub Pages, so a push to the repo updates the bot.
const SITE = 'https://ghoul-04.github.io/jadwali/';
let cache = null;

async function load() {
  if (cache && Date.now() - cache.at < 5 * 60e3) return cache;
  const v = Math.floor(Date.now() / 300e3);
  const get = async (p) => {
    const r = await fetch(`${SITE}${p}?v=${v}`);
    if (!r.ok) throw new Error(`${p} ${r.status}`);
    return r.text();
  };
  const [sch, exa, bot, json] = await Promise.all([get('core/schedule.js'), get('core/exams.js'), get('core/bot.js'), get('data/schedule.json')]);
  const url = (src) => `data:text/javascript;base64,${Buffer.from(src).toString('base64')}`;
  const A = url(sch);
  const B = url(exa.replaceAll("'./schedule.js'", `'${A}'`));
  const C = url(bot.replaceAll("'./schedule.js'", `'${A}'`).replaceAll("'./exams.js'", `'${B}'`));
  cache = { at: Date.now(), mod: await import(C), data: JSON.parse(json) };
  return cache;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('ok');
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret || req.headers['x-telegram-bot-api-secret-token'] !== secret) return res.status(401).end();
  try {
    const { mod, data } = await load();
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const out = mod.botReply(data, body, new Date());
    res.setHeader('content-type', 'application/json');
    return res.status(200).send(JSON.stringify(out || {}));
  } catch (e) {
    console.error('bot error:', e.message);
    return res.status(200).send('{}');
  }
}
