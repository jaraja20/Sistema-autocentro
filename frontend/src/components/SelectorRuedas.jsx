/**
 * Selector de ruedas a trabajar (reemplaza el dibujo que se marca a mano
 * en la orden de servicio). Auto: 4 ruedas + auxilio. Camión: tractor 3 ejes + carreta 3 ejes.
 */
import '../styles/OrdenServicio.css';

const AUTO = [
  { id: 'DI', label: 'Delantera izq.', x: 40, y: 58, w: 28, h: 58 },
  { id: 'DD', label: 'Delantera der.', x: 192, y: 58, w: 28, h: 58 },
  { id: 'TI', label: 'Trasera izq.', x: 40, y: 190, w: 28, h: 58 },
  { id: 'TD', label: 'Trasera der.', x: 192, y: 190, w: 28, h: 58 },
  { id: 'AUX', label: 'Auxilio', x: 232, y: 236, w: 26, h: 30 },
];

// Camión con el frente hacia la izquierda: arriba = lado derecho, abajo = lado izquierdo
const EJES_CAMION = [
  { eje: 'T1', nombre: 'Tractor eje 1', x: 120 },
  { eje: 'T2', nombre: 'Tractor eje 2', x: 175 },
  { eje: 'T3', nombre: 'Tractor eje 3', x: 230 },
  { eje: 'C1', nombre: 'Carreta eje 1', x: 400 },
  { eje: 'C2', nombre: 'Carreta eje 2', x: 455 },
  { eje: 'C3', nombre: 'Carreta eje 3', x: 510 },
];
const CAMION = EJES_CAMION.flatMap(e => [
  { id: `${e.eje}D`, label: `${e.nombre} der.`, x: e.x - 17, y: 26, w: 34, h: 46 },
  { id: `${e.eje}I`, label: `${e.nombre} izq.`, x: e.x - 17, y: 128, w: 34, h: 46 },
]);

export const RUEDAS = { auto: AUTO, camion: CAMION };

export function nombresRuedas(tipoOrden, ids = []) {
  const lista = RUEDAS[tipoOrden] || [];
  return ids.map(id => lista.find(r => r.id === id)?.label || id);
}

export default function SelectorRuedas({ tipoOrden = 'auto', value = [], onChange, readOnly = false }) {
  const ruedas = RUEDAS[tipoOrden] || AUTO;
  const toggle = (id) => {
    if (readOnly) return;
    onChange(value.includes(id) ? value.filter(v => v !== id) : [...value, id]);
  };

  const Rueda = ({ r }) => {
    const sel = value.includes(r.id);
    return (
      <g className={`os-rueda${sel ? ' is-sel' : ''}${readOnly ? ' is-ro' : ''}`} onClick={() => toggle(r.id)}>
        <title>{r.label}</title>
        <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="6" />
        {sel && <path d={`M${r.x + r.w / 2 - 7} ${r.y + r.h / 2} l5 5 l9 -10`} className="os-rueda__check" />}
      </g>
    );
  };

  return (
    <div className="os-ruedas">
      {tipoOrden === 'camion' ? (
        <svg viewBox="0 0 560 200" className="os-ruedas__svg os-ruedas__svg--camion">
          <path d="M40 100 h40 M40 100 l10 -7 M40 100 l10 7" className="os-ruedas__arrow" />
          <text x="40" y="88" className="os-ruedas__txt">frente</text>
          <line x1="95" y1="100" x2="255" y2="100" className="os-ruedas__chasis" />
          <line x1="375" y1="100" x2="535" y2="100" className="os-ruedas__chasis" />
          <path d="M255 100 h120 M315 88 v24 M305 88 h20 M305 112 h20" className="os-ruedas__chasis os-ruedas__chasis--fino" />
          {EJES_CAMION.map(e => <line key={e.eje} x1={e.x} y1="60" x2={e.x} y2="140" className="os-ruedas__eje" />)}
          {CAMION.map(r => <Rueda key={r.id} r={r} />)}
          <text x="175" y="196" className="os-ruedas__txt" textAnchor="middle">TRACTOR</text>
          <text x="455" y="196" className="os-ruedas__txt" textAnchor="middle">CARRETA</text>
        </svg>
      ) : (
        <svg viewBox="0 0 270 300" className="os-ruedas__svg">
          <text x="130" y="20" className="os-ruedas__txt" textAnchor="middle">FRENTE</text>
          <rect x="62" y="32" width="136" height="246" rx="38" className="os-ruedas__body" />
          <rect x="80" y="70" width="100" height="46" rx="10" className="os-ruedas__glass" />
          <rect x="80" y="200" width="100" height="36" rx="10" className="os-ruedas__glass" />
          <line x1="68" y1="87" x2="192" y2="87" className="os-ruedas__eje" />
          <line x1="68" y1="219" x2="192" y2="219" className="os-ruedas__eje" />
          {AUTO.map(r => <Rueda key={r.id} r={r} />)}
          <text x="245" y="282" className="os-ruedas__txt" textAnchor="middle">aux.</text>
        </svg>
      )}

      {!readOnly && (
        <div className="os-ruedas__bar">
          <span className="os-ruedas__sel">
            {value.length ? nombresRuedas(tipoOrden, value).join(' · ') : 'Tocá las ruedas a trabajar (opcional)'}
          </span>
          <div className="os-ruedas__btns">
            <button type="button" onClick={() => onChange(ruedas.filter(r => r.id !== 'AUX').map(r => r.id))}>Todas</button>
            <button type="button" onClick={() => onChange([])} disabled={!value.length}>Limpiar</button>
          </div>
        </div>
      )}
    </div>
  );
}
