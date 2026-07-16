import { useEffect } from 'react';
import '../styles/Ticket.css';

export default function Ticket({ servicio, onClose }) {
  useEffect(() => {
    if (servicio) {
      // Auto-print al abrir
      setTimeout(() => {
        window.print();
      }, 500);
    }
  }, [servicio]);

  if (!servicio) {
    return <div>Cargando...</div>;
  }

  return (
    <div className="ticket-modal-overlay" onClick={onClose}>
      <div className="ticket-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ticket-content">
          {/* TICKET IMPRIMIBLE (80mm ancho) */}
          <div className="thermal-ticket">
            {/* Header */}
            <div className="ticket-header-section">
              <h3 className="ticket-empresa">NASSER CUBIERTAS</h3>
              <p className="ticket-subtitulo">AUTOCENTRO</p>
            </div>

            {/* Línea separadora */}
            <div className="ticket-separator"></div>

            {/* Número de ticket grande */}
            <div className="ticket-numero-section">
              <span className="ticket-label">TICKET</span>
              <h1 className="ticket-numero">#{servicio.numero}</h1>
            </div>

            {/* Línea separadora */}
            <div className="ticket-separator"></div>

            {/* Información cliente */}
            <div className="ticket-info-section">
              <div className="ticket-row">
                <span className="ticket-label">CLIENTE:</span>
                <span className="ticket-valor">{servicio.cliente}</span>
              </div>
              <div className="ticket-row">
                <span className="ticket-label">CHAPA:</span>
                <span className="ticket-valor">{servicio.chapa}</span>
              </div>
            </div>

            {/* Línea separadora */}
            <div className="ticket-separator"></div>

            {/* Información servicio */}
            <div className="ticket-info-section">
              <div className="ticket-row">
                <span className="ticket-label">SERVICIO:</span>
                <span className="ticket-valor">{servicio.servicio_nombre}</span>
              </div>
              <div className="ticket-row">
                <span className="ticket-label">MONTO:</span>
                <span className="ticket-valor">${servicio.monto?.toFixed(2) || '0.00'}</span>
              </div>
            </div>

            {/* Línea separadora */}
            <div className="ticket-separator"></div>

            {/* Información operador */}
            <div className="ticket-info-section">
              <div className="ticket-row">
                <span className="ticket-label">OPERADOR:</span>
                <span className="ticket-valor">{servicio.operador_nombre}</span>
              </div>
              <div className="ticket-row">
                <span className="ticket-label">CÉD:</span>
                <span className="ticket-valor">{servicio.operador_cedula}</span>
              </div>
            </div>

            {/* Línea separadora */}
            <div className="ticket-separator"></div>

            {/* Fecha y hora */}
            <div className="ticket-info-section">
              <div className="ticket-row">
                <span className="ticket-label">HORA:</span>
                <span className="ticket-valor">
                  {servicio.timestamp_inicio?.toDate?.().toLocaleTimeString() || '-'}
                </span>
              </div>
            </div>

            {/* Línea separadora */}
            <div className="ticket-separator"></div>

            {/* Marca de agua */}
            <div className="ticket-marca-agua">
              <p>✓ NASSER CUBIERTAS</p>
              <p>✓ Distribuidor Bridgestone</p>
              <p>✓ Firestone • Toyo Tires</p>
            </div>

            {/* Mensaje de retiro */}
            <div className="ticket-footer">
              <p className="ticket-mensaje">
                ¡GUARDE SU TICKET!<br/>
                Será llamado cuando su servicio esté listo.
              </p>
            </div>
          </div>

          {/* Botones de acción */}
          <div className="ticket-actions">
            <button className="btn-print" onClick={() => window.print()}>
              🖨️ Imprimir
            </button>
            <button className="btn-close" onClick={onClose}>
              ✕ Cerrar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
