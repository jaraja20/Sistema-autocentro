import { useState, useEffect, useRef } from 'react';
import { db } from '../firebase/config';
import { collection, addDoc, getDocs, updateDoc, doc, query, where, onSnapshot } from 'firebase/firestore';
import Ticket from './Ticket';
import '../styles/Operador.css';

export default function Operador() {
  const [operadores, setOperadores] = useState([]);
  const [serviciosTipos, setServiciosTipos] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [numero, setNumero] = useState(1);
  const [mostrarTicket, setMostrarTicket] = useState(false);
  const [ticketActual, setTicketActual] = useState(null);
  const [historialTickets, setHistorialTickets] = useState([]);

  // Form state
  const [formData, setFormData] = useState({
    operador_id: '',
    operador_nombre: '',
    operador_cedula: '',
    cliente: '',
    cliente_cedula: '',
    chapa: '',
    servicio_tipo_id: '',
    servicio_nombre: '',
    monto: ''
  });

  const [filtroOperador, setFiltroOperador] = useState('');
  const [mostrarDropOperador, setMostrarDropOperador] = useState(false);
  const refDropOperador = useRef(null);

  // Load data
  useEffect(() => {
    cargarOperadores();
    cargarServicios();
    cargarNumeroSiguiente();
    escucharServicios();
  }, []);

  const cargarOperadores = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'operadores'));
      const lista = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setOperadores(lista);
    } catch (error) {
      console.error('Error cargando operadores:', error);
    }
  };

  const cargarServicios = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'servicios_tipos'));
      const lista = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setServiciosTipos(lista);
    } catch (error) {
      console.error('Error cargando servicios:', error);
    }
  };

  const cargarNumeroSiguiente = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'servicios'));
      const maxNumero = querySnapshot.docs.reduce((max, doc) => {
        return Math.max(max, doc.data().numero || 0);
      }, 0);
      setNumero(maxNumero + 1);
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const escucharServicios = () => {
    const q = query(collection(db, 'servicios'), where('estado', '!=', 'entregado'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const lista = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setServicios(lista);
    });
    return unsubscribe;
  };

  const seleccionarOperador = (op) => {
    setFormData({
      ...formData,
      operador_id: op.id,
      operador_nombre: op.nombre,
      operador_cedula: op.cedula
    });
    setMostrarDropOperador(false);
    setFiltroOperador('');
  };

  const operadoresFiltrados = operadores.filter(op =>
    op.nombre.toLowerCase().includes(filtroOperador.toLowerCase()) ||
    op.cedula.includes(filtroOperador)
  );

  const guardarServicio = async (e) => {
    e.preventDefault();

    if (!formData.operador_id || !formData.cliente.trim() || !formData.chapa.trim() ||
        !formData.servicio_tipo_id || !formData.monto.trim()) {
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
        monto: parseFloat(formData.monto),
        estado: 'en_proceso',
        timestamp_inicio: new Date(),
        anuncios_hechos: 0,
        marca_agua: 'NASSER CUBIERTAS'
      };

      const docRef = await addDoc(collection(db, 'servicios'), servicioData);

      const nuevoTicket = {
        id: docRef.id,
        ...servicioData
      };

      // Agregar al historial
      setHistorialTickets([nuevoTicket, ...historialTickets]);

      // Mostrar ticket
      setTicketActual(nuevoTicket);
      setMostrarTicket(true);

      // Reset form
      setFormData({
        operador_id: '',
        operador_nombre: '',
        operador_cedula: '',
        cliente: '',
        cliente_cedula: '',
        chapa: '',
        servicio_tipo_id: '',
        servicio_nombre: '',
        monto: ''
      });
      setNumero(numero + 1);
    } catch (error) {
      console.error('Error:', error);
      alert('Error al guardar servicio');
    }
  };

  const reabrirTicket = (ticket) => {
    setTicketActual(ticket);
    setMostrarTicket(true);
  };

  const marcarComoTerminado = async (servicioId) => {
    try {
      await updateDoc(doc(db, 'servicios', servicioId), {
        estado: 'culminado',
        timestamp_culminado: new Date(),
        anuncios_hechos: 0
      });
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const marcarComoEntregado = async (servicioId) => {
    try {
      await updateDoc(doc(db, 'servicios', servicioId), {
        estado: 'entregado'
      });
    } catch (error) {
      console.error('Error:', error);
    }
  };

  return (
    <div className="operador-wrapper">
      <div className="operador-container">
        {/* HEADER */}
        <div className="operador-header">
          <div className="header-content">
            <h1>🔧 SISTEMA DE AUTOCENTRO</h1>
            <p>Nasser Cubiertas - Panel de Operador</p>
          </div>
          <div className="header-links">
            <a href="/admin" className="link-admin">⚙️ Panel Admin</a>
            <a href="/pantalla" target="_blank" className="link-pantalla">📺 Pantalla TV</a>
          </div>
        </div>

        <div className="operador-main">
          {/* FORMULARIO */}
          <div className="operador-form-wrapper">
            <form className="operador-form" onSubmit={guardarServicio}>
              <div className="form-section">
                <h2>Datos del Operador</h2>

                <div className="form-group">
                  <label>Operador:</label>
                  <div className="dropdown-container" ref={refDropOperador}>
                    <input
                      type="text"
                      placeholder="Buscar operador..."
                      value={filtroOperador || formData.operador_nombre}
                      onChange={(e) => setFiltroOperador(e.target.value)}
                      onFocus={() => setMostrarDropOperador(true)}
                      className="dropdown-input"
                    />
                    {mostrarDropOperador && (
                      <div className="dropdown-menu">
                        {operadoresFiltrados.length === 0 ? (
                          <div className="dropdown-item disabled">Sin operadores</div>
                        ) : (
                          operadoresFiltrados.map(op => (
                            <div
                              key={op.id}
                              className="dropdown-item"
                              onClick={() => seleccionarOperador(op)}
                            >
                              <span className="op-nombre">{op.nombre}</span>
                              <span className="op-cedula">{op.cedula}</span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label>Cédula Operador:</label>
                  <input
                    type="text"
                    value={formData.operador_cedula}
                    disabled
                    className="input-disabled"
                  />
                </div>
              </div>

              <div className="form-section">
                <h2>Datos del Cliente</h2>

                <div className="form-row">
                  <div className="form-group">
                    <label>Nombre Cliente:</label>
                    <input
                      type="text"
                      placeholder="Ej: Juan García"
                      value={formData.cliente}
                      onChange={(e) => setFormData({...formData, cliente: e.target.value})}
                    />
                  </div>
                  <div className="form-group">
                    <label>Cédula Cliente:</label>
                    <input
                      type="text"
                      placeholder="Cédula"
                      value={formData.cliente_cedula}
                      onChange={(e) => setFormData({...formData, cliente_cedula: e.target.value})}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Chapa Vehículo:</label>
                  <input
                    type="text"
                    placeholder="Ej: AB-123-CD"
                    value={formData.chapa}
                    onChange={(e) => setFormData({...formData, chapa: e.target.value})}
                  />
                </div>
              </div>

              <div className="form-section">
                <h2>Datos del Servicio</h2>

                <div className="form-row">
                  <div className="form-group">
                    <label>Tipo de Servicio:</label>
                    <select
                      value={formData.servicio_tipo_id}
                      onChange={(e) => {
                        const srv = serviciosTipos.find(s => s.id === e.target.value);
                        setFormData({
                          ...formData,
                          servicio_tipo_id: e.target.value,
                          servicio_nombre: srv?.nombre || ''
                        });
                      }}
                    >
                      <option value="">-- Seleccionar Servicio --</option>
                      {serviciosTipos.map(srv => (
                        <option key={srv.id} value={srv.id}>{srv.nombre}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Monto Cobrado ($):</label>
                    <input
                      type="number"
                      placeholder="0.00"
                      step="0.01"
                      value={formData.monto}
                      onChange={(e) => setFormData({...formData, monto: e.target.value})}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Número de Ticket: <strong>#{numero}</strong></label>
                </div>
              </div>

              <button type="submit" className="btn-generar-ticket">
                🎫 Generar Ticket
              </button>
            </form>

            {/* HISTORIAL DE TICKETS */}
            {historialTickets.length > 0 && (
              <div className="historial-tickets">
                <h3>📋 Últimos Tickets</h3>
                <div className="historial-list">
                  {historialTickets.slice(0, 5).map((ticket) => (
                    <div key={ticket.id} className="historial-item">
                      <div className="historial-info">
                        <span className="historial-numero">#{ticket.numero}</span>
                        <span className="historial-cliente">{ticket.cliente}</span>
                      </div>
                      <button
                        type="button"
                        className="btn-reimprimir"
                        onClick={() => reabrirTicket(ticket)}
                      >
                        🖨️ Reimprimir
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* LISTA DE SERVICIOS */}
          <div className="servicios-section">
            <h2>Servicios Activos</h2>
            {servicios.length === 0 ? (
              <p className="sin-servicios">No hay servicios activos</p>
            ) : (
              <div className="servicios-tabla">
                <div className="tabla-header">
                  <div className="col-numero">Ticket</div>
                  <div className="col-cliente">Cliente</div>
                  <div className="col-operador">Operador</div>
                  <div className="col-servicio">Servicio</div>
                  <div className="col-estado">Estado</div>
                  <div className="col-acciones">Acciones</div>
                </div>

                {servicios.map(srv => (
                  <div key={srv.id} className={`tabla-row estado-${srv.estado}`}>
                    <div className="col-numero">#{srv.numero}</div>
                    <div className="col-cliente">
                      <strong>{srv.cliente}</strong><br/>
                      <small>{srv.chapa}</small>
                    </div>
                    <div className="col-operador">{srv.operador_nombre}</div>
                    <div className="col-servicio">{srv.servicio_nombre}</div>
                    <div className="col-estado">{srv.estado}</div>
                    <div className="col-acciones">
                      {srv.estado === 'en_proceso' && (
                        <button
                          type="button"
                          className="btn-culminado"
                          onClick={() => marcarComoTerminado(srv.id)}
                        >
                          ✓ Culminado
                        </button>
                      )}
                      {srv.estado === 'culminado' && (
                        <button
                          type="button"
                          className="btn-entregar"
                          onClick={() => marcarComoEntregado(srv.id)}
                        >
                          📦 Entregar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL TICKET */}
      {mostrarTicket && ticketActual && (
        <Ticket
          servicio={ticketActual}
          onClose={() => setMostrarTicket(false)}
        />
      )}
    </div>
  );
}
