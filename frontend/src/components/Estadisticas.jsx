/**
 * Estadísticas segmentadas: período, tipo de orden (autocentro / camiones),
 * servicios por código, vendedores, mecánicos, tiempos y ruedas.
 */
import { useEffect, useMemo, useState } from 'react';
import { db } from '../firebase/config';
import { collection, getDocs, query, where } from 'firebase/firestore';
import '../styles/Estadisticas.css';

const aFecha = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : null);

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
  return [new Date(hoy.getFullYear(), hoy.getMonth(), 1), null];
}

const PERIODOS = [
  ['hoy', 'Hoy'],
  ['semana', 'Esta semana'],
  ['mes', 'Este mes'],
  ['mes_anterior', 'Mes anterior'],
];
const TIPOS = [
  ['todos', 'Todas'],
  ['auto', 'Autocentro'],
  ['camion', 'Camiones'],
];

const minutos = (a, b) => (a && b ? (b - a) / 60000 : null);
const fmtMin = (m) => {
  if (m === null || Number.isNaN(m)) return '—';
  const r = Math.round(m);
  return r < 60 ? `${r} min` : `${Math.floor(r / 60)} h ${r % 60} min`;
};
const contar = (arr, clave, peso = () => 1) => {
  const m = {};
  arr.forEach(x => { const k = clave(x); if (k) m[k] = (m[k] || 0) + peso(x); });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};

