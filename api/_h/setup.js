import { tg, setConfig, appUrl, SECRET, BOT } from '../_lib.js';

// Bir martalik sozlash: /api/setup?key=CRON_SECRET
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!SECRET || req.query.key !== SECRET) return res.status(401).json({ error: 'kalit noto\'g\'ri' });
  if (!BOT) return res.status(500).json({ error: 'BOT_TOKEN sozlanmagan' });
  const app = appUrl(req);
  const out = {};
  out.webhook = await tg('setWebhook', { url: `${app}/api/bot`, secret_token: SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  out.menu = await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Lisan', web_app: { url: app } } });
  out.commands = await tg('setMyCommands', { commands: [{ command: 'start', description: "📖 Ilovani ochish" }, { command: 'premium', description: '💎 Premium tariflar' }, { command: 'help', description: '❓ Yordam' }] });
  out.description = await tg('setMyDescription', { description: "🌙 Lisan — arab tilini oson va zavq bilan o'rganing.\n\n📚 So'zlashuv, grammatika (nahv, sarf), lug'at va alifbo\n💬 Dialoglar va hikoyalar\n🎙 Talaffuz tekshiruvi\n✍️ Ichki arabcha klaviatura bilan yozish\n🤖 AI ustoz 24/7\n🔁 Aqlli takrorlash\n\nBoshlash uchun «Start» tugmasini bosing 👇" });
  out.short = await tg('setMyShortDescription', { short_description: "🌙 Arab tilini o'rganish: darslar, talaffuz, yozish va AI ustoz. Har kuni 10 daqiqa." });
  const me = await tg('getMe', {});
  if (me.ok) { await setConfig('bot_username', me.result.username); out.bot = '@' + me.result.username; }
  out.app = app;
  res.status(200).json(out);
}
