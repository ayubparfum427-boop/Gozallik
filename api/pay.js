import crypto from 'node:crypto';
import { authed, db, getConfig, getUser, storagePut, tgPhoto, adminIds, fmt, count } from './_lib.js';

const ham = (a, b) => { let n = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } } return n; };

export async function checkPromo(code, plan) {
  code = String(code || '').trim().toUpperCase();
  if (!code) return null;
  const p = (await db(`ln_promos?code=eq.${encodeURIComponent(code)}&select=*`))[0];
  if (!p || !p.active) throw new Error('Promokod topilmadi');
  if (p.expires_at && new Date(p.expires_at) < new Date()) throw new Error('Promokod muddati tugagan');
  if (p.max_uses && p.used >= p.max_uses) throw new Error('Promokod limiti tugagan');
  return p;
}

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const b = req.body || {};
    const user = await getUser(v.user.id);
    if (!user) return res.status(401).json({ error: 'auth' });
    if (user.blocked) return res.status(403).json({ error: 'Hisobingiz bloklangan' });
    const plan = b.plan === 'Yillik' ? 'Yillik' : 'Oylik';
    const method = b.method === 'qr' ? 'qr' : 'card';
    const m = /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/.exec(String(b.image || ''));
    if (!m) return res.status(400).json({ error: 'Chek rasmi kerak' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 3_500_000) return res.status(413).json({ error: 'Rasm juda katta' });
    if (await count(`ln_payments?tg_id=eq.${user.tg_id}&status=eq.kutilmoqda`)) return res.status(409).json({ error: "Oldingi to'lovingiz tekshirilmoqda" });

    const cfg = await getConfig();
    const prices = cfg.prices || { month: 99000, year: 790000 };
    const base = plan === 'Yillik' ? prices.year : prices.month;
    let promo = null;
    try { promo = await checkPromo(b.promo, plan); } catch (e) { return res.status(400).json({ error: e.message }); }
    const sum = promo ? Math.round(base * (100 - promo.percent) / 100) : base;

    // Soxta / takroriy chekdan himoya
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    if (await count(`ln_payments?img_sha=eq.${sha}`)) return res.status(409).json({ error: 'Bu chek rasmi avval yuborilgan' });
    const dh = /^[0-9a-f]{16}$/.test(String(b.hash || '')) ? String(b.hash) : null;
    const flags = [];
    if (dh) {
      const recent = await db('ln_payments?select=img_hash,tg_id,status&img_hash=not.is.null&order=created_at.desc&limit=3000');
      const same = recent.find(r => ham(r.img_hash, dh) <= 5);
      if (same && same.status !== 'rad etildi') return res.status(409).json({ error: 'Bu chek rasmi avval yuborilgan' });
      if (same) flags.push("O'xshash chek oldin rad etilgan");
    } else flags.push('Rasm izi olinmadi');
    if (Date.now() - new Date(user.created_at).getTime() < 3600e3) flags.push("Yangi akkaunt (1 soatdan kam)");
    const todayTries = await count(`ln_payments?tg_id=eq.${user.tg_id}&created_at=gt.${new Date(Date.now() - 864e5).toISOString()}`);
    if (todayTries >= 2) flags.push(`24 soatda ${todayTries + 1}-urinish`);
    if (+b.w && +b.h && Math.max(+b.w, +b.h) < 600) flags.push('Rasm sifati past');
    const last4 = /^\d{4}$/.test(String(b.last4 || '')) ? String(b.last4) : null;
    if (!last4) flags.push("Karta oxirgi 4 raqami ko'rsatilmagan");
    const code = /^LS\d{4}$/.test(String(b.code || '')) ? String(b.code) : 'LS' + (1000 + crypto.randomInt(9000));

    const path = `${user.tg_id}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.jpg`;
    await storagePut('ln-receipts', path, buf, 'image/jpeg');
    const pay = (await db('ln_payments', { method: 'POST', body: { tg_id: user.tg_id, plan, sum, base_sum: base, promo: promo ? promo.code : null, method, code, last4, img_hash: dh, img_sha: sha, flags, receipt: path } }))[0];

    const who = `${user.name || 'Foydalanuvchi'}${user.username ? ' (@' + user.username + ')' : ''} · ID ${user.tg_id}`;
    const caption = `🧾 Yangi to'lov · ${code}\n\n${who}\nTarif: Premium ${plan}\nSumma: ${fmt(sum)}${promo ? ` (promokod ${promo.code} −${promo.percent}%, asl ${fmt(base)})` : ''}\nUsul: ${method === 'qr' ? 'QR kod' : 'Karta'}${last4 ? `\nKarta: •••• ${last4}` : ''}${flags.length ? '\n\n⚠️ ' + flags.join('\n⚠️ ') : ''}\n\n👉 Tasdiqlashdan oldin bank ilovangizda shu summa kelganini tekshiring.`;
    const kb = { inline_keyboard: [[{ text: '✅ Tasdiqlash', callback_data: `ok:${pay.id}` }, { text: '❌ Rad etish', callback_data: `no:${pay.id}` }]] };
    for (const a of await adminIds(['owner', 'payments'])) await tgPhoto(a, buf, caption.slice(0, 1020), kb).catch(() => {});
    res.status(200).json({ ok: true, code });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