export default function Estadisticas() {
  const [periodo, setPeriodo] = useState('mes');
  const [tipo, setTipo] = useState('todos');
  const [datos, setDatos] = useState([]);
  const [cargando, setCargando] = useState(false);

  const cargar = async () => {
    setCargando(true);
    try {
      const [desde, hasta] = rango(periodo);
      const filtros = [where('timestamp_inicio', '>=', desde)];
      if (hasta) filtros.push(where('timestamp_inicio', '<', hasta));
      const snap = await getDocs(query(collection(db, 'servicios'), ...filtros));
      setDatos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error('Error cargando estadísticas:', e);
    } finally {
      setCargando(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { cargar(); }, [periodo]);

  const r = useMemo(() => {
    const lista = datos.filter(s => tipo === 'todos' || (s.tipo_orden || 'auto') === tipo);
    const entregados = lista.filter(s => s.estado === 'entregado');
    const enCurso = lista.filter(s => s.estado === 'en_proceso' || s.estado === 'culminado');

    const tiemposTaller = lista.map(s => minutos(aFecha(s.timestamp_inicio), aFecha(s.timestamp_culminado))).filter(m => m !== null && m >= 0);
    const tiemposRetiro = lista.map(s => minutos(aFecha(s.timestamp_culminado), aFecha(s.timestamp_entregado))).filter(m => m !== null && m >= 0);
    const prom = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

    // Servicios por código (cada ítem de la orden); órdenes viejas usan servicio_nombre
    const items = lista.flatMap(s => (Array.isArray(s.items) && s.items.length
      ? s.items.map(it => ({ ...it, tipo_orden: s.tipo_orden || 'auto' }))
      : [{ codigo: '', descripcion: s.servicio_nombre || 'Sin especificar', cantidad: 1, tipo_orden: s.tipo_orden || 'auto' }]));
    const porServicio = contar(
      items.filter(it => !it.codigo_manual),
      it => (it.codigo ? `${it.codigo} · ${it.descripcion}` : it.descripcion),
      it => Number(it.cantidad) || 1,
    );
    const cubiertas = items.filter(it => it.codigo_manual && /cubierta/i.test(it.descripcion))
      .reduce((n, it) => n + (Number(it.cantidad) || 1), 0);
    const porCubierta = contar(
      items.filter(it => it.codigo_manual),
      it => `${it.codigo || 's/código'}${it.detalle ? ` · ${it.detalle}` : ''}`,
      it => Number(it.cantidad) || 1,
    );

    const porVendedor = contar(lista, s => s.operador_nombre || 'Sin vendedor');
    const porMecanico = contar(lista.filter(s => s.mecanico), s => s.mecanico);
    const porTipo = contar(datos, s => ((s.tipo_orden || 'auto') === 'camion' ? 'Camiones' : 'Autocentro'));
    const porPais = contar(lista, s => s.pais_chapa || 'PY');
    const porDia = contar(lista, s => {
      const f = aFecha(s.timestamp_inicio);
      return f ? f.toLocaleDateString('es-ES', { weekday: 'long' }) : null;
    });
    const porHora = contar(lista, s => {
      const f = aFecha(s.timestamp_inicio);
      return f ? `${String(f.getHours()).padStart(2, '0')}:00` : null;
    }).sort((a, b) => a[0].localeCompare(b[0]));

    return {
      total: lista.length,
      entregados: entregados.length,
      enCurso: enCurso.length,
      promTaller: prom(tiemposTaller),
      promRetiro: prom(tiemposRetiro),
      cubiertas,
      porServicio, porCubierta, porVendedor, porMecanico, porTipo, porPais, porDia, porHora,
    };
  }, [datos, tipo]);

  return (
    <section className="ad-section st" data-testid="section-estadisticas">
      <div className="st-filtros">
        <div className="st-seg">
          {PERIODOS.map(([id, l]) => (
            <button key={id} className={periodo === id ? 'is-active' : ''} onClick={() => setPeriodo(id)}>{l}</button>
          ))}
        </div>
        <div className="st-seg">
          {TIPOS.map(([id, l]) => (
            <button key={id} className={tipo === id ? 'is-active' : ''} onClick={() => setTipo(id)}>{l}</button>
          ))}
        </div>
        <button className="ad-btn ad-btn--ghost" onClick={cargar} disabled={cargando}>
          {cargando ? 'Cargando…' : 'Refrescar'}
        </button>
      </div>

      <div className="st-kpis">
        <Kpi color="red" label="Órdenes" valor={r.total} pie="Creadas en el período" />
        <Kpi color="dark" label="Entregados" valor={r.entregados} pie={r.total ? `${Math.round((r.entregados / r.total) * 100)}% del total` : '—'} />
        <Kpi label="En curso" valor={r.enCurso} pie="En proceso o listos" />
        <Kpi label="Tiempo en taller" valor={fmtMin(r.promTaller)} pie="Promedio venta → listo" />
        <Kpi label="Espera de retiro" valor={fmtMin(r.promRetiro)} pie="Promedio listo → entregado" />
        <Kpi label="Cubiertas" valor={r.cubiertas} pie="Unidades en las órdenes" />
      </div>

      <div className="st-grid">
        <Barras titulo="Servicios más realizados" sub="Por código, según las órdenes" filas={r.porServicio} ancho />
        <Barras titulo="Órdenes por tipo" sub="Autocentro vs camiones (todas)" filas={r.porTipo} />
        <Barras titulo="Por vendedor" sub="Órdenes creadas" filas={r.porVendedor} />
        <Barras titulo="Por mecánico" sub="Cargado por el jefe de autocentro" filas={r.porMecanico} vacio="Todavía no se cargaron mecánicos" />
        <Barras titulo="Cubiertas por código" sub="Código verificado al vender" filas={r.porCubierta} vacio="Sin cubiertas en el período" />
        <Barras titulo="Chapas por país" filas={r.porPais} />
        <Barras titulo="Por día de la semana" filas={r.porDia} />
        <Barras titulo="Por hora de ingreso" sub="Horarios con más movimiento" filas={r.porHora} sinOrden />
      </div>
    </section>
  );
}

function Kpi({ label, valor, pie, color }) {
  return (
    <div className={`st-kpi${color ? ` st-kpi--${color}` : ''}`}>
      <div className="st-kpi__label">{label}</div>
      <div className="st-kpi__value">{valor}</div>
      <div className="st-kpi__foot">{pie}</div>
    </div>
  );
}

function Barras({ titulo, sub, filas, ancho, vacio = 'Sin datos en el período' }) {
  const max = Math.max(1, ...filas.map(f => f[1]));
  const total = filas.reduce((n, f) => n + f[1], 0);
  return (
    <div className={`ad-card st-card${ancho ? ' st-card--ancho' : ''}`}>
      <div className="st-card__head">
        <div>
          <h2>{titulo}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <span className="ad-count">{total}</span>
      </div>
      {filas.length === 0 ? (
        <div className="st-vacio">{vacio}</div>
      ) : (
        <ul className="st-bars">
          {filas.slice(0, 12).map(([nombre, n]) => (
            <li key={nombre}>
              <div className="st-bars__head">
                <span>{nombre}</span>
                <b>{n} <small>· {Math.round((n / total) * 100)}%</small></b>
              </div>
              <div className="st-bars__bar"><div style={{ width: `${(n / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
