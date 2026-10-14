/**
 * Catálogo de servicios/productos de las órdenes de servicio en papel.
 * tipo: 'auto' (Orden Autocentro), 'camion' (Orden Centro de Camiones) o 'ambos'.
 */
export const CATALOGO_ORDENES = [
  // ----- AUTOCENTRO (autos y camionetas) -----
  { codigo: '', nombre: 'Cubierta', tipo: 'ambos' },
  { codigo: '', nombre: 'Válvula / pico', tipo: 'ambos' },
  { codigo: '0699', nombre: 'Alineación auto', tipo: 'auto' },
  { codigo: '1229', nombre: 'Alineación camioneta', tipo: 'auto' },
  { codigo: '0697', nombre: 'Balanceo auto o camioneta (1)', tipo: 'auto' },
  { codigo: '0717', nombre: 'Cambage auto o camioneta (1)', tipo: 'auto' },
  { codigo: '1555', nombre: 'Montaje auto o camioneta (1)', tipo: 'auto' },
  { codigo: '2796', nombre: 'Montaje auto o camioneta 19" o más (1 rueda)', tipo: 'auto' },
  { codigo: '0695', nombre: 'Montaje auto o camioneta blindado (1)', tipo: 'auto' },
  { codigo: '2797', nombre: 'Reparo cubierta auto y camioneta (1)', tipo: 'auto' },
  { codigo: '3078', nombre: 'Inspección previa a la alineación', tipo: 'auto' },
  // ----- CENTRO DE CAMIONES -----
  { codigo: '0864', nombre: 'Montaje o rotación camión (1)', tipo: 'camion' },
  { codigo: '0845', nombre: 'Montaje o rotación camioneta (1)', tipo: 'camion' },
  { codigo: '0867', nombre: 'Balanceo camión grande (2 ruedas)', tipo: 'camion' },
  { codigo: '0866', nombre: 'Balanceo camión mediano (2 ruedas)', tipo: 'camion' },
  { codigo: '0869', nombre: 'Alineación de camión eje delantero', tipo: 'camion' },
  { codigo: '1548', nombre: 'Alineación de carreta 3 ejes', tipo: 'camion' },
  { codigo: '1551', nombre: 'Reparación cubierta camión (parche + montaje)', tipo: 'camion' },
  { codigo: '0004', nombre: 'Cambio o ajuste muñequín camión (2)', tipo: 'camion' },
];

export const TIPOS_ORDEN = {
  auto: 'Autocentro',
  camion: 'Centro de camiones',
  ambos: 'Ambas órdenes',
};

// Quita acentos y pasa a minúsculas para buscar
export const normalizar = (t) =>
  String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Filtra el catálogo por tipo de orden y por texto (nombre o código). */
export function buscarEnCatalogo(catalogo, tipoOrden, texto) {
  const q = normalizar(texto).trim();
  return catalogo
    .filter(s => s.activo !== false)
    .filter(s => !s.tipo || s.tipo === 'ambos' || s.tipo === tipoOrden)
    .filter(s => !q || normalizar(s.nombre).includes(q) || String(s.codigo || '').includes(q))
    .sort((a, b) => {
      // primero los que coinciden exacto por código, después por código, después sin código
      const ac = a.codigo === texto.trim() ? 0 : a.codigo ? 1 : 2;
      const bc = b.codigo === texto.trim() ? 0 : b.codigo ? 1 : 2;
      return ac - bc || String(a.codigo || '').localeCompare(String(b.codigo || '')) || a.nombre.localeCompare(b.nombre);
    });
}

/** Texto corto para la TV / listas: "Alineación auto +2" */
export function resumenItems(items = []) {
  if (!items.length) return '';
  const primero = items[0].descripcion;
  return items.length > 1 ? `${primero} +${items.length - 1}` : primero;
}
