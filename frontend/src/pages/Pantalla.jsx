import { useEffect, useState, useRef, useCallback } from 'react';
import { db } from '../firebase/config';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { PROVIDERS } from '../components/ProviderStrip';
import LicensePlate, { esChapaBrasil } from '../components/LicensePlate';
import '../styles/Pantalla.css';

// Voces Piper (open source): Latinoamérica y Brasil
const VOZ_PIPER = { es: 'es_MX-ald-medium', pt: 'pt_BR-faber-medium' };

// Frases fijas: se generan una sola vez y se reutilizan (menos trabajo para la TV)
const FRASE_FINAL = {
  es: 'Su vehículo está listo, puede pasar a retirarlo.',
  pt: 'Seu veículo está pronto, pode vir retirá-lo.',
};

const REPETIR_CADA_MS = 3 * 60 * 1000;
// Logos recortados para el pie de la TV (mismo tamaño visual)
const LOGOS_TV = [
  { id: 'bridgestone', name: 'Bridgestone', src: '/logos/tv/bridgestone.png' },
  { id: 'firestone', name: 'Firestone', src: '/logos/tv/firestone.png' },
  { id: 'toyo', name: 'Toyo Tires', src: '/logos/tv/toyo.png' },
  { id: 'durable', name: 'Durable', src: '/logos/tv/durable.png' },
];

const MAX_LISTOS = 4;
const MAX_EN_PROCESO = 7;

const msDe = (t) => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : 0);

// Elige una voz en español (prioriza Latinoamérica)
const elegirVoz = () => {
  const voces = window.speechSynthesis?.getVoices?.() || [];
  const es = voces.filter(v => v.lang?.toLowerCase().startsWith('es'));
  return (
    es.find(v => /es[-_](419|US|MX|AR|PY)/i.test(v.lang)) ||
    es.find(v => /google/i.test(v.name)) ||
    es[0] ||
    null
  );
};

// Voz en portugués (prioriza Brasil) — solo para chapas brasileñas
const elegirVozPortugues = () => {
  const voces = window.speechSynthesis?.getVoices?.() || [];
  const pt = voces.filter(v => v.lang?.toLowerCase().startsWith('pt'));
  return (
    pt.find(v => /pt[-_]BR/i.test(v.lang) && /google/i.test(v.name)) ||
    pt.find(v => /pt[-_]BR/i.test(v.lang)) ||
    pt[0] ||
    null
  );
};

