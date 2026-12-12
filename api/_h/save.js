import { authed, db } from '../_lib.js';

const DROP = ['premium', 'pending', 'admin', 'ai'];

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const st = req.body.state;
    if (!st || typeof st !== 'object') return res.status(400).json({ error: 'state' });
    const clean = { ...st };
    DROP.forEach(k => delete clean[k]);
    if (JSON.stringify(clean).length > 300000) return res.status(413).json({ error: 'katta' });
    await db(`ln_users?tg_id=eq.${v.user.id}`, { method: 'PATCH', body: { state: clean, last_seen: new Date().toISOString(), xp: Math.max(0, Math.round(+clean.xp || 0)), lessons_done: Object.keys(clean.done || {}).length }, prefer: 'return=minimal' });
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
