/**
 * Componente Brand — Header con logo NASSER CUBIERTAS
 * Estilo elegante blanco/rojo con líneas de precisión.
 */
export default function NasserBrand({ subtitle = 'Autocentro', variant = 'light' }) {
  const dark = variant === 'dark';
  return (
    <div className={`nasser-brand ${dark ? 'nasser-brand--dark' : ''}`}>
      <div className="nasser-brand__mark">
        <img src="/logos/nasser.png" alt="Nasser Cubiertas" />
      </div>
      <div className="nasser-brand__meta">
        <span className="nasser-brand__tag">NASSER CUBIERTAS</span>
        <span className="nasser-brand__sub">{subtitle}</span>
      </div>
    </div>
  );
}
