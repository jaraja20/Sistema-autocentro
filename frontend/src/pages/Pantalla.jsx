import { useEffect, useState, useRef } from 'react';
import { db } from '../firebase/config';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { PROVIDERS } from '../components/ProviderStrip';
import LicensePlate from '../components/LicensePlate';
import '../styles/Pantalla.css';

export default function Pantalla() {
  const [servicios, setServicios] = useState([]);
  const [hora, setHora] = useState(new Date());
  const [providerIdx, setProviderIdx] = useState(0);
  const [displayIdx, setDisplayIdx] = useState(0);
  const [audioListo, setAudioListo] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(() => {
    const saved = localStorage.getItem('tv-zoom');
    return saved ? parseFloat(saved) : 1;
  });
  const anunciadosRef = useRef(new Map());
  const activadoRef = useRef(false);

  // Reloj + tv-active class + fullscreen listener + auto-activate
  useEffect(() => {
    document.body.classList.add('tv-active');
    const t = setInterval(() => setHora(new Date()), 1000);
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);

    // Auto-activate fullscreen + TTS on mount after 3 seconds
    if (!activadoRef.current) {
      activadoRef.current = true;
      setTimeout(() => {
        // TTS unlock - volumen ALTO
        if (window.speechSynthesis) {
          try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(' ');
            u.volume = 1; // Volumen máximo
            window.speechSynthesis.speak(u);
            console.log('✓ Sonido activado - Volumen máximo');
          } catch (e) {
            console.warn('TTS error:', e);
          }
        }
        // Fullscreen
        const el = document.documentElement;
        const promise = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
        if (promise) {
          promise
            .then(() => console.log('✓ Pantalla completa activada'))
            .catch((e) => console.warn('Fullscreen error:', e));
        }
      }, 3000); // 3 segundos
    }

    return () => {
      clearInterval(t);
      document.removeEventListener('fullscreenchange', onFs);
      document.body.classList.remove('tv-active');
    };
  }, []);

  // Precargar voces del TTS (algunos navegadores las cargan asincrónicamente)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const cargar = () => window.speechSynthesis.getVoices();
    cargar();
    window.speechSynthesis.onvoiceschanged = cargar;
    return () => { if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  const activarPantalla = async () => {
    // 1) Desbloquear TTS con un utterance silencioso dentro del gesto del usuario
    try {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0.01;
        window.speechSynthesis.speak(u);
        setAudioListo(true);
      }
    } catch (e) { console.warn('TTS unlock error:', e); }
    // 2) Fullscreen (equivalente a F11)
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

  const aumentarZoom = () => {
    const newZoom = Math.min(zoom + 0.1, 2);
    setZoom(newZoom);
    localStorage.setItem('tv-zoom', newZoom.toString());
    document.body.style.zoom = newZoom;
    document.documentElement.style.zoom = newZoom;
  };

  const disminuirZoom = () => {
    const newZoom = Math.max(zoom - 0.1, 0.6);
    setZoom(newZoom);
    localStorage.setItem('tv-zoom', newZoom.toString());
    document.body.style.zoom = newZoom;
    document.documentElement.style.zoom = newZoom;
  };

  // Firestore listener
  useEffect(() => {
    const q = query(collection(db, 'servicios'), where('estado', '==', 'culminado'));
    const unsub = onSnapshot(q, (snap) => {
      const lista = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setServicios(lista);
    });
    return () => {
      unsub();
      anunciadosRef.current.forEach(id => clearTimeout(id));
      anunciadosRef.current.clear();
    };
  }, []);

  // Anuncios por voz — depende también de audioListo para que al activar,
  // se anuncien los servicios que ya estaban listos antes del gesto del usuario.
  useEffect(() => {
    if (!audioListo) return;
    const actualIds = new Set(servicios.map(s => s.id));

    anunciadosRef.current.forEach((timeoutId, servicioId) => {
      if (!actualIds.has(servicioId)) {
        clearInterval(timeoutId);
        anunciadosRef.current.delete(servicioId);
      }
    });

    servicios.forEach((servicio) => {
      if (!anunciadosRef.current.has(servicio.id)) {
        anunciarVoz(servicio);
        const timeoutId = setInterval(() => {
          anunciarVoz(servicio);
        }, 3 * 60 * 1000);
        anunciadosRef.current.set(servicio.id, timeoutId);
      }
    });
  }, [servicios, audioListo]);

  // Rotación de tickets cuando hay más de 1
  useEffect(() => {
    if (servicios.length <= 1) { setDisplayIdx(0); return; }
    const t = setInterval(() => {
      setDisplayIdx(i => (i + 1) % servicios.length);
    }, 6000);
    return () => clearInterval(t);
  }, [servicios.length]);

  // Rotación de proveedores en fondo/watermark cuando NO hay tickets
  useEffect(() => {
    const t = setInterval(() => {
      setProviderIdx(i => (i + 1) % PROVIDERS.length);
    }, 3500);
    return () => clearInterval(t);
  }, []);

  const anunciarVoz = (servicio) => {
    if (!audioListo) return; // no anunciar si el usuario aún no desbloqueó el audio
    const texto = `Ticket número ${servicio.numero}. ${servicio.cliente}. Su vehículo está listo.`;
    try {
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'es-ES';
      u.rate = 0.9;
      u.pitch = 1;
      u.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (error) {
      console.error('Error en síntesis de voz:', error);
    }
  };

  const activo = servicios[displayIdx];
  const proveedor = PROVIDERS[providerIdx];
  const horaTxt = hora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const fechaTxt = hora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  // Aplicar zoom al montar
  useEffect(() => {
    document.body.style.zoom = zoom;
    document.documentElement.style.zoom = zoom;
  }, [zoom]);

  return (
    <div className="tv-page" data-testid="pantalla-tv">
      {/* Botones Zoom - Sutiles */}
      <div className="tv-zoom-controls">
        <button className="tv-zoom-btn" onClick={disminuirZoom} title="Disminuir">−</button>
        <button className="tv-zoom-btn" onClick={aumentarZoom} title="Aumentar">+</button>
      </div>

      {/* Botones de control en la esquina */}
      <div className="tv-controls" data-testid="tv-controls">
        {!fullscreen && audioListo && (
          <button type="button" className="tv-ctrl-btn" onClick={activarPantalla} title="Pantalla completa (F11)" data-testid="btn-fullscreen">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8V5a2 2 0 0 1 2-2h3" />
              <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
              <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
            </svg>
          </button>
        )}
        {fullscreen && (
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

      {/* Fondos */}
      <div className="tv-bg-checker" aria-hidden="true" />
      <div className="tv-bg-glow" aria-hidden="true" />

      {/* HEADER TV */}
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

      {/* MAIN */}
      <main className="tv-main">
        {servicios.length === 0 ? (
          <IdleView proveedor={proveedor} />
        ) : (
          <ReadyView servicio={activo} total={servicios.length} idx={displayIdx} />
        )}
      </main>

      {/* Franja de proveedores inferior — siempre visible */}
      <footer className="tv-footer">
        <div className="tv-footer__label">DISTRIBUIDOR OFICIAL</div>
        <div className="tv-footer__marquee">
          <div className="tv-footer__track">
            {[...PROVIDERS, ...PROVIDERS].map((p, i) => (
              <div key={i} className="tv-brand-logo">
                <img src={p.src} alt={p.name} />
              </div>
            ))}
          </div>
        </div>
      </footer>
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
        <p className="tv-idle__sub">
          Pronto anunciaremos los vehículos listos para retirar.
        </p>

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
