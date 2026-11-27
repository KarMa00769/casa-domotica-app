# Contratos iniciales de integración

Versión 1.0 · 21 de octubre de 2026. Complementa [la arquitectura](arquitectura.md). Los contratos siguientes son la base del diseño; se convertirán en OpenAPI y esquemas versionados durante la implementación.

## 1. Reglas comunes

- API pública bajo `/api/v1`, a través de API Management. Los endpoints internos no se publican como rutas de control del usuario.
- Autenticación y autorización por servicio y recurso. Toda respuesta de estado incluye su fecha de actualización.
- Horas UTC en ISO 8601; identificadores opacos. El dispositivo se determina mediante el contexto autenticado, no mediante un `houseId` libre en el JSON.
- Una orden genera `commandId` y estado consultable. HTTP 202 significa solicitud aceptada, no actuador ejecutado.
- Estados de orden: `pending`, `executed`, `rejected`, `expired`, `failed`, `unknown`. `unknown` permite resolver una respuesta perdida sin repetir una apertura.
- Crear operaciones sensibles admite una clave de idempotencia. Repetir una petición con la misma clave y contenido devuelve el mismo resultado lógico.
- Errores HTTP con formato Problem Details, código de negocio y `correlationId`; sin credenciales ni imágenes.

## 2. API de la app

| Servicio | Método y ruta relativa a `/api/v1` | Propósito |
|---|---|---|
| Identidad | `POST /identity/auth/login` | Crear sesión. |
| Identidad | `POST /identity/auth/refresh` | Rotar token de renovación. |
| Identidad | `POST /identity/auth/logout` | Revocar renovación de la sesión. |
| Identidad | `GET /identity/me` | Usuario y casas autorizadas. |
| Identidad | `POST /identity/houses/{id}/members` | Invitar/asignar miembro, solo con permiso administrativo. |
| Casa | `GET /home/houses/{id}/status` | Estado reciente de los dispositivos. |
| Casa | `GET /home/houses/{id}/telemetry` | Lecturas con filtro y paginación. |
| Casa | `GET /home/houses/{id}/rooms` | Habitaciones y zonas. |
| Casa | `POST /home/lights/{id}/commands` | Solicitar encendido/apagado; no acepta apertura de puerta. |
| Casa | `PUT /home/lights/{id}/configuration` | Modo automático/manual y umbrales. |
| Casa | `GET /home/commands/{id}` | Resultado de una orden. |
| Casa | `GET /home/houses/{id}/location` | Coordenadas y contexto de mapa autorizado. |
| Seguridad | `POST /security/houses/{id}/arming-commands` | Solicitar armar/desarmar y comprobar permiso vigente. |
| Seguridad | `POST /security/authorized-persons` | Registrar una persona y su permiso de acceso. |
| Seguridad | `POST /security/authorized-persons/{id}/enrollment` | Registrar imágenes/referencia en Face API. |
| Seguridad | `DELETE /security/authorized-persons/{id}` | Revocar y solicitar limpieza del registro facial. |
| Seguridad | `POST /security/doors/{id}/open` | Apertura manual autorizada. |
| Seguridad | `GET /security/houses/{id}/access-attempts` | Historial facial y de aperturas manuales. |
| Seguridad | `GET /security/houses/{id}/incidents` | Incidentes con paginación. |
| Seguridad | `POST /security/cameras/{id}/captures` | Solicitar captura. |
| Seguridad | `POST /security/captures/{id}/analysis` | Solicitar Vision para una captura autorizada. |
| Seguridad | `GET /security/captures/{id}/download` | Acceso temporal a una imagen autorizada. |
| Seguridad | `POST /security/cameras/{id}/sessions` | Crear sesión de video autenticada. |
| Seguridad | `DELETE /security/camera-sessions/{id}` | Solicitar cierre de sesión de video. |
| Seguridad | `PUT /security/houses/{id}/preferences` | Habilitar evidencias y análisis automático. |
| Notificaciones | `PUT /notifications/houses/{id}/preferences` | Configurar avisos y destino de correo verificado. |
| Notificaciones | `POST /notifications/test-email` | Solicitar correo de prueba iniciado por el usuario. |
| Notificaciones | `GET /notifications/{id}` | Estado del envío. |
| Asistente | `POST /assistant/messages` | Consultar datos autorizados y generar una respuesta. |

Las rutas de negociación SignalR se sirven por los servicios correspondientes. El cliente conecta al endpoint temporal devuelto de Azure SignalR, no envía WebSockets a través del gateway REST.

## 3. API interna

| Propietario | Operación | Quién la puede usar |
|---|---|---|
| Identidad | Consultar autorización vigente para usuario/casa/acción. | Servicios de negocio con identidad propia. |
| Casa | `POST /internal/devices/{id}/door-open-commands` | Solo Seguridad; valida asociación del dispositivo y permiso de servicio. |
| Casa | `POST /internal/devices/{id}/security-mode-commands` | Solo Seguridad. |
| Casa | `POST /internal/cameras/{id}/capture-commands` | Solo Seguridad. |
| Casa | `POST /internal/devices/{id}/video-start-commands` | Solo Seguridad, con sesión vigente. |
| Casa y Seguridad | Consultas limitadas de estado e historial por casa. | Asistente con contexto del usuario verificado; sin acceso general a todas las casas. |

