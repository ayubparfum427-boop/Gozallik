import { authed, db } from '../_lib.js';

// Statistika uchun voqealar: ilova ochildi, dars ochildi/tugadi, test javobi, AI savol, talaffuz, yozish
const KINDS = ['open', 'lopen', 'ldone', 'qa', 'ai', 'pron', 'write', 'dial', 'story', 'place'];

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const list = (Array.isArray(req.body.events) ? req.body.events : []).slice(0, 40)
      .filter(e => e && KINDS.includes(e.k))
      .map(e => ({ tg_id: v.user.id, kind: e.k, ref: e.r == null ? null : String(e.r).slice(0, 160), ok: e.o == null ? null : Math.max(0, Math.min(100, Math.round(+e.o))) }));
    if (list.length) await db('ln_events', { method: 'POST', body: list, prefer: 'return=minimal' });
    res.json({ ok: true, n: list.length });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
