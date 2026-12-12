import { db, getUser, getConfig, setConfig, tg, roleOf, isOwner, decidePayment, appUrl, SECRET, fmt } from './_lib.js';

const esc = t => String(t || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const mainKb = app => ({ inline_keyboard: [
  [{ text: "📖 Lisan'ni ochish", web_app: { url: app } }],
  [{ text: '💎 Premium', callback_data: 'premium' }, { text: '❓ Yordam', callback_data: 'help' }]
] });
function welcome(name, isNew) {
  return `<b>${isNew ? 'Assalomu alaykum' : 'Xush kelibsiz'}, ${esc(name || "do'st")}!</b> 👋

<b>Lisan</b> — arab tilini noldan erkin so'zlashuvgacha bosqichma-bosqich o'rgatadigan ilova.

📚 <b>Darslar</b> — so'zlashuv, grammatika (nahv, sarf), lug'at, alifbo
💬 <b>Dialog va hikoyalar</b> — rol o'ynab gapirish, o'qib tushunish
🎙 <b>Talaffuz tekshiruvi</b> — aytasiz, ilova baholaydi
✍️ <b>Yozish mashqi</b> — ichki arabcha klaviatura
🤖 <b>AI ustoz 24/7</b> — har qanday savolga javob
🔁 <b>Aqlli takrorlash</b> — o'rgangan so'zlaringiz unutilmaydi

<i>Har kuni atigi 10 daqiqa ajrating — natijani o'zingiz sezasiz.</i>

👇 Boshlash uchun tugmani bosing`;
}
const HELP = `<b>❓ Yordam</b>

• Ilovani ochish — «📖 Lisan'ni ochish» tugmasi yoki chap pastdagi <b>Lisan</b> menyusi
• Birinchi marta? Ilovada <b>«Darajangizni aniqlang»</b> testidan boshlang
• Premium — Profil → Tariflar → kartaga to'lab, chek rasmini yuboring
• Har kuni eslatma keladi; o'chirish — Profil → Kunlik eslatma

Savol yoki taklif bo'lsa, shu chatga yozing.`;
async function sendPremium(chat_id, app) {
  const p = (await getConfig().catch(() => ({}))).prices || { month: 99000, year: 790000 };
  const save = p.month ? Math.round((1 - p.year / (p.month * 12)) * 100) : 0;
  await tg('sendMessage', {
    chat_id, parse_mode: 'HTML',
    text: `<b>💎 Lisan Premium</b>

✅ Barcha darslar, dialoglar va hikoyalar
✅ Cheksiz AI ustoz va suhbat mashqi
✅ Grammatika: i'rob, izofa, fe'l zamonlari, vaznlar
✅ Yangi darslar muntazam qo'shiladi

<b>Oylik:</b> ${fmt(p.month)}
<b>Yillik:</b> ${fmt(p.year)}${save > 0 ? `  <i>(${save}% tejaysiz)</i>` : ''}

To'lov: ilovada <b>Profil → Tariflar</b> → kartaga o'tkazib, chek rasmini yuboring. Admin tasdiqlagach, Premium darhol ochiladi.`,
    reply_markup: { inline_keyboard: [[{ text: "💎 Premium'ni olish", web_app: { url: app } }]] }
  });
}

// Telegram bot webhook: /start, referal havolasi, admin uchun to'lovni tasdiqlash tugmalari
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('ok');
  if (SECRET && req.headers['x-telegram-bot-api-secret-token'] !== SECRET) return res.status(401).send('no');
  const up = req.body || {};
  try {
    const app = appUrl(req);
    if (up.message && typeof up.message.text === 'string') {
      const m = up.message, from = m.from || {};
      if (m.text.startsWith('/start')) {
        const arg = m.text.split(' ')[1] || '';
        const ex = await getUser(from.id);
        if (!ex) {
          const r = /^ref_(\d+)$/.exec(arg);
          const ref = r && Number(r[1]) !== from.id ? Number(r[1]) : null;
          await db('ln_users', { method: 'POST', body: { tg_id: from.id, name: [from.first_name, from.last_name].filter(Boolean).join(' ').slice(0, 80), username: from.username || null, ref_by: ref }, prefer: 'return=minimal' }).catch(() => {});
        }
        await tg('sendPhoto', {
          chat_id: m.chat.id,
          photo: `${app}/banner.jpg`,
          parse_mode: 'HTML',
          caption: welcome(from.first_name, !ex),
          reply_markup: mainKb(app)
        });
      } else if (m.text.startsWith('/resetpin') && isOwner(from.id)) {
        const cfg = await getConfig(); const pins = cfg.pins || {}; delete pins[String(from.id)]; await setConfig('pins', pins);
        await tg('sendMessage', { chat_id: m.chat.id, text: "🔐 Admin PIN o'chirildi. Admin panelga kirganingizda yangi PIN o'rnatasiz." });
      } else if (m.text.startsWith('/premium')) {
        await sendPremium(m.chat.id, app);
      } else if (m.text.startsWith('/help')) {
        await tg('sendMessage', { chat_id: m.chat.id, parse_mode: 'HTML', text: HELP, reply_markup: { inline_keyboard: [[{ text: "📖 Lisan'ni ochish", web_app: { url: app } }]] } });
      } else {
        await tg('sendMessage', { chat_id: m.chat.id, parse_mode: 'HTML', text: "Darslarni boshlash uchun pastdagi tugmani bosing 👇", reply_markup: mainKb(app) });
      }
    }
    if (up.callback_query) {
      const q = up.callback_query;
      const [act, id] = String(q.data || '').split(':');
      if (act === 'premium') {
        await tg('answerCallbackQuery', { callback_query_id: q.id });
        await sendPremium(q.message.chat.id, app);
      } else if (act === 'help') {
        await tg('answerCallbackQuery', { callback_query_id: q.id });
        await tg('sendMessage', { chat_id: q.message.chat.id, parse_mode: 'HTML', text: HELP, reply_markup: { inline_keyboard: [[{ text: "📖 Lisan'ni ochish", web_app: { url: app } }]] } });
      } else if (!['owner', 'payments'].includes(roleOf(q.from.id, await getConfig()))) {
        await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Faqat admin uchun' });
      } else if (act === 'ok' || act === 'no') {
        const st = act === 'ok' ? 'tasdiqlandi' : 'rad etildi';
        const r = await decidePayment(id, st, q.from.id);
        await tg('answerCallbackQuery', { callback_query_id: q.id, text: r.already ? 'Avval hal qilingan' : st === 'tasdiqlandi' ? 'Tasdiqlandi ✅' : 'Rad etildi ❌' });
        if (q.message) await tg('editMessageCaption', { chat_id: q.message.chat.id, message_id: q.message.message_id, caption: (q.message.caption || '') + `\n\n${r.already ? 'Holat: ' + r.pay.status : st === 'tasdiqlandi' ? '✅ Tasdiqlandi' : '❌ Rad etildi'}` });
      }
    }
  } catch (e) { /* Telegram qayta yubormasligi uchun doim 200 */ }
  res.status(200).send('ok');
}
