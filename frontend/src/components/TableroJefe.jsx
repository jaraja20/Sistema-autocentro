/**
 * Tablero del Jefe de Autocentro (estilo tablero de tareas)
 *
 *  EN PROCESO  →  LISTO PARA RETIRAR  →  ENTREGADO HOY
 *
 * - Los vendedores crean el servicio (aparece en "En proceso").
 * - El jefe abre la tarjeta, detalla el proceso realizado y la marca como lista
 *   (eso la muestra en la TV y genera la voz del anuncio en esta PC).
 * - Cuando el cliente retira el vehículo, la marca como entregada.
 * - También se pueden arrastrar las tarjetas entre columnas.
 */
import { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase/config';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import LicensePlate from './LicensePlate';
import SelectorRuedas, { nombresRuedas } from './SelectorRuedas';
import { generarYGuardarAnuncio, borrarAnuncio, precargarVoz } from '../lib/voz';
import '../styles/Tablero.css';

const COLUMNAS = [
  { id: 'en_proceso', titulo: 'En proceso', desc: 'Vehículos en el taller' },
  { id: 'culminado', titulo: 'Listo para retirar', desc: 'Se anuncia en la TV' },
  { id: 'entregado', titulo: 'Entregado hoy', desc: 'Ya retirados' },
];

const aFecha = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : null);

function hace(fecha, ahora) {
  if (!fecha) return '';
  const min = Math.max(0, Math.round((ahora - fecha) / 60000));
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return `hace ${h} h ${min % 60} min`;
}

