import { getConfig } from '../_lib.js';

// Ochiq ma'lumot: bot nomi (brauzerda ochilganda Telegram'ga yo'naltirish uchun)
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=300');
  try {
    const cfg = await getConfig();
    res.status(200).json({ bot: cfg.bot_username || null });
  } catch {
    res.status(200).json({ bot: null });
  }
}