export default function Pantalla() {
  const [servicios, setServicios] = useState([]);
  const [enProceso, setEnProceso] = useState([]);
  const [hora, setHora] = useState(new Date());
  const [providerIdx, setProviderIdx] = useState(0);
  const [displayIdx, setDisplayIdx] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [audioBloqueado, setAudioBloqueado] = useState(true);
  const [escala, setEscala] = useState(1);

  const serviciosRef = useRef([]);
  const intervalosRef = useRef(new Map());   // servicioId -> intervalId
  const pendientesRef = useRef(new Set());   // anuncios que esperan desbloqueo
  const desbloqueadoRef = useRef(false);
  const audioCtxRef = useRef(null);
  const utterancesRef = useRef([]);          // evita que Chrome descarte el utterance

  // ---------- AUDIO ----------
  const campana = useCallback(() => {
    const ctx = audioCtxRef.current;
    if (!ctx || ctx.state !== 'running') return;
    const ahora = ctx.currentTime;
    [[988, 0], [784, 0.38]].forEach(([freq, delay]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ahora + delay);
      gain.gain.exponentialRampToValueAtTime(0.5, ahora + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ahora + delay + 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ahora + delay);
      osc.stop(ahora + delay + 1);
    });
  }, []);

  const colaRef = useRef(Promise.resolve());              // anuncios de a uno
  const usarServidorRef = useRef({ es: false, pt: false }); // true = usar Piper

  // 1) Voz del navegador. Si no arranca en 2,5 s, se considera que no funciona.
  const hablarNavegador = useCallback((texto, idioma) => new Promise((resolve, reject) => {
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) { reject(new Error('sin speechSynthesis')); return; }
    const portugues = idioma === 'pt';
    const voz = portugues ? elegirVozPortugues() : elegirVoz();
    if (portugues && !voz && synth.getVoices().length > 0) { reject(new Error('sin voz en portugués')); return; }
    try { synth.cancel(); synth.resume(); } catch { /* */ }
    const u = new SpeechSynthesisUtterance(texto);
    if (voz) u.voice = voz;
    u.lang = voz?.lang || (portugues ? 'pt-BR' : 'es-ES');
    u.rate = 0.9;
    u.pitch = 1;
    u.volume = 1;
    let arranco = false;
    const limpiar = () => { utterancesRef.current = utterancesRef.current.filter(x => x !== u); };
    const timer = setTimeout(() => {
      if (!arranco) { try { synth.cancel(); } catch { /* */ } limpiar(); reject(new Error('la voz no arrancó')); }
    }, 2500);
    u.onstart = () => { arranco = true; clearTimeout(timer); };
    u.onend = () => { clearTimeout(timer); limpiar(); resolve(); };
    u.onerror = (e) => { clearTimeout(timer); limpiar(); reject(new Error(e.error || 'error')); };
    utterancesRef.current.push(u);
    synth.speak(u);
  }), []);

  // 2) Respaldo: voz Piper (open source) generada dentro del propio navegador.
  //    El modelo se descarga una sola vez y queda guardado en la TV.
  const piperRef = useRef(null);
  const cachePiperRef = useRef(new Map()); // "idioma|texto" -> Promise<AudioBuffer>

  const cargarPiper = useCallback(() => {
    if (!piperRef.current) piperRef.current = import('@diffusionstudio/vits-web');
    return piperRef.current;
  }, []);

  const sintetizarPiper = useCallback((texto, idioma) => {
    const cache = cachePiperRef.current;
    const clave = `${idioma}|${texto}`;
    if (!cache.has(clave)) {
      const p = (async () => {
        const tts = await cargarPiper();
        const wav = await tts.predict({ text: texto, voiceId: VOZ_PIPER[idioma] || VOZ_PIPER.es });
        const AC = window.AudioContext || window.webkitAudioContext;
        const ctx = audioCtxRef.current || new AC();
        return ctx.decodeAudioData(await wav.arrayBuffer());
      })().catch((e) => { cache.delete(clave); throw e; });
      cache.set(clave, p);
      if (cache.size > 60) {
        const vieja = [...cache.keys()].find(k => !Object.values(FRASE_FINAL).some(f => k.endsWith(f)));
        if (vieja) cache.delete(vieja);
      }
    }
    return cache.get(clave);
  }, [cargarPiper]);

  // Reproduce las partes una tras otra (cada parte se genera y cachea por separado)
  const hablarPiper = useCallback(async (partes, idioma) => {
    const ctx = audioCtxRef.current;
    if (!ctx) throw new Error('sin AudioContext');
    const buffers = [];
    for (const parte of partes) buffers.push(await sintetizarPiper(parte, idioma));
    if (ctx.state !== 'running') await ctx.resume();
    await new Promise((resolve) => {
      let t = ctx.currentTime + 0.05;
      buffers.forEach((buffer, i) => {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        if (i === buffers.length - 1) src.onended = resolve;
        src.start(t);
        t += buffer.duration + 0.12;
      });
    });
  }, [sintetizarPiper]);

  // Si el navegador no tiene voces (caso TV), pasar directo a Piper y precargar el modelo
  useEffect(() => {
    const t = setTimeout(async () => {
      const synth = window.speechSynthesis;
      const sinVoces = !synth || !window.SpeechSynthesisUtterance || synth.getVoices().length === 0;
      if (!sinVoces) return;
      console.log('Navegador sin voces: uso voz Piper interna');
      usarServidorRef.current = { es: true, pt: true };
      try {
        const tts = await cargarPiper();
        await tts.download(VOZ_PIPER.es);
        // Generar de antemano la frase fija, cuando la TV está tranquila
        await sintetizarPiper(FRASE_FINAL.es, 'es');
        console.log('✓ Voz Piper en español lista');
      } catch (e) { console.warn('No se pudo precargar Piper:', e); }
    }, 3000);
    return () => clearTimeout(t);
  }, [cargarPiper, sintetizarPiper]);

  const hablar = useCallback(async (partes, idioma) => {
    if (!usarServidorRef.current[idioma]) {
      try { await hablarNavegador(partes.join(' '), idioma); return; }
      catch (e) {
        console.warn(`Voz del navegador (${idioma}) no disponible: ${e.message}. Uso voz Piper interna.`);
        usarServidorRef.current[idioma] = true;
      }
    }
    try { await hablarPiper(partes, idioma); }
    catch (e) { console.error('No se pudo reproducir la voz:', e); }
  }, [hablarNavegador, hablarPiper]);

  const anunciar = useCallback((servicioId) => {
    const s = serviciosRef.current.find(x => x.id === servicioId);
    if (!s) return;
    if (!desbloqueadoRef.current) {
      pendientesRef.current.add(servicioId);
      return;
    }
    const brasil = esChapaBrasil(s.chapa);
    const idioma = brasil ? 'pt' : 'es';
    const partes = [
      `${brasil ? 'Senha' : 'Ticket'} número ${s.numero}.`,
      `${s.cliente}.`,
      FRASE_FINAL[idioma],
    ];
    if (usarServidorRef.current[idioma]) partes.forEach(p => sintetizarPiper(p, idioma).catch(() => {}));
    const esperar = (ms) => new Promise(r => setTimeout(r, ms));
    colaRef.current = colaRef.current
      .then(async () => {
        campana();
        await esperar(1200);
        await hablar(partes, idioma);
        await esperar(500);
      })
      .catch(() => {});
  }, [campana, hablar, sintetizarPiper]);

  const desbloquearAudio = useCallback(() => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC && !audioCtxRef.current) audioCtxRef.current = new AC();
      audioCtxRef.current?.resume?.();
    } catch (e) { console.warn('AudioContext:', e); }
    try {
      if (window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        window.speechSynthesis.speak(u);
      }
    } catch (e) { console.warn('TTS unlock:', e); }

    if (desbloqueadoRef.current) return;
    desbloqueadoRef.current = true;
    setAudioBloqueado(false);
    console.log('✓ Sonido activado');
    const pendientes = [...pendientesRef.current];
    pendientesRef.current.clear();
    pendientes.forEach((id, i) => setTimeout(() => anunciar(id), 300 + i * 200));
  }, [anunciar]);

  // Detectar si el navegador ya permite audio sin interacción
  useEffect(() => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtxRef.current = new AC();
        if (audioCtxRef.current.state === 'running') {
          desbloqueadoRef.current = true;
          setAudioBloqueado(false);
        }
      }
    } catch (e) { /* sin AudioContext */ }

    // Cualquier clic, toque o tecla del control remoto activa el sonido
    const onGesto = () => desbloquearAudio();
    const eventos = ['pointerdown', 'keydown', 'touchstart', 'click'];
    eventos.forEach(ev => document.addEventListener(ev, onGesto, { capture: true }));
    return () => eventos.forEach(ev => document.removeEventListener(ev, onGesto, { capture: true }));
  }, [desbloquearAudio]);

  // Precargar voces
  useEffect(() => {
    if (!window.speechSynthesis) return;
    const cargar = () => window.speechSynthesis.getVoices();
    cargar();
    window.speechSynthesis.onvoiceschanged = cargar;
    return () => { if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  // ---------- ESCALA: el escenario 1920x1080 siempre entra completo ----------
  useEffect(() => {
    const calcular = () => {
      const w = window.visualViewport?.width || window.innerWidth;
      const h = window.visualViewport?.height || window.innerHeight;
      setEscala(Math.min(w / 1920, h / 1080));
    };
    calcular();
    const tardio = setTimeout(calcular, 400);
    window.addEventListener('resize', calcular);
    window.visualViewport?.addEventListener('resize', calcular);
    document.addEventListener('fullscreenchange', calcular);
    return () => {
      clearTimeout(tardio);
      window.removeEventListener('resize', calcular);
      window.visualViewport?.removeEventListener('resize', calcular);
      document.removeEventListener('fullscreenchange', calcular);
    };
  }, []);

  // ---------- MANTENER LA PANTALLA ACTIVA (Wake Lock) ----------
  useEffect(() => {
    let lock = null;
    const pedir = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          lock = await navigator.wakeLock.request('screen');
        }
      } catch (e) { /* no soportado */ }
    };
    pedir();
    const onVis = () => { if (document.visibilityState === 'visible') pedir(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release?.().catch(() => {});
    };
  }, []);

  // ---------- RELOJ / FULLSCREEN ----------
  useEffect(() => {
    document.body.classList.add('tv-active');
    const t = setInterval(() => setHora(new Date()), 10000);
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);

    const fsTimer = setTimeout(() => {
      const el = document.documentElement;
      const p = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
      p?.catch?.((e) => console.warn('Fullscreen:', e));
    }, 3000);

    return () => {
      clearInterval(t);
      clearTimeout(fsTimer);
      document.removeEventListener('fullscreenchange', onFs);
      document.body.classList.remove('tv-active');
    };
  }, []);

  const activarPantalla = async () => {
    desbloquearAudio();
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    } catch (e) { console.warn('Fullscreen error:', e); }
  };

  const salirFullscreen = async () => {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    } catch (e) { console.warn(e); }
  };

  // ---------- FIRESTORE ----------
  useEffect(() => {
    const q = query(collection(db, 'servicios'), where('estado', '==', 'culminado'));
    const unsub = onSnapshot(q, (snap) => {
      const lista = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => msDe(a.timestamp_culminado) - msDe(b.timestamp_culminado));
      serviciosRef.current = lista;
      setServicios(lista);
    }, (err) => console.error('Error Firestore:', err));

    const intervalos = intervalosRef.current;
    return () => {
      unsub();
      intervalos.forEach(id => clearInterval(id));
      intervalos.clear();
    };
  }, []);

  // Servicios que todavía están en el taller
  useEffect(() => {
    const q = query(collection(db, 'servicios'), where('estado', '==', 'en_proceso'));
    return onSnapshot(q, (snap) => {
      setEnProceso(
        snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .sort((a, b) => msDe(a.timestamp_inicio) - msDe(b.timestamp_inicio))
      );
    }, (err) => console.error('Error Firestore (en proceso):', err));
  }, []);

  // Anunciar nuevos servicios listos y repetir cada 3 minutos
  useEffect(() => {
    const actuales = new Set(servicios.map(s => s.id));

    intervalosRef.current.forEach((intervalId, servicioId) => {
      if (!actuales.has(servicioId)) {
        clearInterval(intervalId);
        intervalosRef.current.delete(servicioId);
        pendientesRef.current.delete(servicioId);
      }
    });

    servicios.forEach((s, i) => {
      if (!intervalosRef.current.has(s.id)) {
        setTimeout(() => anunciar(s.id), i * 200);
        const id = setInterval(() => anunciar(s.id), REPETIR_CADA_MS);
        intervalosRef.current.set(s.id, id);
      }
    });
  }, [servicios, anunciar]);

  // ---------- ROTACIONES ----------
  useEffect(() => {
    if (servicios.length <= 1) { setDisplayIdx(0); return; }
    const t = setInterval(() => setDisplayIdx(i => (i + 1) % servicios.length), 6000);
    return () => clearInterval(t);
  }, [servicios.length]);

  useEffect(() => {
    const t = setInterval(() => setProviderIdx(i => (i + 1) % PROVIDERS.length), 3500);
    return () => clearInterval(t);
  }, []);

  const total = servicios.length;
  const idx = total ? displayIdx % total : 0;
  const activo = servicios[idx];
  const siguientes = total > 1 ? [...servicios.slice(idx + 1), ...servicios.slice(0, idx)] : [];
  const proveedor = LOGOS_TV[providerIdx % LOGOS_TV.length]; // logos PNG sin fondo
  const horaTxt = hora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const fechaTxt = hora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="tv-page" data-testid="pantalla-tv">
      <div className="tv-controls" data-testid="tv-controls">
        {audioBloqueado && (
          <button type="button" className="tv-ctrl-btn tv-ctrl-btn--sound" onClick={desbloquearAudio} title="Activar sonido" data-testid="btn-sonido">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          </button>
        )}
        {!fullscreen ? (
          <button type="button" className="tv-ctrl-btn" onClick={activarPantalla} title="Pantalla completa (F11)" data-testid="btn-fullscreen">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8V5a2 2 0 0 1 2-2h3" />
              <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
              <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
            </svg>
          </button>
        ) : (
          <button type="button" className="tv-ctrl-btn" onClick={salirFullscreen} title="Salir de pantalla completa (Esc)" data-testid="btn-exit-fullscreen">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3v3a2 2 0 0 1-2 2H3" />
              <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
              <path d="M3 16h3a2 2 0 0 1 2 2v3" />
              <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
            </svg>
          </button>
        )}
      </div>

      <div className="tv-bg-checker" aria-hidden="true" />
      <div className="tv-bg-glow" aria-hidden="true" />

      <div className="tv-stage" style={{ '--tv-scale': escala }}>
      <header className="tv-header">
        <div className="tv-header__brand">
          <img src="/logos/nasser.png" alt="Nasser" className="tv-header__logo" />
          <div>
            <div className="tv-header__title">NASSER CUBIERTAS</div>
            <div className="tv-header__sub">Autocentro · Servicios en tiempo real</div>
          </div>
        </div>
        <div className="tv-header__clock">
          <span className="tv-header__hour">{horaTxt}</span>
          <span className="tv-header__date">{fechaTxt}</span>
        </div>
      </header>

      <main className={`tv-main${siguientes.length ? ' tv-main--queue' : ''}`}>
        {total === 0 ? (
          <IdleView proveedor={proveedor} />
        ) : (
          <ReadyView servicio={activo} total={total} idx={idx} />
        )}
        {siguientes.length > 0 && <QueueView siguientes={siguientes} />}
        {enProceso.length > 0 && <ProcesoPanel enProceso={enProceso} />}
      </main>

      <footer className="tv-footer">
        <div className="tv-footer__label">DISTRIBUIDOR<br />OFICIAL</div>
        <div className="tv-footer__brands">
          {LOGOS_TV.map((l) => (
            <img key={l.name} src={l.src} alt={l.name} className={`tv-brand-img tv-brand-img--${l.id}`} />
          ))}
        </div>
      </footer>
      </div>
    </div>
  );
}

