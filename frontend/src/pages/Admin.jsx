import { useState, useEffect } from 'react';
import { db } from '../firebase/config';
import {
  collection, addDoc, deleteDoc, doc, getDocs
} from 'firebase/firestore';
import NasserBrand from '../components/NasserBrand';
import TableroJefe from '../components/TableroJefe';
import Estadisticas from '../components/Estadisticas';
import HistorialServicios from '../components/HistorialServicios';
import AccesoProtegido from '../components/AccesoProtegido';
import { CATALOGO_ORDENES, TIPOS_ORDEN } from '../lib/catalogo';
import '../styles/Admin.css';

const faltantesCatalogo = (lista) => CATALOGO_ORDENES.filter(c => !lista.some(s =>
  c.codigo ? String(s.codigo || '') === c.codigo : (!s.codigo && s.nombre?.toLowerCase() === c.nombre.toLowerCase())));

export default function Admin() {
  const [activeTab, setActiveTab] = useState('tablero');
  const [serviciosTipos, setServiciosTipos] = useState([]);
  const [operadores, setOperadores] = useState([]);
  const [mecanicos, setMecanicos] = useState([]);

  const [nuevoServicio, setNuevoServicio] = useState({ codigo: '', nombre: '', tipo: 'auto', descripcion: '' });
  const [nuevoOperador, setNuevoOperador] = useState({ nombre: '', cedula: '' });
  const [nuevoMecanico, setNuevoMecanico] = useState({ nombre: '', cedula: '' });

  useEffect(() => {
    cargarServicios();
    cargarOperadores();
    cargarMecanicos();
  }, []);

  const cargarServicios = async () => {
    try {
      const snap = await getDocs(collection(db, 'servicios_tipos'));
      let lista = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // Primera vez: cargar automáticamente los servicios de las órdenes en papel (con sus códigos)
      const faltan = faltantesCatalogo(lista);
      if (faltan.length && !lista.some(s => s.codigo)) {
        for (const c of faltan) {
          await addDoc(collection(db, 'servicios_tipos'), { ...c, descripcion: '', activo: true, timestamp: new Date() });
        }
        const snap2 = await getDocs(collection(db, 'servicios_tipos'));
        lista = snap2.docs.map(d => ({ id: d.id, ...d.data() }));
      }
      setServiciosTipos(lista);
    } catch (e) { console.error('Error cargando servicios:', e); }
  };

  const cargarOperadores = async () => {
    try {
      const snap = await getDocs(collection(db, 'operadores'));
      setOperadores(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { console.error(e); }
  };

  const agregarServicio = async (e) => {
    e.preventDefault();
    const codigo = nuevoServicio.codigo.trim();
    if (!nuevoServicio.nombre.trim()) { alert('Completa el nombre del servicio'); return; }
    if (codigo && serviciosTipos.some(s => String(s.codigo || '') === codigo)) {
      alert(`El código ${codigo} ya existe`); return;
    }
    try {
      await addDoc(collection(db, 'servicios_tipos'), {
        codigo, // se guarda como texto para respetar los ceros (ej: 0004)
        nombre: nuevoServicio.nombre.trim(),
        tipo: nuevoServicio.tipo,
        descripcion: nuevoServicio.descripcion,
        activo: true,
        timestamp: new Date()
      });
      setNuevoServicio({ codigo: '', nombre: '', tipo: nuevoServicio.tipo, descripcion: '' });
      cargarServicios();
    } catch (e) { console.error(e); alert('Error al agregar servicio'); }
  };

  // Carga los servicios de las órdenes en papel (con sus códigos) que todavía no estén
  const importarCatalogo = async () => {
    const faltan = faltantesCatalogo(serviciosTipos);
    if (!faltan.length) { alert('El catálogo de las órdenes ya está cargado'); return; }
    if (!confirm(`Se van a agregar ${faltan.length} servicios con sus códigos. ¿Continuar?`)) return;
    try {
      for (const c of faltan) {
        await addDoc(collection(db, 'servicios_tipos'), { ...c, descripcion: '', activo: true, timestamp: new Date() });
      }
      cargarServicios();
    } catch (e) { console.error(e); alert('Error al importar el catálogo'); }
  };

  const eliminarServicio = async (id) => {
    if (!confirm('¿Eliminar este servicio?')) return;
    try { await deleteDoc(doc(db, 'servicios_tipos', id)); cargarServicios(); }
    catch (e) { console.error(e); }
  };

  const agregarOperador = async (e) => {
    e.preventDefault();
    if (!nuevoOperador.nombre.trim() || !nuevoOperador.cedula.trim()) {
      alert('Completa nombre y cédula'); return;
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
    } catch (e) { console.error(e); alert('Error al agregar vendedor'); }
  };

  const eliminarOperador = async (id) => {
    if (!confirm('¿Eliminar este vendedor?')) return;
    try { await deleteDoc(doc(db, 'operadores', id)); cargarOperadores(); }
    catch (e) { console.error(e); }
  };

  const cargarMecanicos = async () => {
    try {
      const snap = await getDocs(collection(db, 'mecanicos'));
      setMecanicos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) { console.error(e); }
  };

  const agregarMecanico = async (e) => {
    e.preventDefault();
    if (!nuevoMecanico.nombre.trim()) { alert('Completá el nombre del mecánico'); return; }
    try {
      await addDoc(collection(db, 'mecanicos'), {
        nombre: nuevoMecanico.nombre.trim(),
        cedula: nuevoMecanico.cedula.trim(),
        activo: true,
        timestamp: new Date()
      });
      setNuevoMecanico({ nombre: '', cedula: '' });
      cargarMecanicos();
    } catch (e) { console.error(e); alert('Error al agregar mecánico'); }
  };

  const eliminarMecanico = async (id) => {
    if (!confirm('¿Eliminar este mecánico?')) return;
    try { await deleteDoc(doc(db, 'mecanicos', id)); cargarMecanicos(); }
    catch (e) { console.error(e); }
  };

  const mesActual = new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

  const tabs = [
    { id: 'tablero', label: 'Jefe de autocentro', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="5" height="18" rx="1.5"/><rect x="10" y="3" width="5" height="12" rx="1.5"/><rect x="17" y="3" width="4" height="8" rx="1.5"/>
      </svg>) },
    { id: 'servicios', label: 'Servicios', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 11H15M9 15H13M6 3H18C19.1046 3 20 3.89543 20 5V19C20 20.1046 19.1046 21 18 21H6C4.89543 21 4 20.1046 4 19V5C4 3.89543 4.89543 3 6 3Z"/>
      </svg>) },
    { id: 'operadores', label: 'Vendedores', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21V19C20 16.7909 18.2091 15 16 15H8C5.79086 15 4 16.7909 4 19V21M12 11C14.2091 11 16 9.20914 16 7C16 4.79086 14.2091 3 12 3C9.79086 3 8 4.79086 8 7C8 9.20914 9.79086 11 12 11Z"/>
      </svg>) },
    { id: 'mecanicos', label: 'Mecánicos', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
      </svg>) },
    { id: 'historial', label: 'Historial', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 8v4l3 2M3.05 11a9 9 0 1 1 .5 4M3 4v4h4"/>
      </svg>) },
    { id: 'estadisticas', label: 'Estadísticas', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 20V10M12 20V4M6 20V14"/>
      </svg>) },
  ];

  return (
    <div className="ad-page">
      {/* Sidebar */}
      <aside className="ad-sidebar" data-testid="admin-sidebar">
        <div className="ad-sidebar__brand">
          <NasserBrand subtitle="Administración" variant="dark" />
        </div>

        <nav className="ad-nav">
          <div className="ad-nav__label">Gestión</div>
          {tabs.map(t => (
            <button
              key={t.id}
              className={`ad-nav__item ${activeTab === t.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(t.id)}
              data-testid={`tab-${t.id}`}
            >
              <span className="ad-nav__icon">{t.icon}</span>
              <span>{t.label}</span>
              {activeTab === t.id && <span className="ad-nav__arrow" />}
            </button>
          ))}
        </nav>

        <div className="ad-sidebar__quick">
          <a href="/operador" className="ad-quick" data-testid="link-operador">
            <span>Vendedor</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </a>
          <a href="/pantalla" target="_blank" rel="noreferrer" className="ad-quick" data-testid="link-pantalla">
            <span>Pantalla TV</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </a>
        </div>
      </aside>

      {/* Contenido */}
      <main className="ad-main">
        <header className="ad-topbar">
          <div>
            <h1>{tabs.find(t => t.id === activeTab)?.label}</h1>
            <p className="ad-topbar__crumb">Panel de administración · {mesActual}</p>
          </div>
          <div className="ad-topbar__pill">
            <span className="ad-topbar__dot" /> Firebase conectado
          </div>
        </header>

        {activeTab === 'tablero' && (
          <section className="ad-section" data-testid="section-tablero">
            <TableroJefe />
          </section>
        )}

        {activeTab === 'servicios' && (
          <section className="ad-section" data-testid="section-servicios">
            <div className="ad-card">
              <div className="ad-card__head">
                <div>
                  <h2>Agregar nuevo servicio</h2>
                  <p>Estos aparecerán como opciones para el vendedor</p>
                </div>
              </div>
              <form className="ad-form ad-form--4" onSubmit={agregarServicio}>
                <div className="ad-input">
                  <label>Código</label>
                  <input type="text" inputMode="numeric" placeholder="Ej: 0699"
                    value={nuevoServicio.codigo}
                    onChange={(e) => setNuevoServicio({ ...nuevoServicio, codigo: e.target.value.replace(/\s/g, '') })}
                    data-testid="input-servicio-codigo" />
                </div>
                <div className="ad-input">
                  <label>Nombre del servicio</label>
                  <input type="text" placeholder="Ej: Alineación y balanceo"
                    value={nuevoServicio.nombre}
                    onChange={(e) => setNuevoServicio({ ...nuevoServicio, nombre: e.target.value })}
                    data-testid="input-servicio-nombre" />
                </div>
                <div className="ad-input">
                  <label>Orden</label>
                  <select value={nuevoServicio.tipo}
                    onChange={(e) => setNuevoServicio({ ...nuevoServicio, tipo: e.target.value })}
                    data-testid="select-servicio-tipo">
                    <option value="auto">Autocentro</option>
                    <option value="camion">Centro de camiones</option>
                    <option value="ambos">Ambas</option>
                  </select>
                </div>
                <button type="submit" className="ad-btn ad-btn--primary" data-testid="btn-add-servicio">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>
                  Agregar
                </button>
              </form>
            </div>

            <div className="ad-card ad-card--list">
              <div className="ad-card__head">
                <h2>Servicios registrados</h2>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <button type="button" className="ad-btn ad-btn--ghost" onClick={importarCatalogo} data-testid="btn-importar-catalogo">
                    Cargar servicios de las órdenes
                  </button>
                  <span className="ad-count">{serviciosTipos.length}</span>
                </div>
              </div>
              {serviciosTipos.length === 0 ? (
                <div className="ad-empty">Aún no hay servicios registrados</div>
              ) : (
                <div className="ad-grupos">
                  {[['auto', 'Autocentro (autos y camionetas)'], ['camion', 'Centro de camiones']].map(([tipo, titulo]) => {
                    const lista = serviciosTipos
                      .filter(s => s.tipo === tipo || !s.tipo || s.tipo === 'ambos')
                      .sort((a, b) => (a.codigo ? 0 : 1) - (b.codigo ? 0 : 1) || String(a.codigo || '').localeCompare(String(b.codigo || '')) || a.nombre.localeCompare(b.nombre));
                    return (
                      <div key={tipo} className="ad-grupo">
                        <div className="ad-grupo__head">
                          <h3>{titulo}</h3>
                          <span className="ad-count">{lista.length}</span>
                        </div>
                        <ul className="ad-list">
                          {lista.map(s => (
                            <li key={s.id} className="ad-item" data-testid={`servicio-${tipo}-${s.id}`}>
                              <div className="ad-item__code">{s.codigo || 'manual'}</div>
                              <div className="ad-item__body">
                                <strong>{s.nombre}</strong>
                                <span>
                                  {(!s.tipo || s.tipo === 'ambos') ? 'En ambas órdenes' : TIPOS_ORDEN[s.tipo]}
                                  {!s.codigo ? ' · el código se carga al vender' : ''}
                                  {s.descripcion ? ` · ${s.descripcion}` : ''}
                                </span>
                              </div>
                              <button type="button" className="ad-btn-del" onClick={() => eliminarServicio(s.id)}>
                                Eliminar
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'operadores' && (
          <section className="ad-section" data-testid="section-operadores">
            <div className="ad-card">
              <div className="ad-card__head">
                <div>
                  <h2>Agregar vendedor</h2>
                  <p>Personal habilitado para registrar servicios</p>
                </div>
              </div>
              <form className="ad-form" onSubmit={agregarOperador}>
                <div className="ad-input">
                  <label>Nombre completo</label>
                  <input type="text" placeholder="Ej: Carlos Martínez"
                    value={nuevoOperador.nombre}
                    onChange={(e) => setNuevoOperador({ ...nuevoOperador, nombre: e.target.value })}
                    data-testid="input-operador-nombre" />
                </div>
                <div className="ad-input">
                  <label>Cédula</label>
                  <input type="text" placeholder="Ej: 1.234.567"
                    value={nuevoOperador.cedula}
                    onChange={(e) => setNuevoOperador({ ...nuevoOperador, cedula: e.target.value })}
                    data-testid="input-operador-cedula" />
                </div>
                <button type="submit" className="ad-btn ad-btn--primary" data-testid="btn-add-operador">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>
                  Agregar
                </button>
              </form>
            </div>

            <div className="ad-card ad-card--list">
              <div className="ad-card__head">
                <h2>Vendedores registrados</h2>
                <span className="ad-count">{operadores.length}</span>
              </div>
              {operadores.length === 0 ? (
                <div className="ad-empty">Aún no hay vendedores registrados</div>
              ) : (
                <ul className="ad-list">
                  {operadores.map(op => (
                    <li key={op.id} className="ad-item" data-testid={`operador-${op.id}`}>
                      <div className="ad-item__avatar">{op.nombre?.[0] || 'O'}</div>
                      <div className="ad-item__body">
                        <strong>{op.nombre}</strong>
                        <span className="ad-item__mono">C.I. {op.cedula}</span>
                      </div>
                      <button type="button" className="ad-btn-del" onClick={() => eliminarOperador(op.id)} data-testid={`btn-del-operador-${op.id}`}>
                        Eliminar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeTab === 'mecanicos' && (
          <section className="ad-section" data-testid="section-mecanicos">
            <div className="ad-card">
              <div className="ad-card__head">
                <div>
                  <h2>Agregar mecánico instalador</h2>
                  <p>Se podrán asignar a cada servicio desde el tablero del jefe</p>
                </div>
              </div>
              <form className="ad-form" onSubmit={agregarMecanico}>
                <div className="ad-input">
                  <label>Nombre completo</label>
                  <input type="text" placeholder="Ej: Juan Pérez"
                    value={nuevoMecanico.nombre}
                    onChange={(e) => setNuevoMecanico({ ...nuevoMecanico, nombre: e.target.value })}
                    data-testid="input-mecanico-nombre" />
                </div>
                <div className="ad-input">
                  <label>Cédula (opcional)</label>
                  <input type="text" placeholder="Ej: 1.234.567"
                    value={nuevoMecanico.cedula}
                    onChange={(e) => setNuevoMecanico({ ...nuevoMecanico, cedula: e.target.value })}
                    data-testid="input-mecanico-cedula" />
                </div>
                <button type="submit" className="ad-btn ad-btn--primary" data-testid="btn-add-mecanico">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>
                  Agregar
                </button>
              </form>
            </div>

            <div className="ad-card ad-card--list">
              <div className="ad-card__head">
                <h2>Mecánicos registrados</h2>
                <span className="ad-count">{mecanicos.length}</span>
              </div>
              {mecanicos.length === 0 ? (
                <div className="ad-empty">Aún no hay mecánicos registrados</div>
              ) : (
                <ul className="ad-list">
                  {mecanicos.map(m => (
                    <li key={m.id} className="ad-item" data-testid={`mecanico-${m.id}`}>
                      <div className="ad-item__avatar">{m.nombre?.[0] || 'M'}</div>
                      <div className="ad-item__body">
                        <strong>{m.nombre}</strong>
                        {m.cedula && <span className="ad-item__mono">C.I. {m.cedula}</span>}
                      </div>
                      <button type="button" className="ad-btn-del" onClick={() => eliminarMecanico(m.id)} data-testid={`btn-del-mecanico-${m.id}`}>
                        Eliminar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeTab === 'historial' && (
          <AccesoProtegido titulo="Historial de servicios"><HistorialServicios /></AccesoProtegido>
        )}

        {activeTab === 'estadisticas' && (
          <AccesoProtegido titulo="Estadísticas"><Estadisticas /></AccesoProtegido>
        )}
      </main>
    </div>
  );
}
