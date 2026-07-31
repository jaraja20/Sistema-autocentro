import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

/**
 * Firebase client-side config.
 * Las claves API de Firebase para clientes web son identificadores públicos
 * del proyecto (no son secretas). La seguridad real la manejan las Firestore
 * Security Rules. Por eso usamos las env vars con fallback hardcodeado,
 * así la app funciona aunque falten variables de entorno en Vercel.
 */
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBGJj5BulQJpSU_PSC_bnBlGZ8RPtXHjso",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "autocentro-nasser-matriz.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "autocentro-nasser-matriz",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "autocentro-nasser-matriz.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "374353294443",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:374353294443:web:b5553e6f06cf26d0cded2e",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
