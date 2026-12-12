import { db, getConfig, tg, appUrl, SECRET, today } from './_lib.js';

// Har kuni bir marta: bugun kirmagan o'quvchilarga eslatma
const TEXTS = [
  "📖 Bugungi darsingiz kutyapti! 5 daqiqa ajrating — har kuni oz-ozdan o'rganish eng samarali yo'l.",
  "🔁 Takrorlash vaqti! Unutishdan oldin so'zlaringizni mustahkamlang.",
  "🎙 Bugun talaffuz mashqi qilib ko'ring: 3 ta so'z ayting, AI ustoz baholaydi.",
  "✍ Yozish mashqi: bugun 5 ta so'zni arabcha yozib ko'ring!",
  "💬 Yangi dialog: rol o'ynab arabcha gapirib ko'ring."
];

export default async function handler(req, res) {
  if (!SECRET || req.headers.authorization !== `Bearer ${SECRET}`) return res.status(401).json({ error: 'no' });
  try {
    const cfg = await getConfig();
    if (cfg.settings && cfg.settings.remind === false) return res.json({ skipped: true });
    const start = new Date(today() + 'T00:00:00+05:00').toISOString();
    const users = await db(`ln_users?select=tg_id,name,state&last_seen=lt.${start}&order=last_seen.desc&limit=300`);
    const text = TEXTS[new Date().getDate() % TEXTS.length];
    const kb = { inline_keyboard: [[{ text: "📖 Lisan'ni ochish", web_app: { url: appUrl(req) } }]] };
    let sent = 0;
    for (const u of users) {
      if (u.state && u.state.remind === false) continue;
      const r = await tg('sendMessage', { chat_id: u.tg_id, text, reply_markup: kb });
      if (r.ok) sent++;
      await new Promise(s => setTimeout(s, 40));
    }
    res.json({ sent, total: users.length });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