export default function TableroJefe() {
  const [activos, setActivos] = useState([]);
  const [entregados, setEntregados] = useState([]);
  const [seleccionado, setSeleccionado] = useState(null);
  const [arrastrando, setArrastrando] = useState(null);
  const [sobreColumna, setSobreColumna] = useState(null);
  const [ahora, setAhora] = useState(new Date());
  const [aviso, setAviso] = useState('');

  // En proceso + listos
  useEffect(() => {
    const q = query(collection(db, 'servicios'), where('estado', 'in', ['en_proceso', 'culminado']));
    return onSnapshot(q, (snap) => setActivos(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      (e) => console.error('Tablero (activos):', e));
  }, []);

  // Entregados hoy
  useEffect(() => {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const q = query(collection(db, 'servicios'), where('timestamp_entregado', '>=', hoy));
    return onSnapshot(q, (snap) => setEntregados(
      snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(s => s.estado === 'entregado')
    ), (e) => console.error('Tablero (entregados):', e));
  }, []);

  // Reloj para "hace X min" + precarga de la voz en esta PC
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 30000);
    const p = setTimeout(() => precargarVoz('es'), 2000);
    return () => { clearInterval(t); clearTimeout(p); };
  }, []);

  const mostrarAviso = (txt) => {
    setAviso(txt);
    setTimeout(() => setAviso(''), 3500);
  };

  const porColumna = useMemo(() => {
    const ordenar = (lista, campo) => [...lista].sort((a, b) => (aFecha(a[campo]) || 0) - (aFecha(b[campo]) || 0));
    return {
      en_proceso: ordenar(activos.filter(s => s.estado === 'en_proceso'), 'timestamp_inicio'),
      culminado: ordenar(activos.filter(s => s.estado === 'culminado'), 'timestamp_culminado'),
      entregado: ordenar(entregados, 'timestamp_entregado').reverse(),
    };
  }, [activos, entregados]);

  // ---------- Cambios de estado ----------
  const mover = async (servicio, destino, extra = {}) => {
    if (!servicio || servicio.estado === destino) return;
    const ref = doc(db, 'servicios', servicio.id);
    try {
      if (destino === 'culminado') {
        await updateDoc(ref, { ...extra, estado: 'culminado', timestamp_culminado: new Date(), anuncios_hechos: 0 });
        mostrarAviso(`Ticket #${servicio.numero} listo: se anuncia en la TV`);
        generarYGuardarAnuncio({ ...servicio, id: servicio.id })
          .catch((e) => console.error('No se pudo generar la voz del anuncio:', e));
      } else if (destino === 'entregado') {
        await updateDoc(ref, { ...extra, estado: 'entregado', timestamp_entregado: new Date() });
        borrarAnuncio(servicio.id);
        mostrarAviso(`Ticket #${servicio.numero} entregado`);
      } else if (destino === 'en_proceso') {
        await updateDoc(ref, { ...extra, estado: 'en_proceso' });
        borrarAnuncio(servicio.id);
        mostrarAviso(`Ticket #${servicio.numero} volvió a "En proceso"`);
      }
    } catch (e) {
      console.error(e);
      alert('No se pudo actualizar el servicio');
    }
  };

  const guardarDetalle = async (servicio, campos) => {
    try {
      await updateDoc(doc(db, 'servicios', servicio.id), campos);
      mostrarAviso('Detalle guardado');
    } catch (e) { console.error(e); alert('No se pudo guardar'); }
  };

  // ---------- Arrastrar y soltar ----------
  const onDrop = (columna) => {
    const srv = [...activos, ...entregados].find(s => s.id === arrastrando);
    setArrastrando(null);
    setSobreColumna(null);
    if (srv) mover(srv, columna);
  };

  return (
    <div className="tb" data-testid="tablero-jefe">
      {aviso && <div className="tb-toast">{aviso}</div>}

      <div className="tb-board">
        {COLUMNAS.map(col => (
          <section
            key={col.id}
            className={`tb-col tb-col--${col.id}${sobreColumna === col.id ? ' is-over' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setSobreColumna(col.id); }}
            onDragLeave={() => setSobreColumna(null)}
            onDrop={() => onDrop(col.id)}
          >
            <header className="tb-col__head">
              <div>
                <h3>{col.titulo}</h3>
                <p>{col.desc}</p>
              </div>
              <span className="tb-col__count">{porColumna[col.id].length}</span>
            </header>

            <div className="tb-col__list">
              {porColumna[col.id].length === 0 && <div className="tb-empty">Sin servicios</div>}
              {porColumna[col.id].map(s => (
                <article
                  key={s.id}
                  className={`tb-card tb-card--${s.estado}`}
                  draggable
                  onDragStart={() => setArrastrando(s.id)}
                  onDragEnd={() => { setArrastrando(null); setSobreColumna(null); }}
                  onClick={() => setSeleccionado(s)}
                  data-testid={`tb-card-${s.numero}`}
                >
                  <div className="tb-card__top">
                    <span className="tb-card__num">#{s.numero}</span>
                    <span className="tb-card__time">
                      {s.estado === 'en_proceso' && hace(aFecha(s.timestamp_inicio), ahora)}
                      {s.estado === 'culminado' && `listo ${hace(aFecha(s.timestamp_culminado), ahora)}`}
                      {s.estado === 'entregado' && aFecha(s.timestamp_entregado)?.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="tb-card__client">{s.cliente}</div>
                  <div className="tb-card__row">
                    <LicensePlate value={s.chapa} pais={s.pais_chapa} size="sm" />
                    {s.tipo_orden === 'camion' && <span className="tb-card__truck">Camión</span>}
                    <span className="tb-card__srv">{s.servicio_nombre}</span>
                  </div>
                  <div className="tb-card__foot">
                    <span className="tb-card__seller">Vendedor: {s.operador_nombre || '—'}</span>
                    {s.proceso_realizado
                      ? <span className="tb-card__tag tb-card__tag--ok">Proceso cargado</span>
                      : s.estado !== 'entregado' && <span className="tb-card__tag">Sin detalle</span>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      {seleccionado && (
        <DetalleServicio
          servicio={[...activos, ...entregados].find(s => s.id === seleccionado.id) || seleccionado}
          onClose={() => setSeleccionado(null)}
          onGuardar={guardarDetalle}
          onMover={async (srv, destino, extra) => { await mover(srv, destino, extra); setSeleccionado(null); }}
        />
      )}
    </div>
  );
}

const RETIRADA_VACIA = { cantidad: 1, medida: '', aro: '', marca: '', lleva: '' };

function DetalleServicio({ servicio, onClose, onGuardar, onMover }) {
  const [proceso, setProceso] = useState(servicio.proceso_realizado || '');
  const [mecanico, setMecanico] = useState(servicio.mecanico || '');
  const [ruedas, setRuedas] = useState(servicio.ruedas || []);
  const [retiradas, setRetiradas] = useState(servicio.cubiertas_retiradas || []);
  const inicio = aFecha(servicio.timestamp_inicio);
  const inicioServ = aFecha(servicio.timestamp_inicio_servicio);
  const termino = aFecha(servicio.timestamp_culminado);
  const tipoOrden = servicio.tipo_orden || 'auto';
  const items = Array.isArray(servicio.items) ? servicio.items : [];

  const campos = () => ({
    proceso_realizado: proceso,
    mecanico,
    ruedas,
    cubiertas_retiradas: retiradas.filter(r => r.medida || r.marca || r.aro),
  });
  const original = JSON.stringify({
    proceso_realizado: servicio.proceso_realizado || '',
    mecanico: servicio.mecanico || '',
    ruedas: servicio.ruedas || [],
    cubiertas_retiradas: servicio.cubiertas_retiradas || [],
  });
  const cambiado = JSON.stringify(campos()) !== original;

  const editarRetirada = (i, campo, valor) =>
    setRetiradas(retiradas.map((r, j) => (j === i ? { ...r, [campo]: valor } : r)));

  const hora = (f) => (f ? f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '—');

  const marcarListo = () => {
    if (!proceso.trim() && !confirm('No detallaste el proceso realizado. ¿Marcar como listo igual?')) return;
    onMover(servicio, 'culminado', campos());
  };

  return (
    <div className="tb-modal" onClick={onClose}>
      <div className="tb-modal__box tb-modal__box--wide" onClick={(e) => e.stopPropagation()} data-testid="tb-detalle">
        <header className="tb-modal__head">
          <div>
            <span className={`tb-badge tb-badge--${servicio.estado}`}>
              {servicio.estado === 'en_proceso' ? 'En proceso' : servicio.estado === 'culminado' ? 'Listo para retirar' : 'Entregado'}
            </span>
            <span className="tb-badge tb-badge--tipo">{tipoOrden === 'camion' ? 'Centro de camiones' : 'Autocentro'}</span>
            <h2>Ticket #{servicio.numero}{servicio.nota_pedido ? <small> · Nota/Pedido {servicio.nota_pedido}</small> : null}</h2>
          </div>
          <button className="tb-x" onClick={onClose} aria-label="Cerrar">×</button>
        </header>

        <div className="tb-modal__grid">
          <div><label>Cliente</label><strong>{servicio.cliente}</strong></div>
          <div><label>Teléfono</label><strong>{servicio.telefono || '—'}</strong></div>
          <div><label>Chapa</label><LicensePlate value={servicio.chapa} pais={servicio.pais_chapa} size="sm" /></div>
          <div><label>Vehículo</label><strong>{servicio.modelo_vehiculo || '—'}{servicio.km ? ` · ${servicio.km} km` : ''}</strong></div>
          <div><label>Vendedor</label><strong>{servicio.operador_nombre || '—'}</strong></div>
          <div><label>Hora de venta</label><strong>{inicio ? inicio.toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</strong></div>
          <div>
            <label>Inicio de servicio</label>
            {inicioServ ? <strong>{hora(inicioServ)}</strong> : servicio.estado === 'en_proceso'
              ? <button className="tb-mini" onClick={() => onGuardar(servicio, { timestamp_inicio_servicio: new Date() })}>Registrar ahora</button>
              : <strong>—</strong>}
          </div>
          <div><label>Término de servicio</label><strong>{hora(termino)}</strong></div>
          <div>
            <label htmlFor="tb-mecanico">Mecánico instalador</label>
            <input id="tb-mecanico" className="tb-input" value={mecanico} onChange={(e) => setMecanico(e.target.value)} placeholder="Nombre" />
          </div>
        </div>

        <div className="tb-modal__cols">
          <div className="tb-modal__field">
            <label>Servicios / productos</label>
            {items.length ? (
              <table className="os-items">
                <thead><tr><th style={{ width: 60 }}>Cód.</th><th>Descripción</th><th style={{ width: 50 }}>Cant.</th></tr></thead>
                <tbody>
                  {items.map((it, i) => (
                    <tr key={i}><td className="os-items__code">{it.codigo || '—'}</td><td>{it.descripcion}{it.detalle ? <small className="tb-detalle"> · {it.detalle}</small> : null}</td><td>{it.cantidad}</td></tr>
                  ))}
                </tbody>
              </table>
            ) : <strong>{servicio.servicio_nombre || '—'}</strong>}
            {servicio.observaciones && <p className="tb-obs"><b>Obs. del vendedor:</b> {servicio.observaciones}</p>}
          </div>
          <div className="tb-modal__field">
            <label>Ruedas a trabajar {ruedas.length ? `(${nombresRuedas(tipoOrden, ruedas).length})` : ''}</label>
            <SelectorRuedas tipoOrden={tipoOrden} value={ruedas} onChange={setRuedas} />
          </div>
        </div>

        <div className="tb-modal__field">
          <label>Cubiertas usadas retiradas</label>
          <table className="os-retiradas">
            <thead>
              <tr><th style={{ width: 60 }}>Cant.</th><th>Medida</th><th style={{ width: 70 }}>Aro</th><th>Marca</th><th style={{ width: 120 }}>Se las lleva</th><th style={{ width: 34 }} /></tr>
            </thead>
            <tbody>
              {retiradas.map((r, i) => (
                <tr key={i}>
                  <td><input type="number" min="1" value={r.cantidad} onChange={(e) => editarRetirada(i, 'cantidad', Math.max(1, parseInt(e.target.value, 10) || 1))} /></td>
                  <td><input value={r.medida} placeholder="Ej: 205/55" onChange={(e) => editarRetirada(i, 'medida', e.target.value)} /></td>
                  <td><input value={r.aro} placeholder="16" onChange={(e) => editarRetirada(i, 'aro', e.target.value)} /></td>
                  <td><input value={r.marca} placeholder="Marca" onChange={(e) => editarRetirada(i, 'marca', e.target.value)} /></td>
                  <td>
                    <select value={r.lleva} onChange={(e) => editarRetirada(i, 'lleva', e.target.value)}>
                      <option value="">—</option><option value="si">Sí</option><option value="no">No</option>
                    </select>
                  </td>
                  <td><button type="button" className="os-items__del" onClick={() => setRetiradas(retiradas.filter((_, j) => j !== i))}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="os-add" onClick={() => setRetiradas([...retiradas, { ...RETIRADA_VACIA }])}>+ Agregar cubierta retirada</button>
        </div>

        <div className="tb-modal__field">
          <label htmlFor="tb-proceso">Proceso realizado</label>
          <textarea
            id="tb-proceso"
            rows={4}
            placeholder="Ej: Cambio de 4 cubiertas, alineación y balanceo. Se revisaron frenos (pastillas al 40%)."
            value={proceso}
            onChange={(e) => setProceso(e.target.value)}
            data-testid="tb-input-proceso"
          />
        </div>

        <footer className="tb-modal__actions">
          {servicio.estado === 'culminado' && (
            <button className="tb-btn tb-btn--ghost" onClick={() => onMover(servicio, 'en_proceso', campos())}>
              Volver a en proceso
            </button>
          )}
          <span className="tb-spacer" />
          <button className="tb-btn tb-btn--ghost" disabled={!cambiado} onClick={() => onGuardar(servicio, campos())}>
            Guardar detalle
          </button>
          {servicio.estado === 'en_proceso' && (
            <button className="tb-btn tb-btn--ready" onClick={marcarListo} data-testid="tb-btn-listo">
              Marcar como listo
            </button>
          )}
          {servicio.estado === 'culminado' && (
            <button className="tb-btn tb-btn--deliver" onClick={() => onMover(servicio, 'entregado', campos())} data-testid="tb-btn-entregado">
              Marcar como entregado
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