Las APIs internas autentican al llamador y el propósito, además del permiso del usuario cuando corresponde. No aceptar como suficiente una cabecera de texto con el nombre del servicio.

## 4. Mensajes del dispositivo

Sobre común de telemetría emitida por la Pi:

```json
{
  "schemaVersion": 1,
  "type": "MotionDetected",
  "eventId": "uuid-evento",
  "correlationId": "uuid-flujo",
  "occurredAtUtc": "2026-10-21T18:00:00Z",
  "payload": {
    "roomId": "sala",
    "securityModeApplied": "armed",
    "configurationVersion": 7
  }
}
```

Este ejemplo no autentica por sí solo un dispositivo. Home Functions obtiene la identidad de la conexión de IoT Hub y verifica que habitación, sensor y archivo correspondan a su casa. La Pi usa su configuración efectivamente aplicada, no una intención pendiente de la app.

| Tipo | Contenido principal | Efecto |
|---|---|---|
| `TelemetryReported` | Sensor, valor, unidad y versión. | Histórico de Casa y resumen de estado. |
| `MotionDetected` | Habitación y modo efectivo al ocurrir. | Evento validado que podrá producir incidente. |
| `CaptureUploaded` | ID de captura, referencia privada de Blob y solicitud asociada. | Verificar archivo y notificar disponibilidad. |
| `AccessRequested` | Intento facial, captura y vencimiento. | Derivar intento vigente a Seguridad. |
| `CommandResult` | Orden, resultado, estado aplicado y hora. | Reconciliar resultado con el comando persistido. |

## 5. Eventos de negocio por Service Bus

Topic inicial `house-events-v1`, con suscripciones durables y filtros por tipo. Se podrá dividir por dominio cuando exista una necesidad medida. Se usa Standard por el soporte de topics.

| Evento | Publicador | Consumidores principales |
|---|---|---|
| `HouseMembershipChanged` | Identidad | Casa, Seguridad y Notificaciones: proyecciones de acceso. |
| `DeviceStateChanged` | Casa | Seguridad, cuando necesita reflejar estado físico aplicado. |
| `MotionDetected` | Casa, después de validar el evento de IoT Hub | Seguridad. |
| `CaptureAvailable` | Casa, después de validar archivo/origen | Seguridad. |
| `AccessRequested` | Casa | Seguridad en una suscripción separada de Vision. |
| `AccessRecorded` | Seguridad | Notificaciones, según preferencias. |
| `SecurityIncidentCreated` | Seguridad | Notificaciones. |
| `NotificationDeliveryUpdated` | Notificaciones | Consumidores que necesiten mostrar el resultado, sin duplicar la propiedad del envío. |

El sobre de negocio añade `houseId`, `sourceDeviceId` si aplica y `receivedAtUtc`, asignados por el servicio de confianza. Conservar `occurredAtUtc` del origen y `causationId` para correlacionar transformaciones. Los consumidores no esperan un orden global ni una entrega única.

Capturas e intentos pueden llegar en distinto orden: Seguridad persiste el intento o la referencia, espera la condición faltante hasta el vencimiento y expira el trabajo si no se completa. No pierde el incidente por ese retraso.

## 6. Órdenes hacia la Pi

```json
{
  "commandId": "uuid-orden",
  "type": "OpenDoor",
  "attemptId": "uuid-intento",
  "issuedAtUtc": "2026-10-21T18:00:02Z",
  "expiresAtUtc": "2026-10-21T18:00:10Z",
  "payload": {
    "doorId": "principal",
    "durationMs": 1500
  }
}
```

Las fechas y duración son ilustrativas; los límites se fijan al medir el prototipo. La Pi mantiene el reloj sincronizado y rechaza aperturas cuando no puede evaluar vigencia con confianza. Conserva `commandId` en almacenamiento persistente para resistir reentregas y reinicios.

- Métodos directos: `SetLight`, `SetSecurityMode`, `CaptureImage`, `StartVideoSession`, `StopVideoSession`, `OpenDoor`.
- Device twin: umbrales, modo de iluminación, intervalo de resúmenes y versiones de configuración; publicar la versión realmente aplicada.
- No guardar una apertura en propiedades deseadas ni reintentarlas automáticamente tras una respuesta ambigua.
- La respuesta inmediata del método y el evento `CommandResult` deben ser consistentes con el mismo `commandId`. Ante una discrepancia, conservar el estado desconocido y reconciliar.

## 7. Límites de la primera entrega

Una casa y una sesión de video simultánea como base de dimensionamiento. Telemetría periódica agrupada y eventos de seguridad inmediatos, con frecuencia fijada según cuota. Historial paginado, capturas privadas, intentos faciales con vencimiento y consultas de texto con contexto acotado. Las capturas no viajan dentro de Service Bus ni IoT Hub.
