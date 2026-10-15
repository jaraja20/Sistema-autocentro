/**
 * Voz de los anuncios — generada en la PC del operador con Piper (open source)
 * y guardada en Firestore (colección "anuncios"). La TV solo reproduce el audio,
 * así no tiene que generar voz (no tiene voces y Chrome la limita).
 */
import { db } from '../firebase/config';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { esChapaBrasil } from '../components/LicensePlate';

// es_MX-claude-high: voz latina de mejor calidad (la 'ald-medium' sonaba entrecortada)
export const VOZ_PIPER = { es: 'es_MX-claude-high', pt: 'pt_BR-faber-medium' };

export const FRASE_FINAL = {
  es: 'Su vehículo está listo, puede pasar a retirarlo.',
  pt: 'Seu veículo está pronto, pode vir retirá-lo.',
};

const SAMPLE_RATE = 16000; // suficiente para voz y liviano para Firestore

export function textoAnuncio(servicio) {
  const brasil = servicio.pais_chapa ? servicio.pais_chapa === 'BR' : esChapaBrasil(servicio.chapa);
  const idioma = brasil ? 'pt' : 'es';
  const partes = [
    `${brasil ? 'Senha' : 'Ticket'} número ${servicio.numero}.`,
    `${servicio.cliente}.`,
    FRASE_FINAL[idioma],
  ];
  return { idioma, partes, texto: partes.join(' ') };
}

let piperPromise = null;
const cargarPiper = () => {
  if (!piperPromise) piperPromise = import('@diffusionstudio/vits-web');
  return piperPromise;
};

/** Descarga el modelo de voz en segundo plano (una sola vez por PC). */
export async function precargarVoz(idioma = 'es') {
  try {
    const tts = await cargarPiper();
    const guardadas = await tts.stored();
    if (!guardadas.includes(VOZ_PIPER[idioma])) await tts.download(VOZ_PIPER[idioma]);
  } catch (e) {
    console.warn('No se pudo precargar la voz:', e);
  }
}

// Float32 mono -> WAV PCM 16-bit -> base64
function wavBase64(samples, rate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buffer);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Genera el audio del anuncio (en esta PC) y lo guarda en Firestore para la TV. */
export async function generarYGuardarAnuncio(servicio) {
  const { idioma, texto } = textoAnuncio(servicio);
  const tts = await cargarPiper();
  const wav = await tts.predict({ text: texto, voiceId: VOZ_PIPER[idioma] });

  // Pasar a 16 kHz mono para que el documento sea liviano
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  const original = await ctx.decodeAudioData(await wav.arrayBuffer());
  ctx.close?.();
  const largo = Math.ceil(original.duration * SAMPLE_RATE);
  const off = new OfflineAudioContext(1, largo, SAMPLE_RATE);
  const src = off.createBufferSource();
  src.buffer = original;
  src.connect(off.destination);
  src.start();
  const render = await off.startRendering();

  await setDoc(doc(db, 'anuncios', servicio.id), {
    servicio_id: servicio.id,
    idioma,
    texto,
    audio_wav_base64: wavBase64(render.getChannelData(0), SAMPLE_RATE),
    creado: new Date(),
  });
  console.log(`✓ Voz del ticket #${servicio.numero} guardada para la TV`);
}

export async function borrarAnuncio(servicioId) {
  try { await deleteDoc(doc(db, 'anuncios', servicioId)); } catch { /* ya no existe */ }
}
