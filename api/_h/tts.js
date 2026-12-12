import crypto from 'node:crypto';
import { authed, storagePut, publicUrl } from '../_lib.js';

const VOICE = process.env.ELEVENLABS_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb';

// Arabcha matnni ovozga aylantiradi va Supabase'da keshlaydi (bir matn faqat bir marta pullik yaratiladi)
export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return res.status(503).json({ error: 'off' });
    const text = String(req.body.t || '').trim().slice(0, 400);
    if (!text) return res.status(400).json({ error: 'text' });
    const h = crypto.createHash('sha1').update(VOICE + '|' + text).digest('hex');
    const path = `${h}.mp3`, url = publicUrl('ln-audio', path);
    const head = await fetch(url, { method: 'HEAD' });
    if (head.ok) return res.status(200).json({ url });
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.6, similarity_boost: 0.75 } })
    });
    if (!r.ok) return res.status(502).json({ error: 'tts ' + r.status });
    const buf = Buffer.from(await r.arrayBuffer());
    await storagePut('ln-audio', path, buf, 'audio/mpeg');
    res.status(200).json({ url });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
