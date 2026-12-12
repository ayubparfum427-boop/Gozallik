import { callClaude, aiMode, SECRET } from '../_lib.js';

// AI ulanishini tekshirish: /api/aicheck?key=CRON_SECRET
export default async function handler(req, res) {
  if (!SECRET || req.query.key !== SECRET) return res.status(401).json({ error: 'no' });
  const r = await callClaude(req, { max_tokens: 60, messages: [{ role: 'user', content: "Arabcha «kitob» so'zini harakatlari bilan yoz, faqat so'zning o'zi." }] });
  res.json({ mode: aiMode(), ok: r.ok, model: r.model, status: r.status, error: r.error, text: r.ok ? (r.data.content || []).filter(x => x.type === 'text').map(x => x.text).join('') : undefined, hasOidcHeader: !!req.headers['x-vercel-oidc-token'], hasOidcEnv: !!process.env.VERCEL_OIDC_TOKEN });
}
