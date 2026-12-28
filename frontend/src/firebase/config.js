import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

/**
 * Firebase client-side config.
 * Las claves API de Firebase para clientes web son identificadores públicos
 * del proyecto (no son secretas). La seguridad real la manejan las Firestore
 * Security Rules. Por eso usamos las env vars con fallback hardcodeado,
 * así la app funciona aunque falten variables de entorno en Vercel.
 */
// BASE PROVISORIA (28/12/2026): la original "autocentro-nasser-matriz" agotó la cuota
// diaria gratuita. Para volver a la original, restaurar el bloque ORIGINAL de abajo.
// ORIGINAL:
//   apiKey: "AIzaSyBGJj5BulQJpSU_PSC_bnBlGZ8RPtXHjso",
//   authDomain: "autocentro-nasser-matriz.firebaseapp.com",
//   projectId: "autocentro-nasser-matriz",
//   storageBucket: "autocentro-nasser-matriz.firebasestorage.app",
//   messagingSenderId: "374353294443",
//   appId: "1:374353294443:web:b5553e6f06cf26d0cded2e",
const firebaseConfig = {
  apiKey: "AIzaSyC2-h0-yobXBKLCjAboqnHMsAkbsFfaM0M",
  authDomain: "autocentro-nasser-matriz-26dee.firebaseapp.com",
  projectId: "autocentro-nasser-matriz-26dee",
  storageBucket: "autocentro-nasser-matriz-26dee.firebasestorage.app",
  messagingSenderId: "921815441481",
  appId: "1:921815441481:web:f66b9886f188c34eb21f98",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
