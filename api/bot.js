import { db, getUser, tg, isAdmin, decidePayment, appUrl, SECRET } from './_lib.js';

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
        await tg('sendMessage', {
          chat_id: m.chat.id,
          text: `Assalomu alaykum, ${from.first_name || 'do\'st'}! 👋\n\n«Lisan» — arab tilini o'rganish ilovasi:\n• So'zlashuv va grammatika darslari\n• Alifbo, dialoglar, hikoyalar\n• Talaffuz va yozish mashqlari\n• AI ustoz 24/7\n\nBoshlash uchun pastdagi tugmani bosing 👇`,
          reply_markup: { inline_keyboard: [[{ text: "📖 Lisan'ni ochish", web_app: { url: app } }]] }
        });
      } else if (m.text === '/help') {
        await tg('sendMessage', { chat_id: m.chat.id, text: "Ilovani ochish uchun pastdagi «Lisan» tugmasini bosing. Premium bo'yicha savol bo'lsa, shu yerga yozing." });
      }
    }
    if (up.callback_query) {
      const q = up.callback_query;
      const [act, id] = String(q.data || '').split(':');
      if (!isAdmin(q.from.id)) {
        await tg('answerCallbackQuery', { callback_query_id: q.id, text: 'Faqat admin uchun' });
      } else if (act === 'ok' || act === 'no') {
        const st = act === 'ok' ? 'tasdiqlandi' : 'rad etildi';
        const r = await decidePayment(id, st);
        await tg('answerCallbackQuery', { callback_query_id: q.id, text: r.already ? 'Avval hal qilingan' : st === 'tasdiqlandi' ? 'Tasdiqlandi ✅' : 'Rad etildi ❌' });
        if (q.message) await tg('editMessageCaption', { chat_id: q.message.chat.id, message_id: q.message.message_id, caption: (q.message.caption || '') + `\n\n${r.already ? 'Holat: ' + r.pay.status : st === 'tasdiqlandi' ? '✅ Tasdiqlandi' : '❌ Rad etildi'}` });
      }
    }
  } catch (e) { /* Telegram qayta yubormasligi uchun doim 200 */ }
  res.status(200).send('ok');
}
