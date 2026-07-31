# Autocentro Nasser — Instrucciones de Deploy en Vercel

## 1. Configuración del proyecto en Vercel

En Vercel Dashboard → tu proyecto → **Settings**:

- **Framework Preset**: `Vite`
- **Root Directory**: `frontend` (si tu repo tiene el código en `/frontend`; si es la raíz, dejar vacío)
- **Build Command**: `yarn build` (auto-detectado)
- **Output Directory**: `dist` (auto-detectado)
- **Install Command**: `yarn install`

## 2. Variables de entorno (Firebase)

En **Settings → Environment Variables** agregá estas 6 variables (todos los ambientes: Production, Preview, Development):

```
VITE_FIREBASE_API_KEY=AIzaSyBGJj5BulQJpSU_PSC_bnBlGZ8RPtXHjso
VITE_FIREBASE_AUTH_DOMAIN=autocentro-nasser-matriz.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=autocentro-nasser-matriz
VITE_FIREBASE_STORAGE_BUCKET=autocentro-nasser-matriz.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=374353294443
VITE_FIREBASE_APP_ID=1:374353294443:web:b5553e6f06cf26d0cded2e
```

Después de agregarlas, hacé **Redeploy** para que tomen efecto.

## 3. Routing SPA (ya configurado)

El archivo `vercel.json` incluye el rewrite `"/(.*)"` → `/index.html` que hace que las rutas `/admin` y `/pantalla` funcionen al entrar directamente por URL o al refrescar.

## 4. Rutas de la aplicación

- `/` o `/operador` → Panel Operador
- `/admin` → Panel Administración
- `/pantalla` → Pantalla TV

## 5. Firebase — Dominios autorizados

En **Firebase Console → Authentication → Settings → Authorized domains** agregá el dominio de Vercel:
- `tu-app.vercel.app`
- Cualquier dominio custom que uses.
