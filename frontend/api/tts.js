/**
 * /api/tts — Genera la voz del anuncio en el servidor (Google Cloud Text-to-Speech)
 * y devuelve un MP3. Lo usa la pantalla TV cuando el navegador del televisor
 * no tiene voces propias.
 *
 * Requiere la variable de entorno en Vercel:
 *   GOOGLE_TTS_API_KEY = clave de API de Google Cloud con "Cloud Text-to-Speech API" habilitada
 */
const VOCES = {
  es: { languageCode: 'es-US', name: 'es-US-Standard-A' },
  pt: { languageCode: 'pt-BR', name: 'pt-BR-Standard-A' },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).send('Método no permitido');
    return;
  }

  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) {
    res.status(500).send('Falta GOOGLE_TTS_API_KEY en Vercel');
    return;
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const text = String(body.text || '').slice(0, 300).trim();
  const voz = VOCES[body.lang] || VOCES.es;
  if (!text) {
    res.status(400).send('Texto vacío');
    return;
  }

  try {
    const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: voz,
        audioConfig: { audioEncoding: 'MP3', speakingRate: 0.92 },
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      res.status(502).send(data?.error?.message || 'Error de Google TTS');
      return;
    }
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(Buffer.from(data.audioContent, 'base64'));
  } catch (e) {
    res.status(500).send(`Error generando voz: ${e.message}`);
  }
}
