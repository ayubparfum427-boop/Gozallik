import { authed, db, getConfig, getUser, roleOf, premiumActive, today, count, logEvent } from './_lib.js';

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const u = v.user;
    const name = [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 80);
    // Hammasi parallel: foydalanuvchi, sozlamalar, kutilayotgan to'lov
    let [user, cfg, pending] = await Promise.all([
      getUser(u.id), getConfig(), count(`ln_payments?tg_id=eq.${u.id}&status=eq.kutilmoqda`)
    ]);
    const st0 = cfg.settings || {};
    const trialDays = st0.trialOn ? Math.max(0, Math.min(30, +st0.trialDays || 3)) : 0;
    let trialNew = false;
    if (!user) {
      let ref = null;
      const m = /^ref_(\d+)$/.exec(v.start || '');
      if (m && Number(m[1]) !== u.id) ref = Number(m[1]);
      user = (await db('ln_users', { method: 'POST', body: { tg_id: u.id, name, username: u.username || null, ref_by: ref } }))[0];
    }
    const patch = { name, username: u.username || null, last_seen: new Date().toISOString(), opened: true };
    // Bepul sinov: birinchi marta ilovani ochganda (bir marta)
    if (trialDays && !user.trial_used && !premiumActive(user)) {
      patch.trial_used = true;
      patch.premium_until = new Date(Date.now() + trialDays * 864e5).toISOString();
      user.premium_until = patch.premium_until; user.trial_used = true; trialNew = trialDays;
    } else if (trialDays && !user.trial_used) patch.trial_used = true;
    await Promise.all([
      db(`ln_users?tg_id=eq.${u.id}`, { method: 'PATCH', body: patch, prefer: 'return=minimal' }).catch(() => {}),
      logEvent(u.id, 'open')
    ]);
    if (user.blocked) return res.status(200).json({ blocked: true });
    const prem = premiumActive(user);
    const s = cfg.settings || {};
    res.status(200).json({
      user: { id: u.id, name, premium: prem, premium_until: user.premium_until },
      state: user.state || {},
      content: cfg.content || null,
      settings: s, prices: cfg.prices || null, card: cfg.card || null,
      admin: roleOf(u.id, cfg),
      trialNew,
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
