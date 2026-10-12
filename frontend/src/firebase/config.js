import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

/**
 * Firebase client-side config.
 * Las claves API de Firebase para clientes web son identificadores públicos
 * del proyecto (no son secretas). La seguridad real la manejan las Firestore
 * Security Rules. Por eso usamos las env vars con fallback hardcodeado,
 * así la app funciona aunque falten variables de entorno en Vercel.
 */
// Valores fijos del proyecto "autocentro-nasser-matriz" (no dependen de Vercel)
const firebaseConfig = {
  apiKey: "AIzaSyBGJj5BulQJpSU_PSC_bnBlGZ8RPtXHjso",
  authDomain: "autocentro-nasser-matriz.firebaseapp.com",
  projectId: "autocentro-nasser-matriz",
  storageBucket: "autocentro-nasser-matriz.firebasestorage.app",
  messagingSenderId: "374353294443",
  appId: "1:374353294443:web:b5553e6f06cf26d0cded2e",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
