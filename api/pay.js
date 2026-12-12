import crypto from 'node:crypto';
import { authed, db, getConfig, getUser, storagePut, tgPhoto, ADMINS, fmt, count } from './_lib.js';

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const plan = req.body.plan === 'Yillik' ? 'Yillik' : 'Oylik';
    const img = String(req.body.image || '');
    const m = /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/.exec(img);
    if (!m) return res.status(400).json({ error: 'Chek rasmi kerak' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 3_500_000) return res.status(413).json({ error: 'Rasm juda katta' });
    if (await count(`ln_payments?tg_id=eq.${v.user.id}&status=eq.kutilmoqda`)) return res.status(409).json({ error: "Oldingi to'lovingiz tekshirilmoqda" });
    const cfg = await getConfig();
    const prices = cfg.prices || { month: 99000, year: 790000 };
    const sum = plan === 'Yillik' ? prices.year : prices.month;
    const path = `${v.user.id}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.jpg`;
    await storagePut('ln-receipts', path, buf, 'image/jpeg');
    const pay = (await db('ln_payments', { method: 'POST', body: { tg_id: v.user.id, plan, sum, receipt: path } }))[0];
    const u = await getUser(v.user.id);
    const who = `${u?.name || 'Foydalanuvchi'}${u?.username ? ' (@' + u.username + ')' : ''} · ID ${v.user.id}`;
    const kb = { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: `ok:${pay.id}` }, { text: '❌ Rad etish', callback_data: `no:${pay.id}` }]] };
    for (const a of ADMINS) {
      await tgPhoto(a, buf, `🧾 Yangi to'lov\n\n${who}\nTarif: Premium ${plan}\nSumma: ${fmt(sum)}`, kb).catch(() => {});
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
