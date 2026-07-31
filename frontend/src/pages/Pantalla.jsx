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
  const anunciadosRef = useRef(new Map());

  // Reloj
  useEffect(() => {
    document.body.classList.add('tv-active');
    const t = setInterval(() => setHora(new Date()), 1000);
    return () => {
      clearInterval(t);
      document.body.classList.remove('tv-active');
    };
  }, []);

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
    const actualIds = new Set(servicios.map(s => s.id));

    anunciadosRef.current.forEach((timeoutId, servicioId) => {
      if (!actualIds.has(servicioId)) {
        clearTimeout(timeoutId);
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
  }, [servicios]);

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

  return (
    <div className="tv-page" data-testid="pantalla-tv">
      {/* Fondo racing checkered animado */}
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
