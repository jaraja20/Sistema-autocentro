import { useState, useEffect } from 'react';
import { db } from '../firebase/config';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
  orderBy
} from 'firebase/firestore';
import '../styles/Admin.css';

export default function Admin() {
  const [activeTab, setActiveTab] = useState('servicios');
  const [serviciosTipos, setServiciosTipos] = useState([]);
  const [operadores, setOperadores] = useState([]);
  const [servicios, setServicios] = useState([]);
  const [estadisticas, setEstadisticas] = useState({});

  // Form states
  const [nuevoServicio, setNuevoServicio] = useState({ nombre: '', descripcion: '' });
  const [nuevoOperador, setNuevoOperador] = useState({ nombre: '', cedula: '' });

  // Load data
  useEffect(() => {
    cargarServicios();
    cargarOperadores();
    cargarEstadisticas();
  }, []);

  const cargarServicios = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'servicios_tipos'));
      const lista = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setServiciosTipos(lista);
    } catch (error) {
      console.error('Error cargando servicios:', error);
    }
  };

  const cargarOperadores = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, 'operadores'));
      const lista = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setOperadores(lista);
    } catch (error) {
      console.error('Error cargando operadores:', error);
    }
  };

  const cargarEstadisticas = async () => {
    try {
      const ahora = new Date();
      const primeroDelMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);

      const q = query(
        collection(db, 'servicios'),
        where('estado', '==', 'entregado'),
        where('timestamp_inicio', '>=', primeroDelMes)
      );

      const querySnapshot = await getDocs(q);
      let cantidad = 0;
      let monto = 0;

      querySnapshot.forEach(doc => {
        cantidad++;
        monto += doc.data().monto || 0;
      });

      setEstadisticas({ cantidad, monto });
    } catch (error) {
      console.error('Error cargando estadísticas:', error);
    }
  };

  // SERVICIOS
  const agregarServicio = async (e) => {
    e.preventDefault();
    if (!nuevoServicio.nombre.trim()) {
      alert('Completa el nombre del servicio');
      return;
    }

    try {
      await addDoc(collection(db, 'servicios_tipos'), {
        nombre: nuevoServicio.nombre,
        descripcion: nuevoServicio.descripcion,
        activo: true,
        timestamp: new Date()
      });
      setNuevoServicio({ nombre: '', descripcion: '' });
      cargarServicios();
    } catch (error) {
      console.error('Error:', error);
      alert('Error al agregar servicio');
    }
  };

  const eliminarServicio = async (id) => {
    if (!confirm('¿Eliminar este servicio?')) return;
    try {
      await deleteDoc(doc(db, 'servicios_tipos', id));
      cargarServicios();
    } catch (error) {
      console.error('Error:', error);
    }
  };

  // OPERADORES
  const agregarOperador = async (e) => {
    e.preventDefault();
    if (!nuevoOperador.nombre.trim() || !nuevoOperador.cedula.trim()) {
      alert('Completa nombre y cédula');
      return;
    }

    try {
      await addDoc(collection(db, 'operadores'), {
        nombre: nuevoOperador.nombre,
        cedula: nuevoOperador.cedula,
        activo: true,
        timestamp: new Date()
      });
      setNuevoOperador({ nombre: '', cedula: '' });
      cargarOperadores();
    } catch (error) {
      console.error('Error:', error);
      alert('Error al agregar operador');
    }
  };

  const eliminarOperador = async (id) => {
    if (!confirm('¿Eliminar este operador?')) return;
    try {
      await deleteDoc(doc(db, 'operadores', id));
      cargarOperadores();
    } catch (error) {
      console.error('Error:', error);
    }
  };

  return (
    <div className="admin-container">
      <div className="admin-header">
        <div className="admin-logo">
          <h1>⚙️ PANEL DE ADMINISTRACIÓN</h1>
          <p>Nasser Cubiertas - Autocentro</p>
        </div>
      </div>

      <div className="admin-tabs">
        <button
          className={`tab-btn ${activeTab === 'servicios' ? 'active' : ''}`}
          onClick={() => setActiveTab('servicios')}
        >
          📋 Servicios
        </button>
        <button
          className={`tab-btn ${activeTab === 'operadores' ? 'active' : ''}`}
          onClick={() => setActiveTab('operadores')}
        >
          👤 Operadores
        </button>
        <button
          className={`tab-btn ${activeTab === 'estadisticas' ? 'active' : ''}`}
          onClick={() => setActiveTab('estadisticas')}
        >
          📊 Estadísticas
        </button>
      </div>

      {/* SERVICIOS TAB */}
      {activeTab === 'servicios' && (
        <div className="admin-section">
          <h2>Gestión de Servicios</h2>

          <form className="admin-form" onSubmit={agregarServicio}>
            <div className="form-row">
              <input
                type="text"
                placeholder="Nombre del servicio"
                value={nuevoServicio.nombre}
                onChange={(e) => setNuevoServicio({...nuevoServicio, nombre: e.target.value})}
              />
              <input
                type="text"
                placeholder="Descripción"
                value={nuevoServicio.descripcion}
                onChange={(e) => setNuevoServicio({...nuevoServicio, descripcion: e.target.value})}
              />
              <button type="submit" className="btn-agregar">+ Agregar</button>
            </div>
          </form>

          <div className="lista-container">
            {serviciosTipos.length === 0 ? (
              <p className="sin-datos">No hay servicios registrados</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Descripción</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {serviciosTipos.map(srv => (
                    <tr key={srv.id}>
                      <td>{srv.nombre}</td>
                      <td>{srv.descripcion || '-'}</td>
                      <td>
                        <button
                          className="btn-eliminar"
                          onClick={() => eliminarServicio(srv.id)}
                        >
                          🗑️ Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* OPERADORES TAB */}
      {activeTab === 'operadores' && (
        <div className="admin-section">
          <h2>Gestión de Operadores</h2>

          <form className="admin-form" onSubmit={agregarOperador}>
            <div className="form-row">
              <input
                type="text"
                placeholder="Nombre del operador"
                value={nuevoOperador.nombre}
                onChange={(e) => setNuevoOperador({...nuevoOperador, nombre: e.target.value})}
              />
              <input
                type="text"
                placeholder="Cédula"
                value={nuevoOperador.cedula}
                onChange={(e) => setNuevoOperador({...nuevoOperador, cedula: e.target.value})}
              />
              <button type="submit" className="btn-agregar">+ Agregar</button>
            </div>
          </form>

          <div className="lista-container">
            {operadores.length === 0 ? (
              <p className="sin-datos">No hay operadores registrados</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Cédula</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {operadores.map(op => (
                    <tr key={op.id}>
                      <td>{op.nombre}</td>
                      <td>{op.cedula}</td>
                      <td>
                        <button
                          className="btn-eliminar"
                          onClick={() => eliminarOperador(op.id)}
                        >
                          🗑️ Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ESTADÍSTICAS TAB */}
      {activeTab === 'estadisticas' && (
        <div className="admin-section">
          <h2>Estadísticas del Mes</h2>

          <div className="estadisticas-grid">
            <div className="stat-card">
              <h3>Servicios Realizados</h3>
              <p className="stat-number">{estadisticas.cantidad || 0}</p>
            </div>
            <div className="stat-card">
              <h3>Monto Recaudado</h3>
              <p className="stat-number">${estadisticas.monto?.toFixed(2) || '0.00'}</p>
            </div>
            <div className="stat-card">
              <h3>Promedio por Servicio</h3>
              <p className="stat-number">
                ${estadisticas.cantidad > 0
                  ? (estadisticas.monto / estadisticas.cantidad).toFixed(2)
                  : '0.00'}
              </p>
            </div>
          </div>

          <button className="btn-refrescar" onClick={() => cargarEstadisticas()}>
            🔄 Refrescar Datos
          </button>
        </div>
      )}
    </div>
  );
}
