/**
 * Puerta de acceso simple para las vistas internas (Estadísticas / Historial).
 *
 * No reemplaza una autenticación real: el hash viaja dentro del bundle del
 * cliente, así que protege de miradas casuales del personal, no de alguien
 * técnico y decidido. Alcanza para "no depender de crear usuarios".
 *
 * La contraseña NO se guarda en texto plano: solo queda el SHA-256 de
 * (SALT + contraseña). Para cambiarla, generá un nuevo hash, por ejemplo:
 *   node -e "const c=require('crypto');console.log(c.createHash('sha256').update('nasser-autocentro-2026::'+'NUEVA').digest('hex'))"
 * y reemplazá HASH abajo.
 */
const SALT = 'nasser-autocentro-2026::';
// SHA-256 de (SALT + "nasserti")
const HASH = '5e4600deff8cb5dfd576c28971a8a42f30e607bb5b18eb26b16f2b51056e2050';
const SS_KEY = 'nasser_acceso_ok';

export async function hashClave(clave) {
  const data = new TextEncoder().encode(SALT + clave);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function verificarClave(clave) {
  try { return (await hashClave(clave)) === HASH; }
  catch { return false; }
}

export function estaDesbloqueado() {
  try { return sessionStorage.getItem(SS_KEY) === '1'; } catch { return false; }
}
export function desbloquear() {
  try { sessionStorage.setItem(SS_KEY, '1'); } catch { /* ignorar */ }
}
export function bloquear() {
  try { sessionStorage.removeItem(SS_KEY); } catch { /* ignorar */ }
}
