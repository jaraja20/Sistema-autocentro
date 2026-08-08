import { useEffect, useState, useRef, useCallback } from 'react';
import { db } from '../firebase/config';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import '../styles/Pantalla.css';

export default function Pantalla() {
  const [servicios, setServicios] = useState([]);
  const [hora, setHora] = useState(new Date());
  // Si viene del localStorage, ya está listo desde el inicio
  const [audioListo, setAudioListo] = useState(() => localStorage.getItem('pantalla_auto_activar') === 'true');
  const [fullscreen, setFullscreen] = useState(false);
  const [displayIdx, setDisplayIdx] = useState(0);
  const anunciadosRef = useRef(new Map());
  const activadoRef = useRef(false);

  // Reloj + tv-active class + fullscreen listener
  useEffect(() => {
    document.body.classList.add('tv-active');
    const t = setInterval(() => setHora(new Date()), 1000);
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      clearInterval(t);
      document.removeEventListener('fullscreenchange', onFs);
      document.body.classList.remove('tv-active');
    };
  }, []);

  // Activar pantalla automáticamente al cargar si viene del botón
  useEffect(() => {
    if (!activadoRef.current) {
      activadoRef.current = true;
      const autoActivar = localStorage.getItem('pantalla_auto_activar');
      if (autoActivar === 'true') {
        localStorage.removeItem('pantalla_auto_activar');
        // Agregar delay para que la ventana se estabilice antes de fullscreen
        setTimeout(() => {
          handleActivarPantalla();
        }, 500);
      }
    }
  }, [handleActivarPantalla]);

  // Precargar voces del TTS
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    const cargar = () => window.speechSynthesis.getVoices();
    cargar();
    window.speechSynthesis.onvoiceschanged = cargar;
    return () => { if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  const handleActivarPantalla = useCallback(async () => {
    // 1) Mostrar servicios INMEDIATAMENTE
    setAudioListo(true);

    // 2) Desbloquear TTS
    try {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0.01;
        window.speechSynthesis.speak(u);
      }
    } catch (e) { console.warn('TTS unlock error:', e); }

    // 3) Fullscreen con reintentos
    const intentarFullscreen = async () => {
      try {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } catch (e) {
        console.warn('Fullscreen error, reintentando...:', e);
        // Reintentar después de 300ms
        setTimeout(intentarFullscreen, 300);
      }
    };

    // Pequeño delay antes de intentar fullscreen
    setTimeout(intentarFullscreen, 100);
  }, []);

  const activarPantalla = handleActivarPantalla;

  const salirFullscreen = async () => {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    } catch (e) { console.warn(e); }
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

  // Anuncios por voz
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

  // Rotación de tickets
  useEffect(() => {
    if (servicios.length <= 1) { setDisplayIdx(0); return; }
    const t = setInterval(() => {
      setDisplayIdx(i => (i + 1) % servicios.length);
    }, 6000);
    return () => clearInterval(t);
  }, [servicios.length]);

  const anunciarVoz = (servicio) => {
    if (!audioListo) return;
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
  const horaTxt = hora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const fechaTxt = hora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="tv-page">
      {/* Overlay inicial */}
      {!audioListo && (
        <div className="tv-activate-overlay">
          <div className="tv-activate-card">
            <div className="tv-activate-icon">
              <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            </div>
            <h2>Activar pantalla</h2>
            <p>Tocá para iniciar el modo <strong>pantalla completa</strong> con anuncios por voz.</p>
            <button
              className="tv-activate-btn"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                activarPantalla();
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                e.stopPropagation();
                activarPantalla();
              }}
            >
              Iniciar
            </button>
          </div>
        </div>
      )}

      {/* Botones de control */}
      <div className="tv-controls">
        {!fullscreen && audioListo && (
          <button className="tv-ctrl-btn" onClick={activarPantalla} title="Pantalla completa">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M3 8V5a2 2 0 0 1 2-2h3" />
              <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
              <path d="M3 16v3a2 2 0 0 0 2 2h3" />
              <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
            </svg>
          </button>
        )}
        {fullscreen && (
          <button className="tv-ctrl-btn" onClick={salirFullscreen} title="Salir de pantalla completa">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M8 3v3a2 2 0 0 1-2 2H3" />
              <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
              <path d="M3 16h3a2 2 0 0 1 2 2v3" />
              <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
            </svg>
          </button>
        )}
      </div>

      {/* Fondos */}
      <div className="tv-bg-checker" />
      <div className="tv-bg-glow" />

      {/* HEADER */}
      <header className="tv-header">
        <div className="tv-header__brand">
          <div className="tv-header__logo-area">NASSER</div>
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
          <div className="tv-idle">
            <div className="tv-idle__content">
              <div className="tv-idle__eyebrow">EN ESPERA</div>
              <h1 className="tv-idle__title">Autocentro Nasser</h1>
              <p className="tv-idle__sub">Pronto anunciaremos los vehículos listos para retirar.</p>
            </div>
          </div>
        ) : (
          <div className="tv-ready">
            <div className="tv-ready__badge">SERVICIO LISTO</div>
            <div className="tv-ready__num-wrap">
              <span className="tv-ready__hash">TICKET</span>
              <h1 className="tv-ready__num">#{activo.numero}</h1>
            </div>
            <div className="tv-ready__client">
              <div className="tv-ready__client-lbl">CLIENTE</div>
              <h2>{activo.cliente}</h2>
            </div>
            <div className="tv-ready__plate-wrap">
              <div className="tv-ready__plate-lbl">Chapa del vehículo</div>
              <div className="license-plate">{activo.chapa}</div>
            </div>
            {servicios.length > 1 && (
              <div className="tv-ready__pagination">
                {Array.from({ length: servicios.length }).map((_, i) => (
                  <span key={i} className={i === displayIdx ? 'is-active' : ''} />
                ))}
                <span className="tv-ready__pagination-count">{displayIdx + 1} / {servicios.length}</span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="tv-footer">
        <div className="tv-footer__label">DISTRIBUIDOR OFICIAL</div>
        <div className="tv-footer__marquee">Equipos de alta calidad para tu vehículo</div>
      </footer>
    </div>
  );
}
