import { authed, db, count, isAdmin, setConfig, storageSign, decidePayment, tg, appUrl } from './_lib.js';

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  if (!isAdmin(v.user.id)) return res.status(403).json({ error: 'Faqat admin uchun' });
  const b = req.body;
  try {
    switch (b.action) {
      case 'stats': {
        const now = new Date().toISOString();
        const [users, premium, pending] = await Promise.all([
          count('ln_users?select=tg_id'),
          count(`ln_users?select=tg_id&premium_until=gt.${now}`),
          count('ln_payments?select=id&status=eq.kutilmoqda')
        ]);
        const paid = await db('ln_payments?select=sum&status=eq.tasdiqlandi');
        const week = new Date(Date.now() - 7 * 864e5).toISOString();
        const active = await count(`ln_users?select=tg_id&last_seen=gt.${week}`);
        return res.json({ users, premium, pending, active, revenue: paid.reduce((a, p) => a + p.sum, 0) });
      }
      case 'payments': {
        const rows = await db('ln_payments?select=*,ln_users(name,username)&order=created_at.desc&limit=60');
        const out = await Promise.all(rows.map(async p => ({
          id: p.id, plan: p.plan, sum: p.sum, status: p.status, date: p.created_at,
          name: (p.ln_users && p.ln_users.name) || String(p.tg_id), username: p.ln_users && p.ln_users.username, tg_id: p.tg_id,
          receipt: p.receipt && p.status === 'kutilmoqda' ? await storageSign('ln-receipts', p.receipt) : null
        })));
        return res.json({ payments: out });
      }
      case 'decide': {
        if (!['tasdiqlandi', 'rad etildi'].includes(b.status)) return res.status(400).json({ error: 'status' });
        const r = await decidePayment(b.id, b.status);
        return res.json({ ok: true, already: !!r.already });
      }
      case 'saveContent': {
        if (!b.content || !Array.isArray(b.content.lessons)) return res.status(400).json({ error: 'content' });
        if (JSON.stringify(b.content).length > 900000) return res.status(413).json({ error: 'katta' });
        await setConfig('content', b.content);
        return res.json({ ok: true });
      }
      case 'saveSettings': {
        if (b.settings) await setConfig('settings', b.settings);
        if (b.prices) await setConfig('prices', { month: Math.max(0, +b.prices.month || 0), year: Math.max(0, +b.prices.year || 0) });
        if (b.card) await setConfig('card', { number: String(b.card.number || '').slice(0, 40), owner: String(b.card.owner || '').slice(0, 60) });
        return res.json({ ok: true });
      }
      case 'broadcast': {
        const text = String(b.text || '').trim().slice(0, 3500);
        if (!text) return res.status(400).json({ error: 'Matn kerak' });
        const now = new Date().toISOString();
        const filter = b.target === 'free' ? `&or=(premium_until.is.null,premium_until.lt.${now})` : b.target === 'premium' ? `&premium_until=gt.${now}` : '';
        const users = await db(`ln_users?select=tg_id${filter}&order=last_seen.desc&limit=400`);
        let ok = 0;
        const kb = { inline_keyboard: [[{ text: '📖 Lisan\'ni ochish', web_app: { url: appUrl(req) } }]] };
        for (const u of users) {
          const r = await tg('sendMessage', { chat_id: u.tg_id, text, reply_markup: kb });
          if (r.ok) ok++;
          await new Promise(s => setTimeout(s, 40));
        }
        return res.json({ ok: true, sent: ok, total: users.length });
      }
      default: return res.status(400).json({ error: 'action' });
    }
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
