# 🔧 Sistema de Autocentro Nasser

Sistema completo de gestión de espera para autocentro/taller de mantenimiento de vehículos con pantalla de espera inteligente y anuncios por voz.

## ✨ Características

✅ Interfaz del operador para registrar clientes y vehículos  
✅ Pantalla de espera (TV) con actualizaciones en tiempo real  
✅ Anuncio por voz automático al marcar servicio como culminado  
✅ Repetición de anuncio después de 3 minutos  
✅ Sistema de estados: En proceso → Culminado → Entregado  
✅ Base de datos Firebase Firestore para persistencia  
✅ 100% Gratuito - Desplegable en Vercel  

## 🚀 Instalación

### Requisitos previos
- Node.js 16+ instalado
- npm o yarn

### Pasos de instalación

1. **Entra a la carpeta del proyecto**
```bash
cd autocentro-nasser
```

2. **Instala las dependencias**
```bash
npm install
```

3. **Inicia el servidor de desarrollo**
```bash
npm run dev
```

4. **Accede a la aplicación**
- Interfaz operador: http://localhost:5173/operador
- Pantalla TV: http://localhost:5173/pantalla

## 📋 Cómo usar

### Para el operador (Tablet/Notebook)

1. Ingresa el nombre del cliente
2. Ingresa la chapa del vehículo
3. El número de ticket se asigna automáticamente
4. Haz clic en "Registrar Servicio"
5. Cuando el servicio esté listo, haz clic en "Marcar Culminado"
6. El sistema anunciará automáticamente en la pantalla de TV
7. Una vez entregado, haz clic en "Entregar"

### Para la pantalla de espera (TV)

1. Abre http://tu-ip:5173/pantalla en un navegador o Smart TV
2. Pon en pantalla completa (F11 o botón de pantalla completa)
3. El sistema mostrará automáticamente:
   - Número de ticket
   - Nombre del cliente
   - Chapa del vehículo
   - Anuncio por voz

## 🔧 Configuración de Firebase

El proyecto ya está configurado con Firebase. Si quieres cambiar el proyecto:

1. Ve a [Firebase Console](https://console.firebase.google.com/)
2. Crea un nuevo proyecto
3. Copia tu firebaseConfig
4. Reemplaza los valores en `src/firebase/config.js`

## 📦 Despliegue en Vercel

### Opción 1: Desde GitHub

1. Sube tu repositorio a GitHub
2. Ve a [Vercel](https://vercel.com)
3. Haz clic en "New Project"
4. Selecciona tu repositorio
5. Vercel detectará Vite automáticamente
6. ¡Hecho! Tu app estará en línea

### Opción 2: Deploy desde línea de comandos

```bash
npm install -g vercel
vercel
```

## 📱 Estructura del proyecto

```
autocentro-nasser/
├── src/
│   ├── firebase/
│   │   └── config.js          # Configuración de Firebase
│   ├── pages/
│   │   ├── Operador.jsx       # Interfaz del operador
│   │   └── Pantalla.jsx       # Pantalla de TV
│   ├── styles/
│   │   ├── Operador.css       # Estilos operador
│   │   └── Pantalla.css       # Estilos pantalla
│   ├── App.jsx                # Rutas principales
│   └── main.jsx               # Punto de entrada
├── package.json               # Dependencias
└── vite.config.js            # Configuración Vite
```

## 🗄️ Estructura de datos (Firestore)

Colección: `servicios`

```javascript
{
  numero: 1,                    // Número de ticket
  cliente: "Juan García",       // Nombre del cliente
  chapa: "AB-123-CD",          // Chapa del vehículo
  estado: "en_proceso",        // Estado actual
  timestamp_inicio: Date,      // Hora de registro
  timestamp_culminado: Date,   // Hora de culminación
  anuncios_hechos: 0           // Contador de anuncios
}
```

Estados disponibles:
- `en_proceso` - El servicio está en proceso
- `culminado` - Servicio terminado, esperando retiro
- `entregado` - Cliente recogió el vehículo

## 🔊 Sistema de voz

El sistema usa Web Speech API (nativo del navegador):
- ✅ No requiere instalación adicional
- ✅ Funciona sin conexión a internet
- ✅ Soporta español latino
- ✅ Personalizable en `src/pages/Pantalla.jsx`

## ⚙️ Personalización

### Cambiar idioma de voz
En `src/pages/Pantalla.jsx`, línea ~50:
```javascript
utterance.lang = 'es-MX'; // Cambiar a es-MX, es-AR, etc.
```

### Cambiar tiempo de repetición
En `src/pages/Pantalla.jsx`, línea ~56:
```javascript
setTimeout(() => {
  anunciarVoz(servicio);
}, 3 * 60 * 1000); // Cambiar 3 minutos a lo que necesites
```

### Cambiar colores
- Operador: Edita `src/styles/Operador.css`
- Pantalla TV: Edita `src/styles/Pantalla.css`

## 🆘 Troubleshooting

### La voz no funciona
- Verifica que los parlantes estén encendidos
- Comprueba el volumen del navegador
- Algunos navegadores requieren interacción del usuario primero

### Firebase no conecta
- Verifica tu conexión a internet
- Comprueba que las credenciales en `config.js` sean correctas
- Asegúrate de que Firebase Firestore esté habilitado

### La pantalla no se actualiza
- Recarga la página
- Asegúrate de que ambos dispositivos estén en la misma red
- Verifica la consola del navegador (F12) para errores

## 📝 Licencia

Este proyecto es de código abierto para uso interno de Nasser Cubiertas.

## 📞 Soporte

Para problemas o sugerencias, contacta al equipo de desarrollo.

---

**Versión:** 1.0.0  
**Última actualización:** Julio 2026
