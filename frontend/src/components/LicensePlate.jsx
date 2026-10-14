/**
 * LicensePlate — Chapa oficial Paraguay
 *
 * Reglas automáticas según el patrón:
 *   • 3 letras + 3 números  → chapa ROJA (borde y letras rojas)
 *   • 4 letras + 3 números  → chapa AZUL (header azul, letras negras)
 *   • Brasil Mercosur ABC1D23 (letras y números mezclados) → chapa BRASIL
 *   • Brasil antigua  ABC1234 (3 letras + 4 números)        → chapa BRASIL
 *   • Otros formatos        → estilo genérico (azul, por defecto)
 *
 * Props:
 *   value:  string con la chapa (ej: "ABC 123", "AB-123-CD")
 *   size:   'sm' | 'md' | 'lg'  (default 'md')
 */
import '../styles/LicensePlate.css';

const limpiar = (txt) => (txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Brasil: Mercosur ABC1D23 (mezcla letras y números) o antigua ABC1234
export function esChapaBrasil(txt) {
  const clean = limpiar(txt);
  return /^[A-Z]{3}\d[A-Z]\d{2}$/.test(clean) || /^[A-Z]{3}\d{4}$/.test(clean);
}

function detectTipo(txt) {
  const clean = limpiar(txt);
  if (esChapaBrasil(clean)) return 'br';
  // 3 letras + 3 números (ABC123)
  if (/^[A-Z]{3}\d{3}$/.test(clean)) return 'red';
  // 4 letras + 3 números (ABCD123)
  if (/^[A-Z]{4}\d{3}$/.test(clean)) return 'blue';
  return 'blue';
}

function formatValor(txt) {
  const clean = limpiar(txt);
  if (esChapaBrasil(clean)) return clean;
  // Insertar un espacio entre letras y números
  const m = clean.match(/^([A-Z]+)(\d+)$/);
  if (m) return `${m[1]} ${m[2]}`;
  return (txt || '').toUpperCase();
}

const PAISES = { br: 'BRASIL', ar: 'ARGENTINA' };

export default function LicensePlate({ value, size = 'md', pais }) {
  // pais (PY/BR/ARG) elegido en la orden tiene prioridad sobre la detección automática
  const tipo = pais === 'BR' ? 'br' : pais === 'ARG' ? 'ar' : (pais === 'PY' && detectTipo(value) === 'br') ? 'blue' : detectTipo(value);
  const texto = formatValor(value);

  return (
    <div
      className={`lp lp--${tipo} lp--${size}`}
      data-testid="license-plate"
      aria-label={`Chapa ${texto}`}
    >
      <div className="lp__header">
        {tipo === 'ar' ? (
          <span className="lp__flag lp__flag--ar" aria-hidden="true">
            <span /><span /><span />
          </span>
        ) : tipo === 'br' ? (
          <span className="lp__flag lp__flag--br" aria-hidden="true">
            <span className="lp__br-diamond" />
            <span className="lp__br-circle" />
          </span>
        ) : (
          <span className="lp__flag" aria-hidden="true">
            <span className="lp__flag-red" />
            <span className="lp__flag-white" />
            <span className="lp__flag-blue" />
          </span>
        )}
        <span className="lp__country">{PAISES[tipo] || 'PARAGUAY'}</span>
        <span className="lp__seal" aria-hidden="true">
          <span className="lp__seal-inner" />
        </span>
      </div>
      <div className="lp__value">{texto}</div>
    </div>
  );
}
