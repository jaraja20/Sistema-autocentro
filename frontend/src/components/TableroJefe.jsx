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
import { collection, doc, deleteDoc, getDocs, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import LicensePlate from './LicensePlate';
import SelectorRuedas, { nombresRuedas } from './SelectorRuedas';
import { generarYGuardarAnuncio, borrarAnuncio, precargarVoz } from '../lib/voz';
import '../styles/Tablero.css';

const COLUMNAS = [
  { id: 'pendiente', titulo: 'Esperando abono', desc: 'Falta el pago en caja' },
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
  const [mecanicos, setMecanicos] = useState([]);

  // Lista de mecánicos instaladores (para asignar por servicio)
  useEffect(() => {
    getDocs(collection(db, 'mecanicos'))
      .then(snap => setMecanicos(snap.docs.map(d => ({ id: d.id, ...d.data() }))))
      .catch(e => console.error('Mecánicos:', e));
  }, []);

  // En proceso + listos
  useEffect(() => {
    const q = query(collection(db, 'servicios'), where('estado', 'in', ['pendiente', 'en_proceso', 'culminado']));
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
      pendiente: ordenar(activos.filter(s => s.estado === 'pendiente'), 'timestamp_inicio'),
      en_proceso: ordenar(activos.filter(s => s.estado === 'en_proceso'), 'timestamp_inicio'),
      culminado: ordenar(activos.filter(s => s.estado === 'culminado'), 'timestamp_culminado'),
      entregado: ordenar(entregados, 'timestamp_entregado').reverse(),
    };
  }, [activos, entregados]);

  // ---------- Cambios de estado ----------
  const mover = async (servicio, destino, extra = {}) => {
    if (!servicio || servicio.estado === destino) return;
    // No se puede iniciar el trabajo (pendiente → en proceso) si no está abonado
    if (destino === 'en_proceso' && servicio.estado === 'pendiente' && !servicio.abonado) {
      alert(`El ticket #${servicio.numero} todavía no está abonado.\nVentas o caja deben marcarlo como abonado antes de iniciar el trabajo.`);
      return;
    }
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
        await updateDoc(ref, { ...extra, estado: 'en_proceso', timestamp_inicio_servicio: servicio.timestamp_inicio_servicio || new Date() });
        borrarAnuncio(servicio.id);
        mostrarAviso(`Ticket #${servicio.numero}: trabajo iniciado`);
      } else if (destino === 'pendiente') {
        await updateDoc(ref, { ...extra, estado: 'pendiente' });
        borrarAnuncio(servicio.id);
        mostrarAviso(`Ticket #${servicio.numero} volvió a "Esperando abono"`);
      }
    } catch (e) {
      console.error(e);
      alert('No se pudo actualizar el servicio');
    }
  };

  // Marca/desmarca el abono desde el tablero del jefe
  const toggleAbonado = async (servicio) => {
    try {
      await updateDoc(doc(db, 'servicios', servicio.id), { abonado: !servicio.abonado });
      mostrarAviso(!servicio.abonado ? `Ticket #${servicio.numero} marcado como abonado` : `Ticket #${servicio.numero}: abono quitado`);
    } catch (e) { console.error(e); alert('No se pudo actualizar el abono'); }
  };

  const eliminarServicio = async (servicio) => {
    if (!confirm(`¿Eliminar el ticket #${servicio.numero} de ${servicio.cliente || 's/nombre'}?\n\nEsta acción no se puede deshacer.`)) return;
    try {
      await deleteDoc(doc(db, 'servicios', servicio.id));
      borrarAnuncio(servicio.id);
      mostrarAviso(`Ticket #${servicio.numero} eliminado`);
      setSeleccionado(null);
    } catch (e) { console.error(e); alert('No se pudo eliminar el servicio'); }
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
                  {s.nota_pedido && <div className="tb-card__nota">Nota de pedido N° {s.nota_pedido}</div>}
                  <div className="tb-card__foot">
                    <span className="tb-card__seller">Vendedor: {s.operador_nombre || '—'}</span>
                    {s.proceso_realizado
                      ? <span className="tb-card__tag tb-card__tag--ok">Proceso cargado</span>
                      : s.estado !== 'entregado' && <span className="tb-card__tag">Sin detalle</span>}
                  </div>
                  {s.estado !== 'entregado' && (
                    <div className="tb-card__abono" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`tb-abono ${s.abonado ? 'tb-abono--ok' : 'tb-abono--falta'}`}
                        onClick={() => toggleAbonado(s)}
                        data-testid={`tb-abono-${s.numero}`}
                        title={s.abonado ? 'Abonado — tocar para desmarcar' : 'Marcar como abonado'}
                      >
                        {s.abonado ? '✓ Abonado' : 'Falta abono'}
                      </button>
                      {s.estado === 'pendiente' && (
                        <button
                          type="button"
                          className="tb-iniciar"
                          disabled={!s.abonado}
                          onClick={() => mover(s, 'en_proceso')}
                          data-testid={`tb-iniciar-${s.numero}`}
                          title={s.abonado ? 'Iniciar el trabajo' : 'Necesita estar abonado'}
                        >
                          Iniciar trabajo →
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      {seleccionado && (
        <DetalleServicio
          servicio={[...activos, ...entregados].find(s => s.id === seleccionado.id) || seleccionado}
          mecanicos={mecanicos}
          onClose={() => setSeleccionado(null)}
          onGuardar={guardarDetalle}
          onToggleAbonado={toggleAbonado}
          onEliminar={eliminarServicio}
          onMover={async (srv, destino, extra) => { await mover(srv, destino, extra); setSeleccionado(null); }}
        />
      )}
    </div>
  );
}

const RETIRADA_VACIA = { cantidad: 1, medida: '', aro: '', marca: '', lleva: '' };

function DetalleServicio({ servicio, mecanicos = [], onClose, onGuardar, onMover, onToggleAbonado, onEliminar }) {
  const [proceso, setProceso] = useState(servicio.proceso_realizado || '');
  const [mecanico, setMecanico] = useState(servicio.mecanico || '');
  const [ruedas, setRuedas] = useState(servicio.ruedas || []);
  const [retiradas, setRetiradas] = useState(servicio.cubiertas_retiradas || []);
  const [itemsLocal, setItemsLocal] = useState(Array.isArray(servicio.items) ? servicio.items.map(it => ({ ...it })) : []);
  // Datos de la orden (editables para corregir errores de carga)
  const [cliente, setCliente] = useState(servicio.cliente || '');
  const [telefono, setTelefono] = useState(servicio.telefono || '');
  const [chapa, setChapa] = useState(servicio.chapa || '');
  const [paisChapa, setPaisChapa] = useState(servicio.pais_chapa || 'PY');
  const [modelo, setModelo] = useState(servicio.modelo_vehiculo || '');
  const [km, setKm] = useState(servicio.km || '');
  const [notaPedido, setNotaPedido] = useState(servicio.nota_pedido || '');
  const [observaciones, setObservaciones] = useState(servicio.observaciones || '');
  const inicio = aFecha(servicio.timestamp_inicio);
  const inicioServ = aFecha(servicio.timestamp_inicio_servicio);
  const termino = aFecha(servicio.timestamp_culminado);
  const tipoOrden = servicio.tipo_orden || 'auto';
  const items = itemsLocal;
  const editable = servicio.estado !== 'entregado';

  // Mecánicos asignados a los servicios (resumen, para historial/estadísticas)
  const mecanicosItems = [...new Set(itemsLocal.map(it => (it.mecanico || '').trim()).filter(Boolean))];
  const mecanicoResumen = itemsLocal.length
    ? (mecanicosItems.length ? mecanicosItems.join(', ') : (servicio.mecanico || ''))
    : mecanico;
  const asignarMecItem = (i, valor) => setItemsLocal(itemsLocal.map((x, j) => (j === i ? { ...x, mecanico: valor } : x)));

  const campos = () => ({
    proceso_realizado: proceso,
    mecanico: mecanicoResumen,
    ruedas,
    items: itemsLocal,
    cubiertas_retiradas: retiradas.filter(r => r.medida || r.marca || r.aro),
    cliente,
    telefono,
    chapa: chapa.toUpperCase(),
    pais_chapa: paisChapa,
    modelo_vehiculo: modelo,
    km,
    nota_pedido: notaPedido,
    observaciones,
  });
  const itemsOrig = Array.isArray(servicio.items) ? servicio.items : [];
  const mecItemsOrig = [...new Set(itemsOrig.map(it => (it.mecanico || '').trim()).filter(Boolean))];
  const mecOrig = itemsOrig.length
    ? (mecItemsOrig.length ? mecItemsOrig.join(', ') : (servicio.mecanico || ''))
    : (servicio.mecanico || '');
  const original = JSON.stringify({
    proceso_realizado: servicio.proceso_realizado || '',
    mecanico: mecOrig,
    ruedas: servicio.ruedas || [],
    items: itemsOrig,
    cubiertas_retiradas: servicio.cubiertas_retiradas || [],
    cliente: servicio.cliente || '',
    telefono: servicio.telefono || '',
    chapa: servicio.chapa || '',
    pais_chapa: servicio.pais_chapa || 'PY',
    modelo_vehiculo: servicio.modelo_vehiculo || '',
    km: servicio.km || '',
    nota_pedido: servicio.nota_pedido || '',
    observaciones: servicio.observaciones || '',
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
              {servicio.estado === 'pendiente' ? 'Esperando abono'
                : servicio.estado === 'en_proceso' ? 'En proceso'
                : servicio.estado === 'culminado' ? 'Listo para retirar' : 'Entregado'}
            </span>
            <span className="tb-badge tb-badge--tipo">{tipoOrden === 'camion' ? 'Centro de camiones' : 'Autocentro'}</span>
            {servicio.estado !== 'entregado' && (
              <span className={`tb-badge ${servicio.abonado ? 'tb-badge--abonado' : 'tb-badge--falta'}`}>
                {servicio.abonado ? '✓ Abonado' : 'Falta abono'}
              </span>
            )}
            <h2>Ticket #{servicio.numero}{notaPedido ? <small> · Nota de pedido N° {notaPedido}</small> : null}</h2>
          </div>
          <button className="tb-x" onClick={onClose} aria-label="Cerrar">×</button>
        </header>

        <div className="tb-modal__grid">
          <div>
            <label htmlFor="tb-cliente">Cliente</label>
            {editable
              ? <input id="tb-cliente" className="tb-input" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nombre del cliente" />
              : <strong>{servicio.cliente}</strong>}
          </div>
          <div>
            <label htmlFor="tb-tel">Teléfono</label>
            {editable
              ? <input id="tb-tel" className="tb-input" value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="Opcional" />
              : <strong>{servicio.telefono || '—'}</strong>}
          </div>
          <div>
            <label htmlFor="tb-chapa">Chapa</label>
            {editable ? (
              <div className="tb-chapa-edit">
                <input id="tb-chapa" className="tb-input tb-input--plate" value={chapa} onChange={(e) => setChapa(e.target.value.toUpperCase())} placeholder="ABCD 123" />
                <select className="tb-input tb-input--pais" value={paisChapa} onChange={(e) => setPaisChapa(e.target.value)}>
                  <option value="PY">PY</option><option value="BR">BR</option><option value="ARG">ARG</option>
                </select>
              </div>
            ) : <LicensePlate value={servicio.chapa} pais={servicio.pais_chapa} size="sm" />}
          </div>
          <div>
            <label htmlFor="tb-nota">Nota de pedido N°</label>
            {editable
              ? <input id="tb-nota" className="tb-input" inputMode="numeric" value={notaPedido} onChange={(e) => setNotaPedido(e.target.value)} placeholder="—" />
              : <strong>{servicio.nota_pedido || '—'}</strong>}
          </div>
          <div className="tb-modal__grid-wide">
            <label htmlFor="tb-modelo">Vehículo</label>
            {editable ? (
              <div className="tb-veh-edit">
                <input id="tb-modelo" className="tb-input" value={modelo} onChange={(e) => setModelo(e.target.value)} placeholder="Modelo" />
                {tipoOrden === 'camion' && <input className="tb-input tb-input--km" inputMode="numeric" value={km} onChange={(e) => setKm(e.target.value)} placeholder="Km" />}
              </div>
            ) : <strong>{servicio.modelo_vehiculo || '—'}{servicio.km ? ` · ${servicio.km} km` : ''}</strong>}
          </div>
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
            {items.length ? (
              <strong className="tb-mec-resumen">{mecanicoResumen || 'Asignar por servicio ↓'}</strong>
            ) : editable ? (
              <select id="tb-mecanico" className="tb-input" value={mecanico} onChange={(e) => setMecanico(e.target.value)}>
                <option value="">— Elegir —</option>
                {mecanicos.map(m => <option key={m.id} value={m.nombre}>{m.nombre}</option>)}
                {mecanico && !mecanicos.some(m => m.nombre === mecanico) && <option value={mecanico}>{mecanico}</option>}
              </select>
            ) : <strong>{servicio.mecanico || '—'}</strong>}
          </div>
        </div>

        <div className="tb-modal__cols">
          <div className="tb-modal__field">
            <label>Servicios / productos</label>
            {items.length ? (
              <table className="os-items os-items--mec">
                <thead><tr><th style={{ width: 52 }}>Cód.</th><th>Descripción</th><th style={{ width: 42 }}>Cant.</th><th style={{ width: 140 }}>Mecánico</th></tr></thead>
                <tbody>
                  {items.map((it, i) => (
                    <tr key={i}>
                      <td className="os-items__code">{it.codigo || '—'}</td>
                      <td>{it.descripcion}{it.detalle ? <small className="tb-detalle"> · {it.detalle}</small> : null}</td>
                      <td>{it.cantidad}</td>
                      <td>
                        {editable ? (
                          <select className="tb-input tb-input--mec" value={it.mecanico || ''} onChange={(e) => asignarMecItem(i, e.target.value)}>
                            <option value="">—</option>
                            {mecanicos.map(m => <option key={m.id} value={m.nombre}>{m.nombre}</option>)}
                            {it.mecanico && !mecanicos.some(m => m.nombre === it.mecanico) && <option value={it.mecanico}>{it.mecanico}</option>}
                          </select>
                        ) : (it.mecanico || '—')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <strong>{servicio.servicio_nombre || '—'}</strong>}
            {editable
              ? <div className="tb-obs-edit"><label htmlFor="tb-obs">Obs. del vendedor</label><input id="tb-obs" className="tb-input" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Observaciones" /></div>
              : servicio.observaciones && <p className="tb-obs"><b>Obs. del vendedor:</b> {servicio.observaciones}</p>}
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
          <button className="tb-btn tb-btn--del" onClick={() => onEliminar(servicio)} data-testid="tb-btn-eliminar">
            Eliminar
          </button>
          {servicio.estado === 'culminado' && (
            <button className="tb-btn tb-btn--ghost" onClick={() => onMover(servicio, 'en_proceso', campos())}>
              Volver a en proceso
            </button>
          )}
          {servicio.estado === 'en_proceso' && (
            <button className="tb-btn tb-btn--ghost" onClick={() => onMover(servicio, 'pendiente', campos())}>
              Volver a esperando abono
            </button>
          )}
          {servicio.estado !== 'entregado' && (
            <button
              className={`tb-btn ${servicio.abonado ? 'tb-btn--ghost' : 'tb-btn--abono'}`}
              onClick={() => onToggleAbonado(servicio)}
              data-testid="tb-btn-abono"
            >
              {servicio.abonado ? 'Quitar abono' : 'Marcar abonado'}
            </button>
          )}
          <span className="tb-spacer" />
          <button className="tb-btn tb-btn--ghost" disabled={!cambiado} onClick={() => onGuardar(servicio, campos())}>
            Guardar cambios
          </button>
          {servicio.estado === 'pendiente' && (
            <button
              className="tb-btn tb-btn--ready"
              disabled={!servicio.abonado}
              onClick={() => onMover(servicio, 'en_proceso', campos())}
              data-testid="tb-btn-iniciar"
              title={servicio.abonado ? 'Iniciar el trabajo' : 'Necesita estar abonado'}
            >
              Iniciar trabajo
            </button>
          )}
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
