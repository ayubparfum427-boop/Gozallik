// Bitta umumiy funksiya (Vercel bepul tarifida funksiyalar soni 12 tagacha cheklangan)
import promo from './_h/promo.js';
import ev from './_h/ev.js';
import save from './_h/save.js';
import info from './_h/info.js';
import tts from './_h/tts.js';
import stt from './_h/stt.js';
import tick from './_h/tick.js';
import setup from './_h/setup.js';
import aicheck from './_h/aicheck.js';

const H = { promo, ev, save, info, tts, stt, tick, setup, aicheck };

export default async function handler(req, res) {
  const fn = H[String(req.query.fn || '')];
  if (!fn) return res.status(404).json({ error: 'topilmadi' });
  return fn(req, res);
}
