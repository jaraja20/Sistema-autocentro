/**
 * Envuelve una sección y pide contraseña antes de mostrarla.
 * Una vez desbloqueada, queda abierta durante la sesión del navegador.
 */
import { useState } from 'react';
import { verificarClave, desbloquear, estaDesbloqueado, bloquear } from '../lib/acceso';
import '../styles/Acceso.css';

export default function AccesoProtegido({ children, titulo = 'Sección protegida' }) {
  const [ok, setOk] = useState(estaDesbloqueado());
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [verificando, setVerificando] = useState(false);

  if (ok) {
    return (
      <div className="acc-wrap">
        <div className="acc-barra">
          <span className="acc-barra__ok">🔓 Acceso habilitado</span>
          <button type="button" className="acc-barra__lock" onClick={() => { bloquear(); setOk(false); setClave(''); }}>
            Bloquear
          </button>
        </div>
        {children}
      </div>
    );
  }

  const enviar = async (e) => {
    e.preventDefault();
    setVerificando(true);
    const valido = await verificarClave(clave);
    setVerificando(false);
    if (valido) { desbloquear(); setOk(true); setError(''); }
    else { setError('Contraseña incorrecta'); setClave(''); }
  };

  return (
    <div className="acc" data-testid="acceso-protegido">
      <form className="acc-box" onSubmit={enviar}>
        <div className="acc-icon" aria-hidden="true">🔒</div>
        <h2>{titulo}</h2>
        <p>Ingresá la contraseña para ver esta sección.</p>
        <input
          type="password"
          autoFocus
          placeholder="Contraseña"
          value={clave}
          onChange={(e) => { setClave(e.target.value); setError(''); }}
          data-testid="acc-input"
        />
        {error && <div className="acc-error" data-testid="acc-error">{error}</div>}
        <button type="submit" className="ad-btn ad-btn--primary acc-btn" disabled={verificando || !clave}>
          {verificando ? 'Verificando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
