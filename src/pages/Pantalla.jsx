import { useEffect, useState, useRef } from 'react';
import { db } from '../firebase/config';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import '../styles/Pantalla.css';

export default function Pantalla() {
  const [servicios, setServicios] = useState([]);
  const [hora, setHora] = useState(new Date());
  const [fullscreen, setFullscreen] = useState(false);
  const [displayIdx, setDisplayIdx] = useState(0);
  const anunciadosRef = useRef(new Map());
  const activadoRef = useRef(false);

  // Reloj + listener fullscreen
  useEffect(() => {
    document.body.classList.add('tv-active');
    const reloj = setInterval(() => setHora(new Date()), 1000);
    const onFullscreenChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      clearInterval(reloj);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.body.classList.remove('tv-active');
    };
  }, []);

  // Precargar voces TTS
  useEffect(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
  }, []);

  // Activar fullscreen y sonido AL MONTAR
  useEffect(() => {
    if (!activadoRef.current) {
      activadoRef.current = true;

      // Desbloquear TTS
      if (window.speechSynthesis) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(' ');
          u.volume = 0.01;
          window.speechSynthesis.speak(u);
        } catch (e) {
          console.warn('TTS error:', e);
        }
      }

      // Activar fullscreen con reintentos
      const activarFS = () => {
        const el = document.documentElement;
        const promise = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();

        if (promise) {
          promise.catch(() => {
            console.warn('Fullscreen bloqueado, reintentando...');
            setTimeout(activarFS, 300);
          });
        }
      };

      setTimeout(activarFS, 500);
    }
  }, []);

  // Firestore: escuchar servicios culminados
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

  // Voice announcements
  useEffect(() => {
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
        const timeoutId = setInterval(() => anunciarVoz(servicio), 3 * 60 * 1000);
        anunciadosRef.current.set(servicio.id, timeoutId);
      }
    });
  }, [servicios]);

  // Rotación de tickets
  useEffect(() => {
    if (servicios.length <= 1) {
      setDisplayIdx(0);
      return;
    }
    const timer = setInterval(() => setDisplayIdx(i => (i + 1) % servicios.length), 6000);
    return () => clearInterval(timer);
  }, [servicios.length]);

  const anunciarVoz = (servicio) => {
    const texto = `Ticket número ${servicio.numero}. ${servicio.cliente}. Su vehículo está listo.`;
    try {
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = 'es-ES';
      u.rate = 0.9;
      u.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) {
      console.error('Error TTS:', e);
    }
  };

  const salirFullscreen = async () => {
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    } catch (e) {
      console.warn('Exit fullscreen error:', e);
    }
  };

  const activo = servicios[displayIdx];
  const hora_str = hora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const fecha_str = hora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="tv-page">
      {/* Botón salir fullscreen */}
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
          <span className="tv-header__hour">{hora_str}</span>
          <span className="tv-header__date">{fecha_str}</span>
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