function IdleView({ proveedor }) {
  return (
    <div className="tv-idle" data-testid="pantalla-idle">
      <div className="tv-idle__pulse" />
      <div className="tv-idle__content">
        <div className="tv-idle__eyebrow">EN ESPERA</div>
        <h1 className="tv-idle__title">Autocentro Nasser</h1>
        <p className="tv-idle__sub">Pronto anunciaremos los vehículos listos para retirar.</p>
        <div className="tv-idle__provider" key={proveedor.name}>
          <div className="tv-idle__provider-lbl">Trabajamos con las mejores marcas</div>
          <div className="tv-idle__provider-card">
            <img src={proveedor.src} alt={proveedor.name} />
          </div>
          <div className="tv-idle__provider-name">{proveedor.name}</div>
        </div>
      </div>
    </div>
  );
}

function ReadyView({ servicio, total, idx }) {
  return (
    <div className="tv-ready" key={servicio.id} data-testid="pantalla-ready">
      <div className="tv-ready__badge">
        <span className="tv-ready__dot" />
        SERVICIO LISTO
      </div>
      <div className="tv-ready__num-wrap">
        <span className="tv-ready__hash">TICKET</span>
        <h1 className="tv-ready__num" data-testid="ticket-numero-display">#{servicio.numero}</h1>
      </div>
      <div className="tv-ready__client">
        <div className="tv-ready__client-lbl">CLIENTE</div>
        <h2 data-testid="ticket-cliente-display">{servicio.cliente}</h2>
      </div>
      <div className="tv-ready__plate-wrap">
        <div className="tv-ready__plate-lbl">Chapa del vehículo</div>
        <LicensePlate value={servicio.chapa} size="lg" />
      </div>
      {total > 1 && (
        <div className="tv-ready__pagination">
          {Array.from({ length: total }).map((_, i) => (
            <span key={i} className={i === idx ? 'is-active' : ''} />
          ))}
          <span className="tv-ready__pagination-count">{idx + 1} / {total}</span>
        </div>
      )}
    </div>
  );
}

