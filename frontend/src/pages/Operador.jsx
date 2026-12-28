import { useState, useEffect, useRef } from 'react';
import { db } from '../firebase/config';
import { collection, addDoc, getDoc, getDocs, query, where, orderBy, limit, onSnapshot, doc, updateDoc, deleteDoc, runTransaction } from 'firebase/firestore';
import { borrarAnuncio } from '../lib/voz';

// Documento contador para asignar el N° de ticket de forma atómica.
// Vive dentro de "servicios" (por eso no necesita reglas nuevas) y es
// invisible para las demás consultas porque no tiene estado ni timestamp.
const CONTADOR_ID = '_contador_tickets';
import Ticket from './Ticket';
import LicensePlate, { esChapaBrasil } from '../components/LicensePlate';
import BuscadorServicios from '../components/BuscadorServicios';
import SelectorRuedas from '../components/SelectorRuedas';
import { CATALOGO_ORDENES, resumenItems } from '../lib/catalogo';
import '../styles/Operador.css';

export default function Operador() {
  const [operadores, setOperadores] = useState([]);
  const [serviciosTipos, setServiciosTipos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [numero, setNumero] = useState(1);
  const [mostrarTicket, setMostrarTicket] = useState(false);
  const [ticketActual, setTicketActual] = useState(null);
  const [historialTickets, setHistorialTickets] = useState([]);
  const [editandoId, setEditandoId] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const maxConocidoRef = useRef(0);

  const FORM_VACIO = {
    operador_id: '', operador_nombre: '', operador_cedula: '',
    tipo_orden: 'auto', nota_pedido: '', prisma: '',
    cliente: '', cliente_cedula: '', telefono: '',
    modelo_vehiculo: '', tipo_vehiculo: 'auto', km: '',
    chapa: '', pais_chapa: 'PY', observaciones: '',
  };
  const [formData, setFormData] = useState(FORM_VACIO);
  const [items, setItems] = useState([]);
  const [ruedas, setRuedas] = useState([]);
  const [paisManual, setPaisManual] = useState(false);

  const [filtroOperador, setFiltroOperador] = useState('');
  const [mostrarDropOperador, setMostrarDropOperador] = useState(false);
  const refDropOperador = useRef(null);

  // Panel de servicios activos: buscador + secciones plegables por estado
  const [busqueda, setBusqueda] = useState('');
  const [colapsados, setColapsados] = useState({});

  useEffect(() => {
    cargarOperadores();
    cargarServicios();
    cargarNumeroSiguiente();
    const unsub = escucharServicios();
    return () => unsub && unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handler = (e) => {
      if (refDropOperador.current && !refDropOperador.current.contains(e.target)) {
        setMostrarDropOperador(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const cargarOperadores = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'operadores'));
      const lista = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setOperadores(lista);
    } catch (error) { console.error('Error cargando operadores:', error); }
  };

  const cargarServicios = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'servicios_tipos'));
      const lista = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setServiciosTipos(lista);
    } catch (error) { console.error('Error cargando servicios:', error); }
  };

  const cargarNumeroSiguiente = async () => {
    try {
      // Antes se leía TODA la colección (cientos de tickets por cada carga de página)
      // y eso agotaba la cuota diaria gratuita de Firestore. Ahora: 1 sola lectura.
      const c = await getDoc(doc(db, 'servicios', CONTADOR_ID));
      let maxNumero = (c.exists() && typeof c.data().ultimo === 'number') ? c.data().ultimo : null;
      if (maxNumero === null) {
        // Sin contador (base nueva): tomar solo el ticket con el N° más alto
        const ult = await getDocs(query(collection(db, 'servicios'), orderBy('numero', 'desc'), limit(1)));
        maxNumero = ult.empty ? 0 : (ult.docs[0].data().numero || 0);
      }
      maxConocidoRef.current = Math.max(maxConocidoRef.current, maxNumero);
      setNumero(maxNumero + 1);
    } catch (error) { console.error('Error:', error); }
  };

  // Vista previa en vivo del próximo número (se actualiza entre todas las PC)
  useEffect(() => {
    return onSnapshot(doc(db, 'servicios', CONTADOR_ID), (snap) => {
      if (snap.exists() && typeof snap.data().ultimo === 'number') {
        setNumero(snap.data().ultimo + 1);
        maxConocidoRef.current = Math.max(maxConocidoRef.current, snap.data().ultimo);
      }
    }, (e) => console.error('Contador:', e));
  }, []);

  // Asigna el próximo N° de forma atómica: aunque varias PC guarden a la vez,
  // cada ticket recibe un número único.
  const siguienteNumero = async () => {
    const ref = doc(db, 'servicios', CONTADOR_ID);
    return runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      const base = (s.exists() && typeof s.data().ultimo === 'number')
        ? s.data().ultimo
        : maxConocidoRef.current;
      const n = base + 1;
      tx.set(ref, { ultimo: n, _contador: true }, { merge: true });
      return n;
    });
  };

  const escucharServicios = () => {
    const q = query(collection(db, 'servicios'), where('estado', '!=', 'entregado'));
    return onSnapshot(q, (snapshot) => {
      const lista = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setServicios(lista);
    });
  };

  const seleccionarOperador = (op) => {
    setFormData({ ...formData, operador_id: op.id, operador_nombre: op.nombre, operador_cedula: op.cedula });
    setMostrarDropOperador(false);
    setFiltroOperador(op.nombre);
  };

  // Catálogo: el de Firebase; si todavía no tiene códigos cargados, se usa el de las órdenes en papel
  const catalogo = serviciosTipos.some(s => s.codigo) ? serviciosTipos : [...serviciosTipos, ...CATALOGO_ORDENES];

  const cambiarChapa = (valor) => {
    const chapa = valor.toUpperCase();
    const datos = { ...formData, chapa };
    if (!paisManual) datos.pais_chapa = esChapaBrasil(chapa) ? 'BR' : 'PY';
    setFormData(datos);
  };

  const cambiarTipoOrden = (tipo) => {
    if (tipo === formData.tipo_orden) return;
    if ((items.length || ruedas.length) && !confirm('Cambiar el tipo de orden borra los servicios y ruedas cargados. ¿Continuar?')) return;
    setItems([]);
    setRuedas([]);
    setFormData({ ...formData, tipo_orden: tipo });
  };

  const operadoresFiltrados = operadores.filter(op =>
    op.nombre.toLowerCase().includes(filtroOperador.toLowerCase()) || op.cedula.includes(filtroOperador)
  );

  const guardarServicio = async (e) => {
    e.preventDefault();
    if (guardando) return; // evita doble clic / doble ticket
    if (!formData.operador_id || !formData.cliente.trim() || !formData.chapa.trim()) {
      alert('Completá vendedor, cliente y chapa');
      return;
    }
    if (items.length === 0) {
      alert('Agregá al menos un servicio o producto');
      return;
    }
    const sinCodigo = items.filter(it => it.codigo_manual && !String(it.codigo || '').trim());
    if (sinCodigo.length) {
      alert(`Falta el código de: ${sinCodigo.map(it => it.descripcion).join(', ')}.\nVerificalo en el sistema y cargalo antes de generar el ticket.`);
      return;
    }
    // Aviso de posible duplicado: ya hay un ticket ACTIVO con la misma
    // nota de pedido o la misma chapa (evita cargar dos veces el mismo vehículo)
    if (!editandoId) {
      const notaNorm = formData.nota_pedido.trim();
      const chapaNorm = formData.chapa.trim().toUpperCase();
      const dup = servicios.find(s =>
        (notaNorm && String(s.nota_pedido || '').trim() === notaNorm) ||
        (chapaNorm && String(s.chapa || '').trim().toUpperCase() === chapaNorm)
      );
      if (dup) {
        const motivo = notaNorm && String(dup.nota_pedido || '').trim() === notaNorm
          ? `la misma nota de pedido N° ${notaNorm}`
          : `la misma chapa ${chapaNorm}`;
        const ok = confirm(`Ya hay un ticket activo (#${dup.numero} · ${dup.cliente || 's/nombre'}) con ${motivo}.\n\n¿Generar otro ticket igual de todas formas?`);
        if (!ok) return;
      }
    }
    // Datos editables de la orden (comunes a crear y editar)
    const datosOrden = {
      operador_id: formData.operador_id,
      operador_nombre: formData.operador_nombre,
      operador_cedula: formData.operador_cedula,
      cliente: formData.cliente,
      cliente_cedula: formData.cliente_cedula,
      chapa: formData.chapa,
      pais_chapa: formData.pais_chapa,
      tipo_orden: formData.tipo_orden,
      nota_pedido: formData.nota_pedido,
      prisma: formData.prisma,
      telefono: formData.telefono,
      modelo_vehiculo: formData.modelo_vehiculo,
      tipo_vehiculo: formData.tipo_orden === 'auto' ? formData.tipo_vehiculo : 'camion',
      km: formData.tipo_orden === 'camion' ? formData.km : '',
      items,
      ruedas,
      observaciones: formData.observaciones,
      servicio_tipo_id: items[0]?.servicio_tipo_id || '',
      servicio_nombre: resumenItems(items),
    };

    setGuardando(true);
    try {
      // ---- EDICIÓN de una orden ya generada ----
      if (editandoId) {
        await updateDoc(doc(db, 'servicios', editandoId), datosOrden);
        setEditandoId(null);
        limpiarFormulario();
        alert('Orden actualizada correctamente');
        return;
      }

      // ---- NUEVA orden: nace "pendiente" (esperando abono de caja) ----
      // El N° se asigna atómicamente: único aunque varias PC guarden a la vez.
      const numeroAsignado = await siguienteNumero();
      const servicioData = {
        numero: numeroAsignado,
        ...datosOrden,
        estado: 'pendiente',
        abonado: false,
        timestamp_inicio: new Date(),
        anuncios_hechos: 0,
        marca_agua: 'NASSER CUBIERTAS'
      };
      const docRef = await addDoc(collection(db, 'servicios'), servicioData);
      const nuevoTicket = { id: docRef.id, ...servicioData };
      setHistorialTickets([nuevoTicket, ...historialTickets]);
      setTicketActual(nuevoTicket);
      setMostrarTicket(true);
      limpiarFormulario();
    } catch (error) {
      console.error('Error:', error);
      alert(error?.code === 'resource-exhausted'
        ? 'No se pudo guardar: se agotó la cuota diaria gratuita de Firebase.\nAvisá a sistemas.'
        : error?.code === 'unavailable'
          ? 'No se pudo guardar: sin conexión con el servidor. Revisá internet y probá de nuevo.'
          : `Error al guardar servicio (${error?.code || error?.message || 'desconocido'})`);
    } finally {
      setGuardando(false);
    }
  };

  // Deja el formulario listo para la siguiente carga (manteniendo vendedor y tipo de orden)
  const limpiarFormulario = () => {
    setFormData({
      ...FORM_VACIO,
      operador_id: formData.operador_id, operador_nombre: formData.operador_nombre,
      operador_cedula: formData.operador_cedula, tipo_orden: formData.tipo_orden,
    });
    setFiltroOperador(formData.operador_nombre || '');
    setItems([]);
    setRuedas([]);
    setPaisManual(false);
  };

  // Carga una orden existente dentro del formulario para corregirla
  const editarServicio = (srv) => {
    if (srv.estado === 'entregado') { alert('No se puede editar una orden ya entregada'); return; }
    setEditandoId(srv.id);
    setFormData({
      operador_id: srv.operador_id || '', operador_nombre: srv.operador_nombre || '', operador_cedula: srv.operador_cedula || '',
      tipo_orden: srv.tipo_orden || 'auto', nota_pedido: srv.nota_pedido || '', prisma: srv.prisma || '',
      cliente: srv.cliente || '', cliente_cedula: srv.cliente_cedula || '', telefono: srv.telefono || '',
      modelo_vehiculo: srv.modelo_vehiculo || '', tipo_vehiculo: srv.tipo_vehiculo || 'auto', km: srv.km || '',
      chapa: srv.chapa || '', pais_chapa: srv.pais_chapa || 'PY', observaciones: srv.observaciones || '',
    });
    setFiltroOperador(srv.operador_nombre || '');
    setItems(Array.isArray(srv.items) ? srv.items : []);
    setRuedas(Array.isArray(srv.ruedas) ? srv.ruedas : []);
    setPaisManual(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelarEdicion = () => { setEditandoId(null); limpiarFormulario(); };

  // Marca/desmarca el abono (caja selló el ticket → ventas lo habilita)
  const toggleAbonado = async (srv) => {
    try {
      await updateDoc(doc(db, 'servicios', srv.id), { abonado: !srv.abonado });
    } catch (e) { console.error(e); alert('No se pudo actualizar el abono'); }
  };

  // Elimina un servicio cargado por error (acción irreversible)
  const eliminarServicio = async (srv) => {
    if (!confirm(`¿Eliminar el ticket #${srv.numero} de ${srv.cliente || 's/nombre'}?\n\nEsta acción no se puede deshacer.`)) return;
    try {
      await deleteDoc(doc(db, 'servicios', srv.id));
      borrarAnuncio(srv.id);
      if (editandoId === srv.id) cancelarEdicion();
      setHistorialTickets(h => h.filter(t => t.id !== srv.id));
      if (mostrarTicket && ticketActual?.id === srv.id) setMostrarTicket(false);
    } catch (e) { console.error(e); alert('No se pudo eliminar el servicio'); }
  };

  const reabrirTicket = (ticket) => { setTicketActual(ticket); setMostrarTicket(true); };

  const estadoLabel = { pendiente: 'Esperando abono', en_proceso: 'En proceso', culminado: 'Listo', entregado: 'Entregado' };
  const contadorPendientes = servicios.filter(s => s.estado === 'pendiente').length;
  const contadorEnProceso = servicios.filter(s => s.estado === 'en_proceso').length;
  const contadorListos = servicios.filter(s => s.estado === 'culminado').length;
  const fechaHoy = new Date().toLocaleDateString('es-PY', { weekday: 'long', day: 'numeric', month: 'long' });
  const numeroMostrado = editandoId ? (servicios.find(s => s.id === editandoId)?.numero ?? '—') : numero;

  // ----- Panel de servicios activos: búsqueda + secciones plegables -----
  const GRUPOS = [
    { estado: 'pendiente', label: 'Esperando abono' },
    { estado: 'en_proceso', label: 'En proceso' },
    { estado: 'culminado', label: 'Listos' },
    // Respaldo: cualquier ticket con un estado distinto a los de arriba
    // se muestra igual acá, para que ninguno quede oculto.
    { estado: 'otros', label: 'Otros' },
  ];
  const q = busqueda.trim().toLowerCase();
  const coincide = (s) => !q || [s.cliente, s.chapa, s.nota_pedido, s.servicio_nombre, s.operador_nombre, s.numero]
    .some(v => String(v ?? '').toLowerCase().includes(q));
  const serviciosFiltrados = servicios.filter(coincide);
  const porEstado = (estado) => serviciosFiltrados
    .filter(s => estado === 'otros'
      ? !['pendiente', 'en_proceso', 'culminado'].includes(s.estado)
      : s.estado === estado)
    .sort((a, b) => a.numero - b.numero);
  const toggleGrupo = (estado) => setColapsados(c => ({ ...c, [estado]: !c[estado] }));

  // Tarjeta compacta de un servicio (densa, el abono siempre visible)
  const renderTarjeta = (srv) => (
    <div
      key={srv.id}
      className={`op-srv op-srv--${srv.estado}${srv.abonado ? ' is-abonado' : ''}`}
      data-testid={`srv-${srv.numero}`}
      onClick={() => reabrirTicket(srv)}
      role="button"
      tabIndex={0}
      title="Ver ticket"
    >
      <div className="op-srv__num">
        <span className="op-srv__hash">#</span>
        {srv.numero}
      </div>
      <div className="op-srv__body">
        <div className="op-srv__client">
          <strong title={srv.cliente}>{srv.cliente}</strong>
          <LicensePlate value={srv.chapa} pais={srv.pais_chapa} size="sm" />
        </div>
        <div className="op-srv__meta">
          {srv.nota_pedido && <><span className="op-srv__nota">Nota {srv.nota_pedido}</span><span className="op-srv__dot">·</span></>}
          <span>{srv.servicio_nombre}</span>
          <span className="op-srv__dot">·</span>
          <span>{srv.operador_nombre}</span>
        </div>
      </div>
      <div className="op-srv__actions" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={`op-abono ${srv.abonado ? 'op-abono--ok' : 'op-abono--falta'}`}
          onClick={() => toggleAbonado(srv)}
          data-testid={`btn-abono-${srv.numero}`}
          title={srv.abonado ? 'Abonado — tocar para desmarcar' : 'Marcar como abonado (caja selló el ticket)'}
        >
          {srv.abonado ? '✓ Abonado' : 'Falta abono'}
        </button>
        <div className="op-srv__icons">
          {srv.estado !== 'entregado' && (
            <button type="button" className="op-icon-btn op-icon-btn--edit" onClick={() => editarServicio(srv)} data-testid={`btn-editar-${srv.numero}`} title="Editar orden">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            </button>
          )}
          <button type="button" className="op-icon-btn op-icon-btn--del" onClick={() => eliminarServicio(srv)} data-testid={`btn-eliminar-${srv.numero}`} title="Eliminar ticket">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="op-page">
      {/* HEADER — barra de app limpia (estilo iOS, identidad Nasser) */}
      <header className="op-header" data-testid="operador-header">
        <div className="op-header__inner">
          <div className="op-brand">
            <img src="/logos/nasser-logo.png" alt="Nasser Cubiertas" className="op-brand__logo" />
            <span className="op-brand__divider" aria-hidden="true" />
            <div className="op-brand__meta">
              <span className="op-brand__title">Panel de Vendedor</span>
              <span className="op-brand__sub">Autocentro<span className="op-brand__date"> · {fechaHoy}</span></span>
            </div>
          </div>

          <div className="op-header__center" data-testid="metricas">
            <div className="op-metric op-metric--wait">
              <span className="op-metric__dot" />
              <span className="op-metric__num">{contadorPendientes}</span>
              <span className="op-metric__lbl">Esperando abono</span>
            </div>
            <div className="op-metric op-metric--proc">
              <span className="op-metric__dot" />
              <span className="op-metric__num">{contadorEnProceso}</span>
              <span className="op-metric__lbl">En proceso</span>
            </div>
            <div className="op-metric op-metric--ready">
              <span className="op-metric__dot" />
              <span className="op-metric__num">{contadorListos}</span>
              <span className="op-metric__lbl">Listos</span>
            </div>
          </div>

          <div className="op-header__actions">
            <a href="/admin" className="op-link" data-testid="link-admin">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" /></svg>
              <span className="op-link__txt">Admin</span>
            </a>
            <a href="/pantalla?auto=true" target="_blank" rel="noreferrer" className="op-link op-link--primary" data-testid="link-pantalla">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>
              <span className="op-link__txt">Pantalla TV</span>
            </a>
          </div>
        </div>
      </header>

      {/* MAIN */}
      <main className="op-main">
        {/* Columna izquierda: formulario + historial */}
        <section className="op-col op-col--form">
          <form className="op-card op-form" onSubmit={guardarServicio}>
            <div className="op-form__head">
              <div>
                <h2>{editandoId ? 'Editar orden' : 'Nuevo servicio'}</h2>
                <p>{editandoId ? 'Corregí los datos y guardá los cambios' : 'Registrá cliente, vehículo y servicio para generar ticket'}</p>
              </div>
              <div className={`op-ticket-preview${editandoId ? ' op-ticket-preview--edit' : ''}`}>
                <span className="op-ticket-preview__lbl">{editandoId ? 'Editando #' : 'Ticket #'}</span>
                <span className="op-ticket-preview__num" data-testid="numero-ticket-preview">{numeroMostrado}</span>
              </div>
            </div>

            {editandoId && (
              <div className="op-edit-banner" data-testid="edit-banner">
                <span>Estás editando una orden ya generada.</span>
                <button type="button" onClick={cancelarEdicion}>Cancelar edición</button>
              </div>
            )}

            <div className="os-tipo" data-testid="tipo-orden">
              <button type="button" className={formData.tipo_orden === 'auto' ? 'is-active' : ''} onClick={() => cambiarTipoOrden('auto')}>
                Autocentro
              </button>
              <button type="button" className={formData.tipo_orden === 'camion' ? 'is-active' : ''} onClick={() => cambiarTipoOrden('camion')}>
                Centro de camiones
              </button>
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Vendedor</span>

              <div className="op-input-group" ref={refDropOperador}>
                <label>Nombre del vendedor {editandoId && <span className="op-lock-hint">· no se puede cambiar al editar</span>}</label>
                <input
                  type="text"
                  placeholder="Buscar vendedor por nombre o cédula…"
                  value={filtroOperador}
                  disabled={!!editandoId}
                  className={editandoId ? 'op-input--lock' : ''}
                  onChange={(e) => { setFiltroOperador(e.target.value); setMostrarDropOperador(true); setFormData(f => ({ ...f, operador_id: '', operador_nombre: '', operador_cedula: '' })); }}
                  onFocus={() => { if (!editandoId) setMostrarDropOperador(true); }}
                  data-testid="input-operador"
                />
                {mostrarDropOperador && !editandoId && (
                  <div className="op-dropdown" data-testid="dropdown-operadores">
                    {operadoresFiltrados.length === 0 ? (
                      <div className="op-dropdown__empty">Sin vendedores</div>
                    ) : operadoresFiltrados.map(op => (
                      <button type="button" key={op.id} className="op-dropdown__item" onClick={() => seleccionarOperador(op)}>
                        <span>{op.nombre}</span>
                        <span className="op-dropdown__ced">{op.cedula}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="op-input-group">
                <label>Cédula</label>
                <input type="text" value={formData.operador_cedula} disabled placeholder="—" data-testid="input-operador-cedula" />
              </div>
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Cliente</span>
              <div className="op-input-group">
                <label>Nombre y apellido</label>
                <input type="text" placeholder="Ej: Juan García"
                  value={formData.cliente}
                  onChange={(e) => setFormData({ ...formData, cliente: e.target.value })}
                  data-testid="input-cliente" />
              </div>
              <div className="op-row-2">
                <div className="op-input-group">
                  <label>Nota de pedido N°</label>
                  <input type="text" inputMode="numeric" placeholder="Ej: 12345"
                    value={formData.nota_pedido}
                    onChange={(e) => setFormData({ ...formData, nota_pedido: e.target.value })}
                    data-testid="input-nota-pedido" />
                </div>
                <div className="op-input-group">
                  <label>Teléfono</label>
                  <input type="text" inputMode="tel" placeholder="Opcional"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                    data-testid="input-telefono" />
                </div>
              </div>
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Vehículo</span>
              <div className="op-row-2">
                <div className="op-input-group">
                  <label>{formData.tipo_orden === 'camion' ? 'Modelo del camión' : 'Modelo del vehículo'}</label>
                  <input type="text" placeholder={formData.tipo_orden === 'camion' ? 'Ej: Scania R450' : 'Ej: Toyota Hilux'}
                    value={formData.modelo_vehiculo}
                    onChange={(e) => setFormData({ ...formData, modelo_vehiculo: e.target.value })}
                    data-testid="input-modelo" />
                </div>
                {formData.tipo_orden === 'camion' ? (
                  <div className="op-input-group">
                    <label>Km del camión</label>
                    <input type="text" inputMode="numeric" placeholder="Ej: 350000"
                      value={formData.km}
                      onChange={(e) => setFormData({ ...formData, km: e.target.value })}
                      data-testid="input-km" />
                  </div>
                ) : (
                  <div className="op-input-group">
                    <label>Tipo</label>
                    <div className="os-chips">
                      {[['auto', 'Auto'], ['camioneta', 'Camioneta']].map(([v, l]) => (
                        <button type="button" key={v} className={formData.tipo_vehiculo === v ? 'is-active' : ''}
                          onClick={() => setFormData({ ...formData, tipo_vehiculo: v })}>{l}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="op-row-2">
                <div className="op-input-group">
                  <label>Chapa</label>
                  <input type="text" placeholder="Ej: ABCD 123" className="op-input-plate"
                    value={formData.chapa}
                    onChange={(e) => cambiarChapa(e.target.value)}
                    data-testid="input-chapa" />
                </div>
                <div className="op-input-group">
                  <label>País de la chapa</label>
                  <div className="os-chips">
                    {['PY', 'BR', 'ARG'].map(p => (
                      <button type="button" key={p} className={formData.pais_chapa === p ? 'is-active' : ''}
                        onClick={() => { setPaisManual(true); setFormData({ ...formData, pais_chapa: p }); }}>{p}</button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Servicios / productos</span>
              <BuscadorServicios
                catalogo={catalogo}
                tipoOrden={formData.tipo_orden}
                items={items}
                onChange={setItems}
              />
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Ruedas a trabajar</span>
              <SelectorRuedas tipoOrden={formData.tipo_orden} value={ruedas} onChange={setRuedas} />
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Observaciones</span>
              <div className="op-input-group">
                <textarea rows={2} placeholder="Opcional"
                  value={formData.observaciones}
                  onChange={(e) => setFormData({ ...formData, observaciones: e.target.value })}
                  data-testid="input-obs" />
              </div>
            </div>

            <button type="submit" className="op-btn-submit" data-testid="btn-generar-ticket" disabled={guardando}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 12V8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4Z" />
                <path d="M9 12h6" />
              </svg>
              {guardando ? 'Guardando…' : (editandoId ? 'Guardar cambios' : 'Generar ticket')}
            </button>
          </form>

          {historialTickets.length > 0 && (
            <div className="op-card op-history" data-testid="historial-tickets">
              <div className="op-history__head">
                <h3>Últimos tickets</h3>
                <span className="op-history__count">{Math.min(historialTickets.length, 5)}</span>
              </div>
              <div className="op-history__list">
                {historialTickets.slice(0, 5).map(t => (
                  <div key={t.id} className="op-history__row">
                    <div className="op-history__ticket">#{t.numero}</div>
                    <div className="op-history__info">
                      <strong>{t.cliente}</strong>
                      <span>{t.chapa} · {t.servicio_nombre}</span>
                    </div>
                    <button type="button" className="op-history__btn" onClick={() => reabrirTicket(t)} data-testid={`btn-reimprimir-${t.numero}`}>
                      Reimprimir
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Columna derecha: servicios activos */}
        <section className="op-col op-col--list">
          <div className="op-card op-services" data-testid="tabla-servicios">
            <div className="op-services__head">
              <div>
                <h2>Servicios activos</h2>
                <p>Buscá un ticket o abrí cada sección para marcar el abono</p>
              </div>
              <div className="op-live-dot"><span /> LIVE</div>
            </div>

            {/* Buscador */}
            <div className="op-search">
              <svg className="op-search__icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                placeholder="Buscar por cliente, chapa, nota, vendedor o N°…"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                data-testid="input-buscar-activos"
              />
              {busqueda && (
                <button type="button" className="op-search__clear" onClick={() => setBusqueda('')} title="Limpiar">×</button>
              )}
            </div>

            {servicios.length === 0 ? (
              <div className="op-empty">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M9 11H15M9 15H13M6 3H18C19.1046 3 20 3.89543 20 5V19C20 20.1046 19.1046 21 18 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p>No hay servicios activos</p>
                <span>Los tickets aparecerán aquí en tiempo real</span>
              </div>
            ) : serviciosFiltrados.length === 0 ? (
              <div className="op-empty">
                <p>Sin resultados para “{busqueda}”</p>
                <span>Probá con otro nombre, chapa o número</span>
              </div>
            ) : (
              <div className="op-groups" data-testid="grupos-servicios">
                {GRUPOS.map(({ estado, label }) => {
                  const lista = porEstado(estado);
                  if (lista.length === 0) return null;
                  // Al buscar, siempre abierto; si no, respeta el plegado manual
                  const abierto = q ? true : !colapsados[estado];
                  return (
                    <div key={estado} className={`op-group op-group--${estado}`}>
                      <button
                        type="button"
                        className="op-group__head"
                        onClick={() => toggleGrupo(estado)}
                        data-testid={`grupo-${estado}`}
                        aria-expanded={abierto}
                      >
                        <span className="op-group__chevron" data-open={abierto}>▸</span>
                        <span className="op-group__dot" />
                        <span className="op-group__label">{label}</span>
                        <span className="op-group__count">{lista.length}</span>
                      </button>
                      {abierto && (
                        <div className="op-services__list">
                          {lista.map(renderTarjeta)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* MODAL TICKET */}
      {mostrarTicket && ticketActual && (
        <Ticket servicio={ticketActual} onClose={() => setMostrarTicket(false)} />
      )}
    </div>
  );
}
