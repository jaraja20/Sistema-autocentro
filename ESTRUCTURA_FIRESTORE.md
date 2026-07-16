# Estructura de Datos - Firestore

## Colecciones

### 1. `servicios_tipos` (Catálogo de servicios)
```
servicios_tipos/
  ├── tipo_001
  │   ├── nombre: "Cambio de Cubiertas"
  │   ├── descripcion: "Cambio completo de cubiertas"
  │   ├── activo: true
  │   └── timestamp: 2026-07-16
  └── tipo_002
      ├── nombre: "Alineación"
      ├── descripcion: "Alineación de ruedas"
      ├── activo: true
      └── timestamp: 2026-07-16
```

### 2. `operadores` (Personal del autocentro)
```
operadores/
  ├── op_001
  │   ├── nombre: "Juan García"
  │   ├── cedula: "12345678"
  │   ├── activo: true
  │   └── timestamp: 2026-07-16
  └── op_002
      ├── nombre: "Carlos López"
      ├── cedula: "87654321"
      ├── activo: true
      └── timestamp: 2026-07-16
```

### 3. `servicios` (Registro de servicios realizados)
```
servicios/
  ├── ticket_001
  │   ├── numero: 1
  │   ├── cliente: "Juan García"
  │   ├── cedula_cliente: "12345678"
  │   ├── chapa: "AB-123-CD"
  │   ├── operador_id: "op_001"
  │   ├── operador_nombre: "Juan García"
  │   ├── operador_cedula: "12345678"
  │   ├── servicio_tipo_id: "tipo_001"
  │   ├── servicio_nombre: "Cambio de Cubiertas"
  │   ├── monto: 150.00
  │   ├── estado: "en_proceso" | "culminado" | "entregado"
  │   ├── timestamp_inicio: 2026-07-16T10:30:00
  │   ├── timestamp_culminado: 2026-07-16T11:00:00
  │   ├── anuncios_hechos: 0
  │   └── marca_agua: "NASSER CUBIERTAS"
```

## Estados
- `en_proceso`: Servicio en progreso
- `culminado`: Servicio terminado, esperando retiro
- `entregado`: Cliente recogió el vehículo

## Índices Firestore (crear si es necesario)
- servicios: estado + timestamp_inicio (para reportes)
