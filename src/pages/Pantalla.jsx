import { useEffect, useState } from 'react';
import { db } from '../firebase/config';
import { collection, onSnapshot, query, where, updateDoc, doc } from 'firebase/firestore';
import '../styles/Pantalla.css';

export default function Pantalla() {
  const [servicios, setServicios] = useState([]);
  const [anunciados, setAnunciados] = useState(new Map()); // Map para guardar timeouts

  useEffect(() => {
    // Escuchar servicios en estado "culminado"
    const q = query(
      collection(db, 'servicios'),
      where('estado', '==', 'culminado')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const nuevos = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setServicios(nuevos);
    });

    return () => {
      unsubscribe();
      // Limpiar todos los timeouts al desmontar
      anunciados.forEach((timeoutId) => clearTimeout(timeoutId));
    };
  }, []);

  useEffect(() => {
    const serviciosActuales = new Set(servicios.map(s => s.id));

    // Limpiar timeouts de servicios que ya no existen
    const nuevosAnunciados = new Map();
    anunciados.forEach((timeoutId, servicioId) => {
      if (serviciosActuales.has(servicioId)) {
        nuevosAnunciados.set(servicioId, timeoutId);
      } else {
        clearTimeout(timeoutId);
      }
    });

    servicios.forEach((servicio) => {
      // Si no se ha anunciado aún
      if (!nuevosAnunciados.has(servicio.id)) {
        anunciarVoz(servicio);

        // Repetir después de 3 minutos
        const timeoutId = setTimeout(() => {
          setServicios(lista => {
            const aun_existe = lista.find(s => s.id === servicio.id);
            if (aun_existe) {
              anunciarVoz(servicio);
            }
            return lista;
          });
        }, 3 * 60 * 1000);

        nuevosAnunciados.set(servicio.id, timeoutId);
      }
    });

    setAnunciados(nuevosAnunciados);

    return () => {
      nuevosAnunciados.forEach((timeoutId) => clearTimeout(timeoutId));
    };
  }, [servicios]);

  const anunciarVoz = (servicio) => {
    const texto = `Ticket número ${servicio.numero}. ${servicio.cliente}. Su vehículo está listo.`;
    
    // Usar Web Speech API
    try {
      const utterance = new SpeechSynthesisUtterance(texto);
      utterance.lang = 'es-ES';
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.volume = 1;
      
      window.speechSynthesis.cancel(); // Cancelar cualquier anuncio anterior
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      console.error('Error en síntesis de voz:', error);
    }
  };

  return (
    <div className="pantalla-completa">
      {servicios.length === 0 ? (
        <div className="sin-servicios-display">
          <p>⏳ Esperando servicios...</p>
        </div>
      ) : (
        servicios.map((srv) => (
          <div key={srv.id} className="ticket-display">
            <div className="ticket-number">
              <h1>TICKET #{srv.numero}</h1>
            </div>
            
            <div className="ticket-info">
              <div className="cliente-name">
                <h2>{srv.cliente}</h2>
              </div>
              
              <div className="chapa-display">
                <p>🚗 {srv.chapa}</p>
              </div>
            </div>

            <div className="estado-callado">
              <p>✓ SERVICIO LISTO</p>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
