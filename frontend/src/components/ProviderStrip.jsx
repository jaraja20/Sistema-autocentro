/**
 * ProviderStrip — logos de proveedores en fondo blanco puro, sin bordes
 * Variantes: footer (grande), marquee (para pantalla TV)
 */
import '../styles/ProviderStrip.css';

const PROVIDERS = [
  { name: 'Bridgestone', src: '/logos/bridgestone.webp' },
  { name: 'Firestone',   src: '/logos/firestone.webp' },
  { name: 'Toyo Tires',  src: '/logos/toyo.png' },
  { name: 'Durable',     src: '/logos/durable.png' },
];

export default function ProviderStrip({ variant = 'footer', label = 'Distribuidor Oficial' }) {
  return (
    <div className={`provider-strip provider-strip--${variant}`}>
      {label && <span className="provider-strip__label">{label}</span>}
      <div className="provider-strip__track">
        {PROVIDERS.map((p) => (
          <div key={p.name} className="provider-logo" title={p.name}>
            <img src={p.src} alt={p.name} loading="lazy" />
          </div>
        ))}
      </div>
    </div>
  );
}

export { PROVIDERS };
