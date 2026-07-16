# PRD — Autocentro Nasser

## Problema original
Sistema de espera de autocentro (Nasser Cubiertas) construido en Vite + React + Firebase Firestore. Cuenta con Panel de Operador, Panel de Administración y Pantalla de Espera para TV con anuncios por voz (TTS). El usuario pide:
- Mejorar la vista de los 3 paneles (admin, operador, espera) para que se vea elegante.
- Usar los proveedores oficiales como decoración: **Bridgestone, Firestone, Toyo Tires, Durable**.
- Mejorar la estructura del ticket en color negro (blanco/negro puro para impresora térmica).

## Stack técnico
- **Frontend**: Vite + React 18 + React Router v6, corre en puerto 3000 con `yarn start`.
- **Base de datos**: Firebase Firestore (proyecto `autocentro-nasser-matriz`, credenciales en `/app/frontend/.env`).
- **Backend**: stub FastAPI en puerto 8001 (el proyecto no depende de backend propio; usa Firebase directamente).
- **Estructura**: `/app/frontend/src/{pages,components,styles,firebase}/`.
- **Assets**: logos de proveedores en `/app/frontend/public/logos/{nasser.png, bridgestone.webp, firestone.png, toyo.webp, durable.png}`.

## Personas
- **Operador**: registra clientes, vehículos y servicios; genera tickets térmicos; marca servicios como listos/entregados.
- **Administrador**: gestiona catálogo de servicios, operadores y ve estadísticas mensuales.
- **Cliente en sala de espera**: mira la pantalla TV grande esperando ver su número/nombre.

## Rutas
- `/` y `/operador` → Panel operador
- `/admin` → Panel administración
- `/pantalla` → Pantalla de espera (TV, fullscreen)

## Sistema de diseño (nuevo)
- Colores oficiales Nasser: **blanco + rojo** (`--nasser-red: #c8102e`).
- Neutros premium: paleta warm (`--paper: #f6f4f0`, `--ink: #0a0a0f`).
- Tipografías: **Manrope** (body), **Space Grotesk** (display), **JetBrains Mono** (números/chapas).
- Componentes reutilizables:
  - `NasserBrand.jsx` — logo + wordmark.
  - `ProviderStrip.jsx` — franja de proveedores (variantes footer, header, compact, sidebar).

## Implementado (Jul 2026)
- ✅ Panel Operador rediseñado: header oscuro con métricas en vivo, form estructurado por fieldsets (Operador/Cliente/Servicio), preview ticket #, dropdown de operadores con búsqueda, historial reimprimible, lista de servicios activos con estados visuales (badges pulse).
- ✅ Panel Admin rediseñado: sidebar oscura con navegación, main claro, tabs Servicios/Operadores/Estadísticas, cards de estadística en rojo/dark/light, avatares para operadores, franja vertical de proveedores en sidebar.
- ✅ Pantalla TV rediseñada: fondo racing checkered animado + glow rojo, header con reloj/fecha, badge "SERVICIO LISTO" pulsante, número #TICKET gigante con animación glow, chapa en placa blanca marco negro, marquesina inferior con marcas, vista idle rotando entre logos de proveedores.
- ✅ Ticket térmico completamente rediseñado en blanco y negro puro:
  - Franjas checkered racing (imprimibles en negro).
  - Logo Nasser en marco negro.
  - Número en bloque negro invertido.
  - Fecha/hora inline, cliente con chapa en marco, sección TOTAL destacada.
  - Mensaje "CONSERVÁ ESTE TICKET" en recuadro.
  - Lista de proveedores oficiales (texto).
  - Código de barras simulado.
  - `@media print` optimizado para 80mm.
- ✅ Firebase configurado y funcional con credenciales del proyecto `autocentro-nasser-matriz`.
- ✅ TTS (Web Speech API) mantenido con corrección de bug de intervalo (usa `setInterval` en vez de `setTimeout` recursivo).

## Backlog (P0/P1/P2)
- P1: Autenticación para el panel de administración (actualmente accesible sin login).
- P1: Filtro por fecha/operador en estadísticas + gráfico de barras.
- P2: Exportar reportes mensuales a PDF/CSV.
- P2: Modo pantalla completa automático para `/pantalla` al detectar carga en TV.
- P2: Personalización de la duración de repetición del anuncio de voz (actualmente 3 min).
- P2: Página de detalle de ticket para historial extendido con búsqueda.

## Testing
- Verificación visual con screenshots de las 4 vistas (operador, admin, pantalla idle, pantalla ready, ticket modal).
- Flujo end-to-end validado: registrar operador → registrar servicio → generar ticket → marcar culminado → aparece en pantalla TV → entregar.
- Firebase Firestore live (colecciones `operadores`, `servicios_tipos`, `servicios`).
