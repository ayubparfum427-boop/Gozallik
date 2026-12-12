import { tg, setConfig, appUrl, SECRET, BOT } from './_lib.js';

// Bir martalik sozlash: /api/setup?key=CRON_SECRET
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!SECRET || req.query.key !== SECRET) return res.status(401).json({ error: 'kalit noto\'g\'ri' });
  if (!BOT) return res.status(500).json({ error: 'BOT_TOKEN sozlanmagan' });
  const app = appUrl(req);
  const out = {};
  out.webhook = await tg('setWebhook', { url: `${app}/api/bot`, secret_token: SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  out.menu = await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Lisan', web_app: { url: app } } });
  out.commands = await tg('setMyCommands', { commands: [{ command: 'start', description: 'Ilovani ochish' }, { command: 'help', description: 'Yordam' }] });
  out.description = await tg('setMyDescription', { description: "Lisan — arab tilini o'rganish: so'zlashuv, grammatika, alifbo, talaffuz va yozish mashqlari, AI ustoz." });
  const me = await tg('getMe', {});
  if (me.ok) { await setConfig('bot_username', me.result.username); out.bot = '@' + me.result.username; }
  out.app = app;
  res.status(200).json(out);
}
