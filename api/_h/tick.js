import { db, tg, appUrl, SECRET } from '../_lib.js';

// Har 5 daqiqada (Supabase pg_cron): rejali xabarlar va muddati tugayotgan Premium eslatmalari
const userFilter = t => {
  const n = new Date().toISOString(), ago = d => new Date(Date.now() - d * 864e5).toISOString();
  return { free: `&or=(premium_until.is.null,premium_until.lt.${n})`, premium: `&premium_until=gt.${n}`, inactive3: `&last_seen=lt.${ago(3)}`, inactive7: `&last_seen=lt.${ago(7)}` }[t] || '';
};

export default async function handler(req, res) {
  const key = req.query.key || (req.headers.authorization || '').replace('Bearer ', '');
  if (!SECRET || key !== SECRET) return res.status(401).json({ error: 'no' });
  const kb = { inline_keyboard: [[{ text: "📖 Lisan'ni ochish", web_app: { url: appUrl(req) } }]] };
  const out = { scheduled: 0, expiring: 0 };
  try {
    // 1) Rejali xabarlar
    const due = await db(`ln_scheduled?status=eq.kutilmoqda&send_at=lte.${new Date().toISOString()}&order=send_at.asc&limit=3`);
    for (const s of due) {
      const lock = await db(`ln_scheduled?id=eq.${s.id}&status=eq.kutilmoqda`, { method: 'PATCH', body: { status: 'yuborilmoqda' } });
      if (!lock.length) continue;
      const users = await db(`ln_users?select=tg_id&blocked=is.false${userFilter(s.target)}&order=last_seen.desc&limit=400`);
      let sent = 0;
      for (const u of users) { const r = await tg('sendMessage', { chat_id: u.tg_id, text: s.text, reply_markup: kb }); if (r.ok) sent++; await new Promise(z => setTimeout(z, 40)); }
      await db(`ln_scheduled?id=eq.${s.id}`, { method: 'PATCH', body: { status: 'yuborildi', sent }, prefer: 'return=minimal' });
      out.scheduled++;
    }
    // 2) Premium (yoki sinov) muddati 24 soat ichida tugaydiganlar
    const n = new Date().toISOString(), d1 = new Date(Date.now() + 864e5).toISOString();
    const exp = await db(`ln_users?select=tg_id,trial_used,premium_until&blocked=is.false&premium_until=gt.${n}&premium_until=lt.${d1}&exp_notified_at=is.null&limit=200`);
    for (const u of exp) {
      const paid = await db(`ln_payments?tg_id=eq.${u.tg_id}&status=eq.tasdiqlandi&select=id&limit=1`);
      const text = !paid.length && u.trial_used
        ? "⏳ Bepul sinov muddatingiz ertaga tugaydi!\n\nBarcha darslar, AI ustoz va mashqlar ochiq qolishi uchun Premium'ga o'ting: Profil → Tariflar 💎"
        : "⏳ Premium muddatingiz ertaga tugaydi.\n\nDarslarni to'xtatmaslik uchun Premium'ni uzaytiring: Profil → Tariflar 💎";
      await tg('sendMessage', { chat_id: u.tg_id, text, reply_markup: kb });
      await db(`ln_users?tg_id=eq.${u.tg_id}`, { method: 'PATCH', body: { exp_notified_at: n }, prefer: 'return=minimal' });
      out.expiring++;
    }
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: String(e.message || e), ...out });
  }
}
