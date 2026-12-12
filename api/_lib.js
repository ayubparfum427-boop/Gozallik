import crypto from 'node:crypto';

export const SB = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
// Service role kaliti bo'lmasa, Supabase'dagi ln-proxy ko'prigi orqali ishlaymiz
const PROXY = process.env.LN_PROXY_KEY;
const BASE = KEY ? SB : `${SB}/functions/v1/ln-proxy`;
const auth = () => (KEY ? { apikey: KEY, Authorization: `Bearer ${KEY}` } : { 'x-ln-key': PROXY || '' });
export const BOT = process.env.BOT_TOKEN;
export const SECRET = process.env.CRON_SECRET || '';
export const ADMINS = (process.env.ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean);
export const isOwner = id => ADMINS.includes(String(id));
/* Rollar: owner (hammasi), payments (to'lovlar, foydalanuvchilar), content (darslar, kontent) */
export function roleOf(id, cfg) {
  if (isOwner(id)) return 'owner';
  const a = ((cfg && cfg.admins) || []).find(x => String(x.id) === String(id));
  return a ? a.role : null;
}
export const isAdmin = (id, cfg) => !!roleOf(id, cfg);
export const ROLE_ACTIONS = {
  payments: ['stats', 'payments', 'decide', 'users', 'user', 'dm', 'grant', 'expiring', 'remindExpiring', 'revenue', 'export', 'pinChange'],
  content: ['stats', 'saveContent', 'aiLesson', 'hard', 'pinChange']
};
export const can = (role, action) => role === 'owner' || (ROLE_ACTIONS[role] || []).includes(action);
export async function adminIds(roles = ['owner', 'payments']) {
  const cfg = await getConfig().catch(() => ({}));
  const ids = new Set(roles.includes('owner') ? ADMINS : []);
  ((cfg.admins) || []).forEach(a => { if (roles.includes(a.role)) ids.add(String(a.id)); });
  return [...ids];
}
/* PIN sessiya tokeni (12 soat) */
const TKEY = () => crypto.createHash('sha256').update('lisan-pin|' + (process.env.BOT_TOKEN || '') + '|' + (process.env.CRON_SECRET || '')).digest();
export function signToken(id, hours = 12) {
  const exp = Date.now() + hours * 3600e3;
  const p = `${id}.${exp}`;
  return p + '.' + crypto.createHmac('sha256', TKEY()).update(p).digest('hex').slice(0, 32);
}
export function checkToken(tok, id) {
  const [a, b, c] = String(tok || '').split('.');
  if (!a || a !== String(id) || !(+b > Date.now())) return false;
  const want = crypto.createHmac('sha256', TKEY()).update(`${a}.${b}`).digest('hex').slice(0, 32);
  return c && c.length === want.length && crypto.timingSafeEqual(Buffer.from(c), Buffer.from(want));
}
export const pinHash = (pin, salt) => crypto.createHash('sha256').update(salt + ':' + pin).digest('hex');

