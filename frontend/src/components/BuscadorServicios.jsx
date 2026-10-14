/**
 * Buscador de servicios/productos por nombre o código, con lista desplegable
 * en el mismo campo. Cada selección se agrega como un ítem de la orden.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { buscarEnCatalogo } from '../lib/catalogo';
import '../styles/OrdenServicio.css';

export default function BuscadorServicios({ catalogo, tipoOrden, items, onChange }) {
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(0);
  const [resaltado, setResaltado] = useState(null);
  const inputRef = useRef(null);
  const ref = useRef(null);

  const resultados = useMemo(
    () => buscarEnCatalogo(catalogo, tipoOrden, texto).slice(0, 14),
    [catalogo, tipoOrden, texto]
  );
  // Solo ítems del catálogo (cada servicio con su código oficial; sin ítems libres)
  const opciones = resultados;

  useEffect(() => { setActivo(0); }, [texto, tipoOrden]);
  useEffect(() => {
    if (resaltado === null) return;
    const t = setTimeout(() => setResaltado(null), 1600);
    return () => clearTimeout(t);
  }, [resaltado, items]);

  useEffect(() => {
    const cerrar = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false); };
    document.addEventListener('mousedown', cerrar);
    return () => document.removeEventListener('mousedown', cerrar);
  }, []);

  const agregar = (op) => {
    if (!op) return;
    // Productos sin código fijo (ej: cubiertas): el código depende de marca, medida, aro…
    // y lo carga el vendedor tras verificarlo en el sistema. Cada uno va en su propia línea.
    if (!op.codigo) {
      onChange([...items, {
        codigo: '', descripcion: op.nombre, detalle: '', cantidad: 1,
        servicio_tipo_id: op.id || '', codigo_manual: true,
      }]);
      setTexto('');
      setAbierto(false);
      setResaltado(items.length);
      setTimeout(() => {
        const inputs = document.querySelectorAll('.os-items__code-input');
        inputs[inputs.length - 1]?.focus();
      }, 50);
      return;
    }
    const clave = (op.codigo || '') + '|' + op.nombre;
    const existe = items.find(i => (i.codigo || '') + '|' + i.descripcion === clave);
    if (existe) {
      onChange(items.map(i => (i === existe ? { ...i, cantidad: (Number(i.cantidad) || 1) + 1 } : i)));
      setResaltado(items.indexOf(existe));
    } else {
      onChange([...items, { codigo: op.codigo || '', descripcion: op.nombre, cantidad: 1, servicio_tipo_id: op.id || '' }]);
      setResaltado(items.length);
    }
    setTexto('');
    setAbierto(false);
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAbierto(true); setActivo(i => Math.min(i + 1, opciones.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (abierto && opciones[activo]) agregar(opciones[activo]); }
    else if (e.key === 'Escape') setAbierto(false);
  };

  const cambiarCantidad = (idx, valor) => {
    const n = Math.max(1, parseInt(valor, 10) || 1);
    onChange(items.map((it, i) => (i === idx ? { ...it, cantidad: n } : it)));
  };
  const quitar = (idx) => onChange(items.filter((_, i) => i !== idx));
  const editar = (idx, campo, valor) => onChange(items.map((it, i) => (i === idx ? { ...it, [campo]: valor } : it)));

  return (
    <div className="os-buscador">
      <div className="os-combo" ref={ref}>
        <svg className="os-combo__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="text"
          value={texto}
          placeholder="Buscar por nombre o código (ej: 0699 o alineación)…"
          onChange={(e) => { setTexto(e.target.value); setAbierto(true); }}
          onFocus={() => setAbierto(true)}
          onClick={() => setAbierto(true)}
          ref={inputRef}
          onKeyDown={onKey}
          data-testid="input-buscar-servicio"
        />
        {abierto && (
          <div className="os-combo__list" role="listbox">
            {opciones.length === 0 && <div className="os-combo__empty">Sin resultados. Si falta un servicio, se agrega con su código desde Admin → Servicios.</div>}
            {opciones.map((op, i) => (
              <button
                type="button"
                key={(op.id || op.codigo || '') + op.nombre + (op.libre ? '-libre' : '')}
                className={`os-combo__opt${i === activo ? ' is-active' : ''}${op.libre ? ' is-libre' : ''}`}
                onMouseEnter={() => setActivo(i)}
                onMouseDown={(e) => { e.preventDefault(); agregar(op); }}
              >
                <span className="os-combo__code">{op.libre ? '+' : (op.codigo || '—')}</span>
                <span className="os-combo__name">{op.libre ? `Agregar "${op.nombre}"` : op.nombre}</span>
                {!op.codigo && <span className="os-combo__hint">código manual</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <table className="os-items">
        <thead>
          <tr><th style={{ width: 110 }}>Cód.</th><th>Descripción</th><th style={{ width: 80 }}>Cant.</th><th style={{ width: 36 }} /></tr>
        </thead>
        <tbody>
          {items.length === 0 && (
            <tr><td colSpan={4} className="os-items__empty">Todavía no agregaste servicios ni productos</td></tr>
          )}
          {items.map((it, i) => (
            <tr key={i} className={i === resaltado ? 'is-new' : ''}>
              <td className="os-items__code">
                {it.codigo_manual ? (
                  <input
                    className={`os-items__code-input${it.codigo ? '' : ' is-empty'}`}
                    value={it.codigo}
                    placeholder="Código"
                    onChange={(e) => editar(i, 'codigo', e.target.value.replace(/\s/g, ''))}
                    title="Código del producto según el sistema (marca, medida, aro)"
                  />
                ) : (it.codigo || '—')}
              </td>
              <td>
                {it.descripcion}
                {it.codigo_manual && (
                  <input
                    className="os-items__detalle"
                    value={it.detalle || ''}
                    placeholder="Marca / medida / aro (ej: Bridgestone 205/55 R16)"
                    onChange={(e) => editar(i, 'detalle', e.target.value)}
                  />
                )}
              </td>
              <td>
                <input type="number" min="1" value={it.cantidad} onChange={(e) => cambiarCantidad(i, e.target.value)} className="os-items__qty" />
              </td>
              <td>
                <button type="button" className="os-items__del" onClick={() => quitar(i)} aria-label="Quitar">×</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
