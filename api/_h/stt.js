import { authed } from '../_lib.js';

// O'quvchi ovozini arabcha matnga aylantiradi (talaffuzni tekshirish uchun)
export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) return res.status(503).json({ error: 'off' });
    const b64 = String(req.body.audio || '');
    if (!b64 || b64.length > 4_000_000) return res.status(400).json({ error: 'audio' });
    const mime = String(req.body.mime || 'audio/webm').split(';')[0];
    const ext = mime.includes('mp4') ? 'mp4' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
    const f = new FormData();
    f.append('model_id', 'scribe_v1');
    f.append('language_code', 'ara');
    f.append('tag_audio_events', 'false');
    f.append('file', new Blob([Buffer.from(b64, 'base64')], { type: mime }), `ovoz.${ext}`);
    const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key }, body: f });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: 'stt ' + r.status });
    res.status(200).json({ text: (j.text || '').trim() });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
}
