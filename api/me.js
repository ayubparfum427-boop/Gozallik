import { authed, db, getConfig, getUser, isAdmin, premiumActive, today, count } from './_lib.js';

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const u = v.user;
    const name = [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 80);
    // Hammasi parallel: foydalanuvchi, sozlamalar, kutilayotgan to'lov
    let [user, cfg, pending] = await Promise.all([
      getUser(u.id), getConfig(), count(`ln_payments?tg_id=eq.${u.id}&status=eq.kutilmoqda`)
    ]);
    if (!user) {
      let ref = null;
      const m = /^ref_(\d+)$/.exec(v.start || '');
      if (m && Number(m[1]) !== u.id) ref = Number(m[1]);
      user = (await db('ln_users', { method: 'POST', body: { tg_id: u.id, name, username: u.username || null, ref_by: ref } }))[0];
    } else {
      await db(`ln_users?tg_id=eq.${u.id}`, { method: 'PATCH', body: { name, username: u.username || null, last_seen: new Date().toISOString() }, prefer: 'return=minimal' }).catch(() => {});
    }
    const prem = premiumActive(user);
    const s = cfg.settings || {};
    res.status(200).json({
      user: { id: u.id, name, premium: prem, premium_until: user.premium_until },
      state: user.state || {},
      content: cfg.content || null,
      settings: s, prices: cfg.prices || null, card: cfg.card || null,
      admin: isAdmin(u.id),
      bot: cfg.bot_username || null,
      pending: pending > 0,
      aiUsed: user.ai_day === today() ? user.ai_count : 0,
      voice: { tts: !!process.env.ELEVENLABS_API_KEY, stt: !!process.env.ELEVENLABS_API_KEY },
      ai: !!process.env.ANTHROPIC_API_KEY
    });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
