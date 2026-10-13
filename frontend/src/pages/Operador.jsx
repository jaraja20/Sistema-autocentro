import { useState, useEffect, useRef } from 'react';
import { db } from '../firebase/config';
import { collection, addDoc, getDocs, updateDoc, doc, query, where, onSnapshot } from 'firebase/firestore';
import Ticket from './Ticket';
import NasserBrand from '../components/NasserBrand';
import LicensePlate from '../components/LicensePlate';
import '../styles/Operador.css';
import { generarYGuardarAnuncio, borrarAnuncio, precargarVoz } from '../lib/voz';

export default function Operador() {
  const [operadores, setOperadores] = useState([]);
  const [serviciosTipos, setServiciosTipos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [numero, setNumero] = useState(1);
  const [mostrarTicket, setMostrarTicket] = useState(false);
  const [ticketActual, setTicketActual] = useState(null);
  const [historialTickets, setHistorialTickets] = useState([]);

  const [formData, setFormData] = useState({
    operador_id: '',
    operador_nombre: '',
    operador_cedula: '',
    cliente: '',
    cliente_cedula: '',
    chapa: '',
    servicio_tipo_id: '',
    servicio_nombre: ''
  });

  const [filtroOperador, setFiltroOperador] = useState('');
  const [mostrarDropOperador, setMostrarDropOperador] = useState(false);
  const refDropOperador = useRef(null);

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
      const querySnapshot = await getDocs(collection(db, 'servicios'));
      const maxNumero = querySnapshot.docs.reduce((max, doc) => Math.max(max, doc.data().numero || 0), 0);
      setNumero(maxNumero + 1);
    } catch (error) { console.error('Error:', error); }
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
    setFiltroOperador('');
  };

  const operadoresFiltrados = operadores.filter(op =>
    op.nombre.toLowerCase().includes(filtroOperador.toLowerCase()) || op.cedula.includes(filtroOperador)
  );

  const guardarServicio = async (e) => {
    e.preventDefault();
    if (!formData.operador_id || !formData.cliente.trim() || !formData.chapa.trim() ||
        !formData.servicio_tipo_id) {
      alert('Completa todos los campos');
      return;
    }
    try {
      const servicioData = {
        numero,
        operador_id: formData.operador_id,
        operador_nombre: formData.operador_nombre,
        operador_cedula: formData.operador_cedula,
        cliente: formData.cliente,
        cliente_cedula: formData.cliente_cedula,
        chapa: formData.chapa,
        servicio_tipo_id: formData.servicio_tipo_id,
        servicio_nombre: formData.servicio_nombre,
        estado: 'en_proceso',
        timestamp_inicio: new Date(),
        anuncios_hechos: 0,
        marca_agua: 'NASSER CUBIERTAS'
      };
      const docRef = await addDoc(collection(db, 'servicios'), servicioData);
      const nuevoTicket = { id: docRef.id, ...servicioData };
      setHistorialTickets([nuevoTicket, ...historialTickets]);
      setTicketActual(nuevoTicket);
      setMostrarTicket(true);
      setFormData({
        operador_id: '', operador_nombre: '', operador_cedula: '',
        cliente: '', cliente_cedula: '', chapa: '',
        servicio_tipo_id: '', servicio_nombre: ''
      });
      setNumero(numero + 1);
    } catch (error) {
      console.error('Error:', error);
      alert('Error al guardar servicio');
    }
  };

  const reabrirTicket = (ticket) => { setTicketActual(ticket); setMostrarTicket(true); };

  // Descargar la voz en segundo plano al abrir el panel (una sola vez por PC)
  useEffect(() => {
    const t = setTimeout(() => precargarVoz('es'), 2000);
    return () => clearTimeout(t);
  }, []);

  const marcarComoTerminado = async (id) => {
    const srv = servicios.find(s => s.id === id);
    try { await updateDoc(doc(db, 'servicios', id), { estado: 'culminado', timestamp_culminado: new Date(), anuncios_hechos: 0 }); }
    catch (error) { console.error('Error:', error); return; }
    // La voz se genera en esta PC y se guarda para que la TV solo la reproduzca
    if (srv) {
      generarYGuardarAnuncio({ ...srv, id }).catch((e) => console.error('No se pudo generar la voz del anuncio:', e));
    }
  };

  const marcarComoEntregado = async (id) => {
    try { await updateDoc(doc(db, 'servicios', id), { estado: 'entregado' }); }
    catch (error) { console.error('Error:', error); }
    borrarAnuncio(id);
  };

  const estadoLabel = { en_proceso: 'En proceso', culminado: 'Listo', entregado: 'Entregado' };
  const contadorEnProceso = servicios.filter(s => s.estado === 'en_proceso').length;
  const contadorListos = servicios.filter(s => s.estado === 'culminado').length;

  return (
    <div className="op-page">
      {/* HEADER */}
      <header className="op-header" data-testid="operador-header">
        <div className="op-header__inner">
          <NasserBrand subtitle="Panel de Operador" variant="dark" />

          <div className="op-header__center">
            <div className="op-metric">
              <span className="op-metric__num">{contadorEnProceso}</span>
              <span className="op-metric__lbl">En proceso</span>
            </div>
            <div className="op-metric op-metric--ready">
              <span className="op-metric__num">{contadorListos}</span>
              <span className="op-metric__lbl">Listos</span>
            </div>
          </div>

          <div className="op-header__actions">
            <a href="/admin" className="op-link" data-testid="link-admin">
              <span className="op-link__dot" /> Admin
            </a>
            <a href="/pantalla?auto=true" target="_blank" rel="noreferrer" className="op-link op-link--primary" data-testid="link-pantalla">
              Pantalla TV
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M7 17L17 7M17 7H7M17 7V17" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
        </div>
        <div className="op-header__checker" />
      </header>

      {/* MAIN */}
      <main className="op-main">
        {/* Columna izquierda: formulario + historial */}
        <section className="op-col op-col--form">
          <form className="op-card op-form" onSubmit={guardarServicio}>
            <div className="op-form__head">
              <div>
                <h2>Nuevo servicio</h2>
                <p>Registrá cliente, vehículo y servicio para generar ticket</p>
              </div>
              <div className="op-ticket-preview">
                <span className="op-ticket-preview__lbl">Ticket #</span>
                <span className="op-ticket-preview__num" data-testid="numero-ticket-preview">{numero}</span>
              </div>
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Operador</span>

              <div className="op-input-group" ref={refDropOperador}>
                <label>Nombre operador</label>
                <input
                  type="text"
                  placeholder="Buscar operador por nombre o cédula…"
                  value={filtroOperador || formData.operador_nombre}
                  onChange={(e) => { setFiltroOperador(e.target.value); setMostrarDropOperador(true); }}
                  onFocus={() => setMostrarDropOperador(true)}
                  data-testid="input-operador"
                />
                {mostrarDropOperador && (
                  <div className="op-dropdown" data-testid="dropdown-operadores">
                    {operadoresFiltrados.length === 0 ? (
                      <div className="op-dropdown__empty">Sin operadores</div>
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
              <div className="op-row-2">
                <div className="op-input-group">
                  <label>Nombre y apellido</label>
                  <input type="text" placeholder="Ej: Juan García"
                    value={formData.cliente}
                    onChange={(e) => setFormData({ ...formData, cliente: e.target.value })}
                    data-testid="input-cliente" />
                </div>
                <div className="op-input-group">
                  <label>Cédula (opcional)</label>
                  <input type="text" placeholder="Cédula"
                    value={formData.cliente_cedula}
                    onChange={(e) => setFormData({ ...formData, cliente_cedula: e.target.value })}
                    data-testid="input-cliente-cedula" />
                </div>
              </div>
              <div className="op-input-group">
                <label>Chapa del vehículo</label>
                <input type="text" placeholder="Ej: AB-123-CD" className="op-input-plate"
                  value={formData.chapa}
                  onChange={(e) => setFormData({ ...formData, chapa: e.target.value.toUpperCase() })}
                  data-testid="input-chapa" />
              </div>
            </div>

            <div className="op-fieldset">
              <span className="op-fieldset__label">Servicio</span>
              <div className="op-input-group">
                <label>Tipo de servicio</label>
                <select
                  value={formData.servicio_tipo_id}
                  onChange={(e) => {
                    const srv = serviciosTipos.find(s => s.id === e.target.value);
                    setFormData({ ...formData, servicio_tipo_id: e.target.value, servicio_nombre: srv?.nombre || '' });
                  }}
                  data-testid="select-servicio"
                >
                  <option value="">— Seleccionar —</option>
                  {serviciosTipos.map(srv => (
                    <option key={srv.id} value={srv.id}>{srv.nombre}</option>
                  ))}
                </select>
              </div>
            </div>

            <button type="submit" className="op-btn-submit" data-testid="btn-generar-ticket">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 12V8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4Z" />
                <path d="M9 12h6" />
              </svg>
              Generar ticket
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
                <p>Actualización en tiempo real</p>
              </div>
              <div className="op-live-dot"><span /> LIVE</div>
            </div>

            {servicios.length === 0 ? (
              <div className="op-empty">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M9 11H15M9 15H13M6 3H18C19.1046 3 20 3.89543 20 5V19C20 20.1046 19.1046 21 18 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p>No hay servicios activos</p>
                <span>Los tickets aparecerán aquí en tiempo real</span>
              </div>
            ) : (
              <div className="op-services__list">
                {servicios.sort((a, b) => a.numero - b.numero).map(srv => (
                  <div
                    key={srv.id}
                    className={`op-srv op-srv--${srv.estado}`}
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
                        <strong>{srv.cliente}</strong>
                        <LicensePlate value={srv.chapa} size="sm" />
                      </div>
                      <div className="op-srv__meta">
                        <span>{srv.servicio_nombre}</span>
                        <span className="op-srv__dot">·</span>
                        <span>{srv.operador_nombre}</span>
                      </div>
                    </div>
                    <div className={`op-srv__state op-srv__state--${srv.estado}`}>
                      <span className="op-srv__pulse" />
                      {estadoLabel[srv.estado]}
                    </div>
                    <div className="op-srv__actions" onClick={(e) => e.stopPropagation()}>
                      {srv.estado === 'en_proceso' && (
                        <button className="op-btn op-btn--ready" onClick={() => marcarComoTerminado(srv.id)} data-testid={`btn-culminar-${srv.numero}`}>
                          Marcar listo
                        </button>
                      )}
                      {srv.estado === 'culminado' && (
                        <button className="op-btn op-btn--deliver" onClick={() => marcarComoEntregado(srv.id)} data-testid={`btn-entregar-${srv.numero}`}>
                          Entregar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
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