/* ---- Supabase REST ---- */
export async function db(path, { method = 'GET', body, prefer = 'return=representation', headers = {} } = {}) {
  const r = await fetch(`${BASE}/rest/v1/${path}`, {
    method,
    headers: { ...auth(), 'Content-Type': 'application/json', Prefer: prefer, ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`db ${r.status}: ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}
export async function count(path) {
  const r = await fetch(`${BASE}/rest/v1/${path}`, { method: 'HEAD', headers: { ...auth(), Prefer: 'count=exact', Range: '0-0' } });
  const cr = r.headers.get('content-range') || '*/0';
  return Number(cr.split('/')[1]) || 0;
}
export async function getConfig() {
  const rows = await db('ln_config?select=key,value');
  return Object.fromEntries(rows.map(r => [r.key, r.value]));
}
export async function setConfig(key, value) {
  await db('ln_config?on_conflict=key', { method: 'POST', body: { key, value, updated_at: new Date().toISOString() }, prefer: 'resolution=merge-duplicates' });
}
export async function rpc(fn, args = {}) {
  return db(`rpc/${fn}`, { method: 'POST', body: args, prefer: 'return=representation' });
}
export async function logEvent(tg_id, kind, ref = null, ok = null) {
  return db('ln_events', { method: 'POST', body: { tg_id, kind, ref, ok }, prefer: 'return=minimal' }).catch(() => {});
}
export async function getUser(id) {
  const r = await db(`ln_users?tg_id=eq.${Number(id)}&select=*`);
  return r[0] || null;
}

/* ---- Storage ---- */
export async function storagePut(bucket, path, buf, type) {
  const r = await fetch(`${BASE}/storage/v1/object/${bucket}/${path}`, {
    method: 'POST',
    headers: { ...auth(), 'Content-Type': type, 'x-upsert': 'true' },
    body: buf
  });
  if (!r.ok) throw new Error(`storage ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
export async function storageSign(bucket, path, expiresIn = 3600) {
  const r = await fetch(`${BASE}/storage/v1/object/sign/${bucket}/${path}`, {
    method: 'POST', headers: { ...auth(), 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn })
  });
  if (!r.ok) return null;
  const j = await r.json();
  return j.signedURL ? `${SB}/storage/v1${j.signedURL}` : null;
}
export const publicUrl = (bucket, path) => `${SB}/storage/v1/object/public/${bucket}/${path}`;

/* ---- Telegram ---- */
export function verify(initData) {
  if (!initData || !BOT) return null;
  try {
    const p = new URLSearchParams(initData);
    const hash = p.get('hash');
    p.delete('hash');
    const dc = [...p.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
    const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT).digest();
    const h = crypto.createHmac('sha256', secret).update(dc).digest('hex');
    if (!hash || h.length !== hash.length || !crypto.timingSafeEqual(Buffer.from(h), Buffer.from(hash))) return null;
    if (Date.now() / 1000 - Number(p.get('auth_date')) > 86400 * 7) return null;
    const user = JSON.parse(p.get('user') || 'null');
    return user && user.id ? { user, start: p.get('start_param') || '' } : null;
  } catch { return null; }
}
export async function tg(method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  return r.json().catch(() => ({}));
}
export async function tgPhoto(chat_id, buf, caption, reply_markup) {
  const f = new FormData();
  f.append('chat_id', String(chat_id));
  f.append('caption', caption);
  if (reply_markup) f.append('reply_markup', JSON.stringify(reply_markup));
  f.append('photo', new Blob([buf], { type: 'image/jpeg' }), 'chek.jpg');
  const r = await fetch(`https://api.telegram.org/bot${BOT}/sendPhoto`, { method: 'POST', body: f });
  return r.json().catch(() => ({}));
}
export async function tgDoc(chat_id, text, filename, caption) {
  const f = new FormData();
  f.append('chat_id', String(chat_id));
  if (caption) f.append('caption', caption);
  f.append('document', new Blob(['\ufeff' + text], { type: 'text/csv' }), filename);
  const r = await fetch(`https://api.telegram.org/bot${BOT}/sendDocument`, { method: 'POST', body: f });
  return r.json().catch(() => ({}));
}
export const appUrl = req => process.env.APP_URL || `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

/* ---- Helpers ---- */
export const today = () => new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10); // Toshkent
export const premiumActive = u => !!(u && u.premium_until && new Date(u.premium_until) > new Date());
export const fmt = n => Number(n).toLocaleString('ru-RU').replace(/ |,/g, ' ') + " so'm";
export function cors(res) { res.setHeader('Cache-Control', 'no-store'); }
export async function authed(req, res) {
  cors(res);
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST' }); return null; }
  const v = verify(req.body && req.body.initData);
  if (!v) { res.status(401).json({ error: 'auth', code: 'auth' }); return null; }
  return v;
}

/* To'lovni tasdiqlash yoki rad etish (admin panel va bot uchun umumiy) */
export async function decidePayment(id, status, by = null) {
  const pay = (await db(`ln_payments?id=eq.${encodeURIComponent(id)}&select=*`))[0];
  if (!pay) throw new Error("To'lov topilmadi");
  if (pay.status !== 'kutilmoqda') return { pay, already: true };
  await db(`ln_payments?id=eq.${pay.id}`, { method: 'PATCH', body: { status, decided_at: new Date().toISOString(), decided_by: by } });
  if (status === 'tasdiqlandi' && pay.promo) {
    const pr = (await db(`ln_promos?code=eq.${encodeURIComponent(pay.promo)}&select=used`).catch(() => []))[0];
    if (pr) await db(`ln_promos?code=eq.${encodeURIComponent(pay.promo)}`, { method: 'PATCH', body: { used: pr.used + 1 }, prefer: 'return=minimal' }).catch(() => {});
  }
  const user = await getUser(pay.tg_id);
  if (status === 'tasdiqlandi') {
    const days = pay.plan === 'Yillik' ? 365 : 30;
    const base = premiumActive(user) ? new Date(user.premium_until) : new Date();
    const until = new Date(base.getTime() + days * 864e5).toISOString();
    await db(`ln_users?tg_id=eq.${pay.tg_id}`, { method: 'PATCH', body: { premium_until: until, exp_notified_at: null } });
    await tg('sendMessage', { chat_id: pay.tg_id, text: `✅ To'lovingiz tasdiqlandi!\n\nPremium ${new Date(until).toLocaleDateString('ru-RU')} gacha faol. Barcha darslar ochildi. Omad! 📖` });
    // Referal bonusi: taklif qilgan do'stga +7 kun (faqat birinchi xariddan keyin)
    try {
      const cfg = await getConfig();
      if (cfg.settings && cfg.settings.referral && user && user.ref_by) {
        const prev = await count(`ln_payments?tg_id=eq.${pay.tg_id}&status=eq.tasdiqlandi`);
        if (prev === 1) {
          const ref = await getUser(user.ref_by);
          if (ref) {
            const b = premiumActive(ref) ? new Date(ref.premium_until) : new Date();
            await db(`ln_users?tg_id=eq.${ref.tg_id}`, { method: 'PATCH', body: { premium_until: new Date(b.getTime() + 7 * 864e5).toISOString() } });
            await tg('sendMessage', { chat_id: ref.tg_id, text: "🎁 Siz taklif qilgan do'stingiz Premium oldi. Sizga +7 kun Premium sovg'a qilindi!" });
          }
        }
      }
    } catch (e) { /* bonus xatosi to'lovni to'xtatmaydi */ }
  } else {
    await tg('sendMessage', { chat_id: pay.tg_id, text: "❌ To'lovingiz tasdiqlanmadi: chek tasdiqlanmadi yoki summa mos kelmadi. Savol bo'lsa, shu botga yozing." });
  }
  return { pay: { ...pay, status } };
}

/* ---- Claude chaqiruvi: ANTHROPIC_API_KEY bo'lsa to'g'ridan-to'g'ri, bo'lmasa Vercel AI Gateway (kalitsiz, OIDC) ---- */
export const aiMode = () => process.env.ANTHROPIC_API_KEY ? 'anthropic' : (process.env.AI_DISABLED ? 'off' : 'gateway');
export async function callClaude(req, body) {
  const key = process.env.ANTHROPIC_API_KEY;
  let url, headers, model;
  if (key) {
    url = 'https://api.anthropic.com/v1/messages';
    headers = { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' };
    model = process.env.AI_MODEL || 'claude-sonnet-5-5';
  } else {
    const tok = process.env.AI_GATEWAY_API_KEY || (req && req.headers && req.headers['x-vercel-oidc-token']) || process.env.VERCEL_OIDC_TOKEN;
    if (!tok) return { ok: false, status: 503, error: 'AI ulanmagan (kalit yoki Vercel OIDC token yo\'q)' };
    url = 'https://ai-gateway.vercel.sh/v1/messages';
    headers = { Authorization: `Bearer ${tok}`, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' };
    model = process.env.AI_GATEWAY_MODEL || 'anthropic/claude-haiku-5.5';
  }
  const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify({ ...body, model }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return { ok: false, status: r.status, error: (j.error && (j.error.message || j.error.type)) || j.message || ('AI xatosi ' + r.status), raw: j };
  return { ok: true, data: j, model };
}