function QueueView({ siguientes }) {
  const listos = siguientes.slice(0, MAX_LISTOS);
  const resto = siguientes.length - listos.length;
  return (
    <div className="tv-next" data-testid="pantalla-siguientes">
      <span className="tv-next__lbl tv-next__lbl--ok">TAMBIÉN LISTOS</span>
      {listos.map(s => (
        <span key={s.id} className="tv-next__chip">
          <b className="tv-next__num">#{s.numero}</b>
          <span className="tv-next__name">{s.cliente}</span>
        </span>
      ))}
      {resto > 0 && <span className="tv-next__more">+{resto}</span>}
    </div>
  );
}

// Panel lateral derecho: servicios que siguen en el taller (no desplaza el centro)
function ProcesoPanel({ enProceso }) {
  const visibles = enProceso.slice(0, MAX_EN_PROCESO);
  const resto = enProceso.length - visibles.length;
  return (
    <aside className="tv-proceso" data-testid="pantalla-en-proceso">
      <div className="tv-proceso__title">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
        EN PROCESO
      </div>
      <ul className="tv-proceso__list">
        {visibles.map(s => (
          <li key={s.id} className="tv-proceso__item">
            <span className="tv-proceso__num">#{s.numero}</span>
            <span className="tv-proceso__name">{s.cliente}</span>
          </li>
        ))}
      </ul>
      {resto > 0 && <div className="tv-proceso__more">+{resto} más</div>}
    </aside>
  );
}
