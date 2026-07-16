/**
 * ProviderStrip — franja premium con los proveedores oficiales de Nasser Cubiertas.
 * Uso: <ProviderStrip variant="footer" />  o  variant="header" | "compact" | "sidebar"
 */
import '../styles/ProviderStrip.css';

const PROVIDERS = [
  { name: 'Bridgestone', src: '/logos/bridgestone.webp', bg: '#ffffff' },
  { name: 'Firestone',   src: '/logos/firestone.png',    bg: '#000000' },
  { name: 'Toyo Tires',  src: '/logos/toyo.webp',        bg: '#ffffff' },
  { name: 'Durable',     src: '/logos/durable.png',      bg: '#1e1e3a' },
];

export default function ProviderStrip({ variant = 'footer', label = 'Distribuidor Oficial' }) {
  return (
    <div className={`provider-strip provider-strip--${variant}`}>
      {label && <span className="provider-strip__label">{label}</span>}
      <div className="provider-strip__track">
        {PROVIDERS.map((p) => (
          <div
            key={p.name}
            className="provider-chip"
            style={{ background: p.bg }}
            title={p.name}
          >
            <img src={p.src} alt={p.name} loading="lazy" />
          </div>
        ))}
      </div>
    </div>
  );
}

export { PROVIDERS };
