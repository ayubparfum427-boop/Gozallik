import { authed, getConfig } from '../_lib.js';
import { checkPromo } from '../pay.js';

// Promokodni tekshirish (to'lov oynasida)
export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const p = await checkPromo(req.body.code, req.body.plan);
    if (!p) return res.status(400).json({ error: 'Promokod kiriting' });
    const prices = (await getConfig()).prices || { month: 99000, year: 790000 };
    const base = req.body.plan === 'Yillik' ? prices.year : prices.month;
    res.json({ code: p.code, percent: p.percent, sum: Math.round(base * (100 - p.percent) / 100), base });
  } catch (e) {
    res.status(400).json({ error: e.message || 'Promokod xato' });
  }
}
