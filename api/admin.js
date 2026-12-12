import crypto from 'node:crypto';
import {
  authed, db, count, rpc, getConfig, setConfig, getUser, storageSign, decidePayment, tg, tgDoc, appUrl,
  roleOf, can, signToken, checkToken, pinHash, premiumActive, fmt, isOwner
} from './_lib.js';

const enc = encodeURIComponent;
const now = () => new Date().toISOString();
const ago = d => new Date(Date.now() - d * 864e5).toISOString();
const ahead = d => new Date(Date.now() + d * 864e5).toISOString();
const openKb = req => ({ inline_keyboard: [[{ text: "📖 Lisan'ni ochish", web_app: { url: appUrl(req) } }]] });
const USER_COLS = 'tg_id,name,username,premium_until,last_seen,created_at,xp,lessons_done,blocked,trial_used,ref_by,opened';

function userFilter(f) {
  const n = now();
  switch (f) {
    case 'premium': return `&premium_until=gt.${n}`;
    case 'free': return `&or=(premium_until.is.null,premium_until.lt.${n})`;
    case 'inactive3': return `&last_seen=lt.${ago(3)}`;
    case 'inactive7': return `&last_seen=lt.${ago(7)}`;
    case 'expiring': return `&premium_until=gt.${n}&premium_until=lt.${ahead(3)}`;
    case 'blocked': return `&blocked=is.true`;
    default: return '';
  }
}
async function sendMany(ids, text, req) {
  let ok = 0;
  for (const id of ids) {
    const r = await tg('sendMessage', { chat_id: id, text, reply_markup: openKb(req) });
    if (r.ok) ok++;
    await new Promise(s => setTimeout(s, 40));
  }
  return ok;
}
const csvCell = v => { const s = v == null ? '' : String(v); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const toCsv = (head, rows) => [head.join(';'), ...rows.map(r => r.map(csvCell).join(';'))].join('\n');
const dt = v => v ? new Date(v).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent' }) : '';

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  const b = req.body || {};
  const me = v.user.id;
  try {
    const cfg = await getConfig();
    const role = roleOf(me, cfg);
    if (!role) return res.status(403).json({ error: 'Faqat admin uchun' });

    /* ---- PIN ---- */
    const pins = cfg.pins || {};
    if (b.action === 'pinStatus') return res.json({ hasPin: !!pins[me], role });
    if (b.action === 'pin') {
      const pin = String(b.pin || '');
      if (!/^\d{4,8}$/.test(pin)) return res.status(400).json({ error: 'PIN 4–8 ta raqamdan iborat bo\'lsin' });
      const tries = cfg.pin_tries || {};
      const t = tries[me] || { n: 0, until: 0 };
      if (Date.now() < t.until) return res.status(429).json({ error: `Ko'p urinish. ${Math.ceil((t.until - Date.now()) / 60000)} daqiqadan keyin qayta urinib ko'ring` });
      if (!pins[me]) {
        const salt = crypto.randomBytes(8).toString('hex');
        pins[me] = { salt, hash: pinHash(pin, salt) };
        await setConfig('pins', pins);
        return res.json({ token: signToken(me), role, created: true });
      }
      if (pinHash(pin, pins[me].salt) !== pins[me].hash) {
        t.n++; if (t.n >= 5) { t.until = Date.now() + 15 * 60e3; t.n = 0; }
        tries[me] = t; await setConfig('pin_tries', tries);
        return res.status(401).json({ error: "PIN noto'g'ri" });
      }
      if (tries[me]) { delete tries[me]; await setConfig('pin_tries', tries); }
      return res.json({ token: signToken(me), role });
    }
    if (!checkToken(b.token, me)) return res.status(401).json({ error: 'PIN kerak', code: 'pin' });
    if (!can(role, b.action)) return res.status(403).json({ error: "Bu amal uchun ruxsatingiz yo'q" });

    switch (b.action) {
      case 'pinChange': {
        if (!pins[me] || pinHash(String(b.old || ''), pins[me].salt) !== pins[me].hash) return res.status(401).json({ error: "Eski PIN noto'g'ri" });
        if (!/^\d{4,8}$/.test(String(b.pin || ''))) return res.status(400).json({ error: "Yangi PIN 4–8 raqam bo'lsin" });
        const salt = crypto.randomBytes(8).toString('hex');
        pins[me] = { salt, hash: pinHash(String(b.pin), salt) };
        await setConfig('pins', pins);
        return res.json({ ok: true });
      }
      case 'pinReset': {
        delete pins[String(b.tg_id)]; await setConfig('pins', pins);
        return res.json({ ok: true });
      }

      /* ---- Statistika ---- */
      case 'stats': {
        const n = now();
        const [users, premium, pending, active, today, paid] = await Promise.all([
          count('ln_users?select=tg_id'),
          count(`ln_users?select=tg_id&premium_until=gt.${n}`),
          count('ln_payments?select=id&status=eq.kutilmoqda'),
          count(`ln_users?select=tg_id&last_seen=gt.${ago(7)}`),
          count(`ln_users?select=tg_id&last_seen=gt.${ago(1)}`),
          db('ln_payments?select=sum&status=eq.tasdiqlandi')
        ]);
        return res.json({ users, premium, pending, active, today, revenue: paid.reduce((a, p) => a + p.sum, 0), role });
      }
      case 'revenue': {
        const [rev, daily, funnel, refs] = await Promise.all([rpc('ln_revenue', { days: 30 }), rpc('ln_daily', { days: 14 }), rpc('ln_funnel'), rpc('ln_ref_top')]);
        return res.json({ rev, daily, funnel, refs });
      }
      case 'hard': {
        const [hard, drop] = await Promise.all([rpc('ln_hard', { min_tries: 3 }), rpc('ln_dropout')]);
        return res.json({ hard, drop });
      }

      /* ---- To'lovlar ---- */
      case 'payments': {
        const st = ['kutilmoqda', 'tasdiqlandi', 'rad etildi'].includes(b.status) ? `&status=eq.${enc(b.status)}` : '';
        const rows = await db(`ln_payments?select=*,ln_users(name,username,created_at)${st}&order=created_at.desc&limit=60`);
        const out = await Promise.all(rows.map(async p => ({
          id: p.id, plan: p.plan, sum: p.sum, base: p.base_sum, promo: p.promo, method: p.method, code: p.code, last4: p.last4,
          flags: p.flags || [], status: p.status, date: p.created_at, decided: p.decided_at,
          name: (p.ln_users && p.ln_users.name) || String(p.tg_id), username: p.ln_users && p.ln_users.username, tg_id: p.tg_id,
          receipt: p.receipt ? await storageSign('ln-receipts', p.receipt, 3600) : null
        })));
        return res.json({ payments: out });
      }
      case 'decide': {
        if (!['tasdiqlandi', 'rad etildi'].includes(b.status)) return res.status(400).json({ error: 'status' });
        const r = await decidePayment(b.id, b.status, me);
        return res.json({ ok: true, already: !!r.already });
      }

      /* ---- Foydalanuvchilar ---- */
      case 'users': {
        let q = '';
        const s = String(b.q || '').trim().replace(/[,()*%]/g, ' ').slice(0, 40);
        if (s) q = /^\d+$/.test(s) ? `&tg_id=eq.${s}` : `&or=(name.ilike.*${enc(s)}*,username.ilike.*${enc(s)}*)`;
        const page = Math.max(0, +b.page || 0);
        const rows = await db(`ln_users?select=${USER_COLS}${userFilter(b.filter)}${q}&order=last_seen.desc&limit=50&offset=${page * 50}`);
        return res.json({ users: rows });
      }
      case 'user': {
        const id = Number(b.tg_id);
        const [u, pays, inv] = await Promise.all([
          getUser(id),
          db(`ln_payments?tg_id=eq.${id}&select=plan,sum,status,created_at,method,promo&order=created_at.desc&limit=20`),
          count(`ln_users?select=tg_id&ref_by=eq.${id}`)
        ]);
        if (!u) return res.status(404).json({ error: 'Topilmadi' });
        const st = u.state || {};
        return res.json({ user: { ...u, state: undefined }, pays, invited: inv,
          summary: { xp: st.xp || 0, streak: st.streak || 0, done: Object.keys(st.done || {}).length, words: Object.keys(st.srs || {}).length, level: st.level ?? null, pron: Object.keys(st.pron || {}).length, write: Object.keys(st.write || {}).length } });
      }
      case 'grant': {
        const id = Number(b.tg_id), days = Math.max(1, Math.min(3650, +b.days || 0));
        const u = await getUser(id); if (!u) return res.status(404).json({ error: 'Topilmadi' });
        const base = premiumActive(u) ? new Date(u.premium_until) : new Date();
        const until = new Date(base.getTime() + days * 864e5).toISOString();
        await db(`ln_users?tg_id=eq.${id}`, { method: 'PATCH', body: { premium_until: until, exp_notified_at: null }, prefer: 'return=minimal' });
        if (b.notify !== false) await tg('sendMessage', { chat_id: id, text: `🎁 Sizga ${days} kunlik Premium sovg'a qilindi!\nPremium ${new Date(until).toLocaleDateString('ru-RU')} gacha faol. Omad! 📖`, reply_markup: openKb(req) });
        return res.json({ ok: true, until });
      }
      case 'block': {
        await db(`ln_users?tg_id=eq.${Number(b.tg_id)}`, { method: 'PATCH', body: { blocked: !!b.blocked }, prefer: 'return=minimal' });
        return res.json({ ok: true });
      }
      case 'dm': {
        const text = String(b.text || '').trim().slice(0, 3500); if (!text) return res.status(400).json({ error: 'Matn kerak' });
        const r = await tg('sendMessage', { chat_id: Number(b.tg_id), text, reply_markup: openKb(req) });
        return r.ok ? res.json({ ok: true }) : res.status(400).json({ error: "Yuborilmadi (foydalanuvchi botni bloklagan bo'lishi mumkin)" });
      }
      case 'expiring': {
        const rows = await db(`ln_users?select=${USER_COLS}${userFilter('expiring')}&order=premium_until.asc&limit=100`);
        return res.json({ users: rows });
      }
      case 'remindExpiring': {
        const rows = await db(`ln_users?select=tg_id${userFilter('expiring')}&limit=300`);
        const sent = await sendMany(rows.map(r => r.tg_id), String(b.text || "⏳ Premium muddatingiz tez orada tugaydi. Darslarni to'xtatmaslik uchun Premium'ni uzaytiring — Profil → Tariflar."), req);
        return res.json({ ok: true, sent, total: rows.length });
      }

      /* ---- Kontent ---- */
      case 'saveContent': {
        if (!b.content || !Array.isArray(b.content.lessons)) return res.status(400).json({ error: 'content' });
        if (JSON.stringify(b.content).length > 1500000) return res.status(413).json({ error: 'katta' });
        await setConfig('content', b.content);
        return res.json({ ok: true });
      }
      case 'aiLesson': {
        if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "AI kaliti (ANTHROPIC_API_KEY) sozlanmagan" });
        const topic = String(b.topic || '').trim().slice(0, 200); if (!topic) return res.status(400).json({ error: 'Mavzu kerak' });
        const track = ['talk', 'gram', 'vocab'].includes(b.track) ? b.track : 'talk';
        const kind = { talk: "so'zlashuv (kundalik iboralar)", gram: 'grammatika (nahv/sarf qoidasi)', vocab: "lug'at (mavzuli so'zlar)" }[track];
        const prompt = `O'zbek o'quvchilari uchun arab tili darsi tayyorla. Mavzu: «${topic}». Turi: ${kind}.
Faqat bitta JSON obyekt qaytar, boshqa hech narsa yozma:
{"title":"qisqa nom (o'zbekcha)","icon":"bitta arab harfi","intro":"1-2 gap tushuntirish (o'zbekcha)","rules":["${track === 'gram' ? '3-4 ta aniq qoida' : 'bo\'sh massiv yoki 1-2 maslahat'}"],"items":[["arabcha (to'liq harakatlar bilan)","lotin transliteratsiya","o'zbekcha tarjima"]],"qs":[["savol (o'zbekcha)",["to'g'ri javob","xato","xato"],0]]}
items: ${track === 'vocab' ? '10' : '6-8'} ta, qs: ${track === 'gram' ? '3' : '2'} ta (to'g'ri javob doim 0-indeksda). Arabcha matnlar fusha, harakatlari to'g'ri bo'lsin.`;
        const r = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
          body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: 2500, messages: [{ role: 'user', content: prompt }] })
        });
        const j = await r.json();
        if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'AI xatosi' });
        const txt = (j.content || []).filter(x => x.type === 'text').map(x => x.text).join('');
        const m = txt.match(/\{[\s\S]*\}/);
        try {
          const L = JSON.parse(m ? m[0] : txt);
          if (!L.title || !Array.isArray(L.items) || !L.items.length) throw new Error('bo\'sh');
          L.items = L.items.filter(x => Array.isArray(x) && x.length >= 3).map(x => x.slice(0, 3).map(String));
          L.rules = Array.isArray(L.rules) ? L.rules.filter(Boolean).map(String) : [];
          L.qs = Array.isArray(L.qs) ? L.qs.filter(q => Array.isArray(q) && Array.isArray(q[1])) : [];
          return res.json({ lesson: { id: 'l' + Date.now(), track, premium: !!b.premium, title: String(L.title), icon: String(L.icon || 'د').slice(0, 3), intro: String(L.intro || ''), rules: L.rules, items: L.items, qs: L.qs } });
        } catch { return res.status(502).json({ error: "AI javobini o'qib bo'lmadi, qayta urinib ko'ring" }); }
      }

      /* ---- Promokodlar ---- */
      case 'promos': return res.json({ promos: await db('ln_promos?select=*&order=created_at.desc') });
      case 'promoSave': {
        const code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
        const percent = Math.round(+b.percent);
        if (!code || !(percent >= 1 && percent <= 100)) return res.status(400).json({ error: "Kod va 1–100% chegirma kerak" });
        await db('ln_promos?on_conflict=code', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: {
          code, percent, max_uses: +b.max_uses > 0 ? Math.round(+b.max_uses) : null,
          expires_at: b.expires_at ? new Date(b.expires_at + 'T23:59:59+05:00').toISOString() : null,
          active: b.active !== false, note: String(b.note || '').slice(0, 100)
        } });
        return res.json({ ok: true });
      }
      case 'promoDelete': { await db(`ln_promos?code=eq.${enc(String(b.code))}`, { method: 'DELETE', prefer: 'return=minimal' }); return res.json({ ok: true }); }

      /* ---- Xabarlar ---- */
      case 'broadcast': {
        const text = String(b.text || '').trim().slice(0, 3500); if (!text) return res.status(400).json({ error: 'Matn kerak' });
        const t = ['free', 'premium', 'inactive3', 'inactive7'].includes(b.target) ? b.target : 'all';
        const users = await db(`ln_users?select=tg_id&blocked=is.false${userFilter(t)}&order=last_seen.desc&limit=400`);
        const sent = await sendMany(users.map(u => u.tg_id), text, req);
        return res.json({ ok: true, sent, total: users.length });
      }
      case 'schedules': return res.json({ items: await db('ln_scheduled?select=*&order=send_at.desc&limit=50') });
      case 'scheduleSave': {
        const text = String(b.text || '').trim().slice(0, 3500); if (!text) return res.status(400).json({ error: 'Matn kerak' });
        const at = new Date(String(b.at || '') + ':00+05:00');
        if (isNaN(at) || at < new Date(Date.now() - 60e3)) return res.status(400).json({ error: "Kelajakdagi sana va vaqtni tanlang" });
        await db('ln_scheduled', { method: 'POST', prefer: 'return=minimal', body: { text, target: b.target || 'all', send_at: at.toISOString(), created_by: me } });
        return res.json({ ok: true });
      }
      case 'scheduleDelete': { await db(`ln_scheduled?id=eq.${Number(b.id)}&status=eq.kutilmoqda`, { method: 'DELETE', prefer: 'return=minimal' }); return res.json({ ok: true }); }

      /* ---- Sozlamalar va adminlar ---- */
      case 'saveSettings': {
        if (b.settings) {
          const s = b.settings;
          if (s.qrLink && !/^https?:\/\//i.test(String(s.qrLink))) return res.status(400).json({ error: "QR havola https:// bilan boshlansin" });
          await setConfig('settings', s);
        }
        if (b.prices) await setConfig('prices', { month: Math.max(0, +b.prices.month || 0), year: Math.max(0, +b.prices.year || 0) });
        if (b.card) await setConfig('card', { number: String(b.card.number || '').slice(0, 40), owner: String(b.card.owner || '').slice(0, 60) });
        return res.json({ ok: true });
      }
      case 'admins': return res.json({ admins: cfg.admins || [], owners: (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean) });
      case 'adminsSave': {
        const list = (Array.isArray(b.admins) ? b.admins : []).map(a => ({ id: String(a.id || '').replace(/\D/g, ''), role: ['payments', 'content', 'owner'].includes(a.role) ? a.role : 'payments', name: String(a.name || '').slice(0, 40) })).filter(a => a.id && !isOwner(a.id)).slice(0, 20);
        await setConfig('admins', list);
        return res.json({ ok: true, admins: list });
      }

      /* ---- Hisobot ---- */
      case 'export': {
        if (b.what === 'users') {
          const rows = await db(`ln_users?select=${USER_COLS}&order=created_at.desc&limit=5000`);
          const csv = toCsv(['Telegram ID', 'Ism', 'Username', "Ro'yxatdan", 'Oxirgi kirish', 'Premium gacha', 'XP', "O'tilgan darslar", 'Bloklangan', 'Taklif qilgan'],
            rows.map(u => [u.tg_id, u.name, u.username, dt(u.created_at), dt(u.last_seen), dt(u.premium_until), u.xp, u.lessons_done, u.blocked ? 'ha' : '', u.ref_by || '']));
          await tgDoc(me, csv, `lisan-foydalanuvchilar-${new Date().toISOString().slice(0, 10)}.csv`, `👥 Foydalanuvchilar: ${rows.length} ta`);
          return res.json({ ok: true, n: rows.length });
        }
        const rows = await db('ln_payments?select=*,ln_users(name,username)&order=created_at.desc&limit=5000');
        const csv = toCsv(['Sana', 'Telegram ID', 'Ism', 'Username', 'Tarif', "Summa (so'm)", 'Asl narx', 'Promokod', 'Usul', 'Kod', 'Karta (oxirgi 4)', 'Holat', 'Hal qilingan'],
          rows.map(p => [dt(p.created_at), p.tg_id, p.ln_users && p.ln_users.name, p.ln_users && p.ln_users.username, p.plan, p.sum, p.base_sum || p.sum, p.promo || '', p.method, p.code || '', p.last4 || '', p.status, dt(p.decided_at)]));
        await tgDoc(me, csv, `lisan-tolovlar-${new Date().toISOString().slice(0, 10)}.csv`, `🧾 To'lovlar: ${rows.length} ta · Excel'da ochiladi`);
        return res.json({ ok: true, n: rows.length });
      }
      default: return res.status(400).json({ error: 'action' });
    }
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
