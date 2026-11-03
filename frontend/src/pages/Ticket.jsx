import '../styles/Ticket.css';
import { nombresRuedas } from '../components/SelectorRuedas';

// El diálogo de impresión solo se abre al tocar "Imprimir ticket" (no automático)
export default function Ticket({ servicio, onClose }) {
  if (!servicio) return null;

  const fecha = servicio.timestamp_inicio?.toDate
    ? servicio.timestamp_inicio.toDate()
    : (servicio.timestamp_inicio instanceof Date ? servicio.timestamp_inicio : new Date());

  const fechaStr = fecha.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const horaStr = fecha.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

  // Si ya se registraron (reimpresión), se muestran; si no, quedan en blanco para completar a mano
  const horaDe = (t) => {
    const d = t?.toDate ? t.toDate() : (t instanceof Date ? t : null);
    return d ? d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
  };
  const inicioServStr = horaDe(servicio.timestamp_inicio_servicio);
  const terminoStr = horaDe(servicio.timestamp_culminado);
  const tieneRuedas = Array.isArray(servicio.ruedas) && servicio.ruedas.length > 0;

  return (
    <div className="tk-overlay" onClick={onClose} data-testid="ticket-modal">
      <div className="tk-modal" onClick={(e) => e.stopPropagation()}>
        {/* TICKET IMPRIMIBLE — SOLO BLANCO Y NEGRO */}
        <div className="tk-thermal" data-testid="ticket-thermal">
          {/* CABECERA */}
          <div className="tk-head">
            <div className="tk-head__logo">
              <img src="/logos/nasser.png" alt="Nasser Cubiertas" />
            </div>
            <div className="tk-head__brand">NASSER CUBIERTAS</div>
            <div className="tk-head__slogan">
              {servicio.tipo_orden === 'camion' ? 'ORDEN DE SERVICIO · CENTRO DE CAMIONES' : 'ORDEN DE SERVICIO · AUTOCENTRO'}
            </div>
          </div>

          <div className="tk-checker" aria-hidden="true" />

          {/* NÚMERO DE TICKET */}
          <div className="tk-num-block">
            <span className="tk-num-block__lbl">TICKET N°</span>
            <span className="tk-num-block__val" data-testid="ticket-numero">
              {String(servicio.numero).padStart(4, '0')}
            </span>
          </div>

          <div className="tk-checker" aria-hidden="true" />

          {/* FECHA / HORA */}
          <div className="tk-row-inline">
            <span>{fechaStr}</span>
            <span>{horaStr} hs</span>
          </div>
          {(servicio.nota_pedido || servicio.prisma) && (
            <div className="tk-row-inline">
              <span>{servicio.nota_pedido ? `Nota de pedido N° ${servicio.nota_pedido}` : ''}</span>
              <span>{servicio.prisma ? `Prisma: ${servicio.prisma}` : ''}</span>
            </div>
          )}

          {/* Inicio / término de servicio (en blanco para completar a mano) */}
          <div className="tk-fill">
            <span>Inicio de servicio:</span>
            <span className="tk-fill__line">{inicioServStr}</span>
          </div>
          <div className="tk-fill">
            <span>Término de servicio:</span>
            <span className="tk-fill__line">{terminoStr}</span>
          </div>

          <div className="tk-divider tk-divider--dashed" />

          {/* CLIENTE */}
          <div className="tk-section-title">CLIENTE</div>
          <div className="tk-line">
            <span className="tk-line__k">Nombre</span>
            <span className="tk-line__v">{servicio.cliente || '—'}</span>
          </div>
          {servicio.cliente_cedula && (
            <div className="tk-line">
              <span className="tk-line__k">C.I.</span>
              <span className="tk-line__v">{servicio.cliente_cedula}</span>
            </div>
          )}
          {servicio.telefono && (
            <div className="tk-line">
              <span className="tk-line__k">Teléfono</span>
              <span className="tk-line__v">{servicio.telefono}</span>
            </div>
          )}
          {servicio.modelo_vehiculo && (
            <div className="tk-line">
              <span className="tk-line__k">Vehículo</span>
              <span className="tk-line__v">
                {servicio.modelo_vehiculo}
                {servicio.tipo_vehiculo && servicio.tipo_vehiculo !== 'camion' ? ` (${servicio.tipo_vehiculo})` : ''}
              </span>
            </div>
          )}
          {servicio.km && (
            <div className="tk-line">
              <span className="tk-line__k">Km</span>
              <span className="tk-line__v">{servicio.km}</span>
            </div>
          )}
          <div className="tk-line">
            <span className="tk-line__k">Chapa</span>
            <span className="tk-line__v tk-line__v--plate">
              {servicio.chapa || '—'}{servicio.pais_chapa ? ` (${servicio.pais_chapa})` : ''}
            </span>
          </div>

          <div className="tk-divider tk-divider--dashed" />

          {/* SERVICIO — con columna M.I. (mecánico instalador) por servicio */}
          <div className="tk-section-title">SERVICIOS / PRODUCTOS</div>
          {Array.isArray(servicio.items) && servicio.items.length > 0 ? (
            <table className="tk-serv">
              <thead>
                <tr>
                  <th className="tk-serv-cod">Cód.</th>
                  <th>Descripción</th>
                  <th className="tk-serv-cant">Cant.</th>
                  <th className="tk-serv-mi">M.I.</th>
                </tr>
              </thead>
              <tbody>
                {servicio.items.map((it, i) => (
                  <tr key={i}>
                    <td className="tk-serv-cod">{it.codigo || '—'}</td>
                    <td className="tk-serv-desc">{it.descripcion}{it.detalle ? ` (${it.detalle})` : ''}</td>
                    <td className="tk-serv-cant">{it.cantidad}</td>
                    <td className="tk-serv-mi">{it.mecanico || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="tk-line">
              <span className="tk-line__k">Detalle</span>
              <span className="tk-line__v">{servicio.servicio_nombre || '—'}</span>
            </div>
          )}
          {tieneRuedas && (
            <div className="tk-line">
              <span className="tk-line__k">Ruedas</span>
              <span className="tk-line__v">{nombresRuedas(servicio.tipo_orden, servicio.ruedas).join(', ')}</span>
            </div>
          )}
          {servicio.observaciones && (
            <div className="tk-line">
              <span className="tk-line__k">Obs.</span>
              <span className="tk-line__v">{servicio.observaciones}</span>
            </div>
          )}

          {/* CUBIERTA COLOCADA — solo si hay ruedas; medida + marca a mano */}
          {tieneRuedas && (
            <>
              <div className="tk-divider tk-divider--dashed" />
              <div className="tk-section-title">CUBIERTA COLOCADA</div>
              <div className="tk-fill">
                <span>Medida:</span>
                <span className="tk-fill__line" />
              </div>
              <div className="tk-fill">
                <span>Marca:</span>
                <span className="tk-fill__line" />
              </div>
            </>
          )}

          <div className="tk-divider tk-divider--dashed" />

          {/* CUBIERTAS USADAS RETIRADAS — se completa a mano */}
          <div className="tk-section-title">CUBIERTAS USADAS RETIRADAS</div>
          <table className="tk-retiradas">
            <thead>
              <tr>
                <th className="tk-ret-cant">Cant</th>
                <th>Medida</th>
                <th className="tk-ret-aro">Aro</th>
                <th>Marca</th>
                <th className="tk-ret-sn">Sí</th>
                <th className="tk-ret-sn">No</th>
              </tr>
            </thead>
            <tbody>
              {[0, 1, 2, 3].map((i) => (
                <tr key={i}>
                  <td className="tk-ret-cant">&nbsp;</td>
                  <td>&nbsp;</td>
                  <td className="tk-ret-aro">&nbsp;</td>
                  <td>&nbsp;</td>
                  <td className="tk-ret-sn">&nbsp;</td>
                  <td className="tk-ret-sn">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="tk-ret-obs">
            <span>Obs.:</span>
            <span className="tk-ret-obs__line" />
            <span className="tk-ret-obs__line" />
          </div>

          <div className="tk-divider tk-divider--dashed" />

          {/* OPERADOR */}
          <div className="tk-section-title">VENDEDOR</div>
          <div className="tk-line">
            <span className="tk-line__k">Atendido por</span>
            <span className="tk-line__v">{servicio.operador_nombre || '—'}</span>
          </div>
          {servicio.operador_cedula && (
            <div className="tk-line">
              <span className="tk-line__k">C.I.</span>
              <span className="tk-line__v">{servicio.operador_cedula}</span>
            </div>
          )}

          <div className="tk-divider tk-divider--dashed" />

          {/* FIRMAS — se completan a mano */}
          <div className="tk-section-title">FIRMAS</div>
          <div className="tk-firmas">
            <div className="tk-firma"><span className="tk-firma__line" /><span className="tk-firma__lbl">Entregado por</span></div>
            <div className="tk-firma"><span className="tk-firma__line" /><span className="tk-firma__lbl">Recibido por</span></div>
            <div className="tk-firma"><span className="tk-firma__line" /><span className="tk-firma__lbl">Cajera</span></div>
            <div className="tk-firma"><span className="tk-firma__line" /><span className="tk-firma__lbl">Cliente</span></div>
          </div>

          <div className="tk-divider tk-divider--dashed" />

          {/* MENSAJE */}
          <div className="tk-message">
            CONSERVÁ ESTE TICKET
            <br />
            Serás llamado por altavoz cuando
            <br />
            tu vehículo esté listo.
          </div>

          <div className="tk-checker" aria-hidden="true" />

          {/* PROVEEDORES */}
          <div className="tk-providers">
            <div className="tk-providers__label">DISTRIBUIDOR OFICIAL</div>
            <div className="tk-providers__row">
              <span>BRIDGESTONE</span>
              <span>·</span>
              <span>FIRESTONE</span>
            </div>
            <div className="tk-providers__row">
              <span>TOYO TIRES</span>
              <span>·</span>
              <span>DURABLE</span>
            </div>
          </div>

          <div className="tk-divider" />

          {/* FOOTER */}
          <div className="tk-foot">
            <div>www.nassercubiertas.com</div>
            <div className="tk-foot__thanks">¡ GRACIAS POR SU CONFIANZA !</div>
          </div>

          {/* Barcode simulado */}
          <div className="tk-barcode" aria-hidden="true">
            <div className="tk-barcode__bars">
              {Array.from({ length: 44 }).map((_, i) => (
                <span key={i} style={{ width: `${1 + (i * 7) % 4}px` }} />
              ))}
            </div>
            <div className="tk-barcode__num">
              *{String(servicio.numero).padStart(6, '0')}*
            </div>
          </div>
        </div>

        {/* Acciones (no se imprimen) */}
        <div className="tk-actions no-print">
          <button className="tk-btn tk-btn--primary" onClick={() => window.print()} data-testid="btn-imprimir">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z"/>
            </svg>
            Imprimir ticket
          </button>
          <button className="tk-btn tk-btn--ghost" onClick={onClose} data-testid="btn-cerrar-ticket">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
