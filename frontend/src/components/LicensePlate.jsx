/**
 * LicensePlate — Chapa oficial Paraguay
 *
 * Reglas automáticas según el patrón:
 *   • 3 letras + 3 números  → chapa ROJA (borde y letras rojas)
 *   • 4 letras + 3 números  → chapa AZUL (header azul, letras negras)
 *   • Otros formatos        → estilo genérico (azul, por defecto)
 *
 * Props:
 *   value:  string con la chapa (ej: "ABC 123", "AB-123-CD")
 *   size:   'sm' | 'md' | 'lg'  (default 'md')
 */
import '../styles/LicensePlate.css';

function detectTipo(txt) {
  const clean = (txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // 3 letras + 3 números (ABC123)
  if (/^[A-Z]{3}\d{3}$/.test(clean)) return 'red';
  // 4 letras + 3 números (ABCD123)
  if (/^[A-Z]{4}\d{3}$/.test(clean)) return 'blue';
  return 'blue';
}

function formatValor(txt) {
  const clean = (txt || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Insertar un espacio entre letras y números
  const m = clean.match(/^([A-Z]+)(\d+)$/);
  if (m) return `${m[1]} ${m[2]}`;
  return (txt || '').toUpperCase();
}

export default function LicensePlate({ value, size = 'md' }) {
  const tipo = detectTipo(value);
  const texto = formatValor(value);

  return (
    <div
      className={`lp lp--${tipo} lp--${size}`}
      data-testid="license-plate"
      aria-label={`Chapa ${texto}`}
    >
      <div className="lp__header">
        <span className="lp__flag" aria-hidden="true">
          <span className="lp__flag-red" />
          <span className="lp__flag-white" />
          <span className="lp__flag-blue" />
        </span>
        <span className="lp__country">PARAGUAY</span>
        <span className="lp__seal" aria-hidden="true">
          <span className="lp__seal-inner" />
        </span>
      </div>
      <div className="lp__value">{texto}</div>
    </div>
  );
}
