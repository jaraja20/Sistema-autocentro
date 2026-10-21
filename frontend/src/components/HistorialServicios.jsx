/**
 * Historial de servicios realizados — relatorio completo (no estadísticas).
 * Lista todas las órdenes con filtros por período, estado y búsqueda,
 * y permite exportar a CSV.
 */
import { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase/config';
import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';
import '../styles/Historial.css';

const aFecha = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : null);

const ESTADO_LBL = {
  pendiente: 'Esperando abono',
  en_proceso: 'En proceso',
  culminado: 'Listo',
  entregado: 'Entregado',
};

function rango(periodo) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (periodo === 'hoy') return [hoy, null];
  if (periodo === 'semana') {
    const d = new Date(hoy);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // lunes
    return [d, null];
  }
  if (periodo === 'mes_anterior') {
    return [new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1), new Date(hoy.getFullYear(), hoy.getMonth(), 1)];
  }
  if (periodo === 'mes') return [new Date(hoy.getFullYear(), hoy.getMonth(), 1), null];
  return [null, null]; // "todo"
}

const PERIODOS = [
  ['hoy', 'Hoy'],
  ['semana', 'Esta semana'],
  ['mes', 'Este mes'],
  ['mes_anterior', 'Mes anterior'],
  ['todo', 'Todo'],
];
const ESTADOS = [
  ['todos', 'Todos'],
  ['entregado', 'Entregados'],
  ['culminado', 'Listos'],
  ['en_proceso', 'En proceso'],
  ['pendiente', 'Esperando abono'],
];

const fechaStr = (f) => (f ? f.toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

export default function HistorialServicios() {
  const [periodo, setPeriodo] = useState('mes');
  const [estado, setEstado] = useState('todos');
  const [busca, setBusca] = useState('');
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(false);

  const cargar = async () => {
    setCargando(true);
    try {
      const [desde, hasta] = rango(periodo);
      const filtros = [];
      if (desde) filtros.push(where('timestamp_inicio', '>=', desde));
      if (hasta) filtros.push(where('timestamp_inicio', '<', hasta));
      const q = filtros.length
        ? query(collection(db, 'servicios'), ...filtros, orderBy('timestamp_inicio', 'desc'))
        : query(collection(db, 'servicios'), orderBy('timestamp_inicio', 'desc'));
      const snap = await getDocs(q);
      setDatos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error('Error cargando historial:', e);
      alert('No se pudo cargar el historial. Si es la primera vez, puede que Firestore pida crear un índice (revisá la consola).');
    } finally {
      setCargando(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { cargar(); }, [periodo]);

  const filas = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return datos
      .filter(s => estado === 'todos' || s.estado === estado)
      .filter(s => {
        if (!t) return true;
        return [s.numero, s.cliente, s.chapa, s.operador_nombre, s.mecanico, s.nota_pedido, s.servicio_nombre]
          .some(v => String(v ?? '').toLowerCase().includes(t));
      });
  }, [datos, estado, busca]);

  const descargarCSV = () => {
    const cols = ['N°', 'Fecha', 'Cliente', 'Chapa', 'País', 'Vehículo', 'Servicios', 'Nota de pedido', 'Vendedor', 'Mecánico', 'Estado', 'Abonado'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lineas = filas.map(s => [
      s.numero,
      fechaStr(aFecha(s.timestamp_inicio)),
      s.cliente, s.chapa, s.pais_chapa,
      `${s.modelo_vehiculo || ''}${s.km ? ` (${s.km} km)` : ''}`,
      s.servicio_nombre, s.nota_pedido, s.operador_nombre, s.mecanico,
      ESTADO_LBL[s.estado] || s.estado,
      s.abonado ? 'Sí' : 'No',
    ].map(esc).join(','));
    const csv = '﻿' + [cols.join(','), ...lineas].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `historial-servicios-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="ad-section hs" data-testid="section-historial">
      <div className="hs-toolbar">
        <div className="st-seg">
          {PERIODOS.map(([id, l]) => (
            <button key={id} className={periodo === id ? 'is-active' : ''} onClick={() => setPeriodo(id)}>{l}</button>
          ))}
        </div>
        <div className="st-seg">
          {ESTADOS.map(([id, l]) => (
            <button key={id} className={estado === id ? 'is-active' : ''} onClick={() => setEstado(id)}>{l}</button>
          ))}
        </div>
        <input
          className="hs-search"
          type="search"
          placeholder="Buscar cliente, chapa, N°, vendedor…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          data-testid="hs-busca"
        />
        <span className="hs-spacer" />
        <button className="ad-btn ad-btn--ghost" onClick={cargar} disabled={cargando}>
          {cargando ? 'Cargando…' : 'Refrescar'}
        </button>
        <button className="ad-btn ad-btn--primary" onClick={descargarCSV} disabled={!filas.length}>
          Descargar CSV
        </button>
      </div>

      <div className="hs-count">{filas.length} servicio{filas.length === 1 ? '' : 's'}</div>

      <div className="ad-card hs-tablewrap">
        {filas.length === 0 ? (
          <div className="ad-empty">{cargando ? 'Cargando…' : 'No hay servicios para este filtro'}</div>
        ) : (
          <table className="hs-table" data-testid="hs-tabla">
            <thead>
              <tr>
                <th>N°</th><th>Fecha</th><th>Cliente</th><th>Chapa</th><th>Vehículo</th>
                <th>Servicios</th><th>Nota ped.</th><th>Vendedor</th><th>Mecánico</th><th>Abono</th><th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(s => (
                <tr key={s.id} data-testid={`hs-fila-${s.numero}`}>
                  <td className="hs-num">#{s.numero}</td>
                  <td className="hs-mono">{fechaStr(aFecha(s.timestamp_inicio))}</td>
                  <td>{s.cliente || '—'}</td>
                  <td className="hs-mono">{s.chapa || '—'}{s.pais_chapa && s.pais_chapa !== 'PY' ? ` (${s.pais_chapa})` : ''}</td>
                  <td>{s.modelo_vehiculo || '—'}{s.km ? ` · ${s.km} km` : ''}</td>
                  <td className="hs-serv">{s.servicio_nombre || '—'}</td>
                  <td className="hs-mono">{s.nota_pedido || '—'}</td>
                  <td>{s.operador_nombre || '—'}</td>
                  <td>{s.mecanico || '—'}</td>
                  <td>{s.estado === 'entregado' || s.estado === 'culminado' || s.abonado
                    ? <span className="hs-pill hs-pill--ok">Sí</span>
                    : <span className="hs-pill hs-pill--no">No</span>}</td>
                  <td><span className={`hs-estado hs-estado--${s.estado}`}>{ESTADO_LBL[s.estado] || s.estado}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
