# Auditoría técnica del repositorio `integrador9nocuatri` (Casa Domótica)

Fecha de auditoría: 17 de noviembre de 2026  
Alcance: Revisión estática de solo lectura sobre documentación, backend, aplicación móvil, contratos, agente de Raspberry Pi, simulación y scripts de despliegue/verificación. No se ejecutaron suites de pruebas ni se accedió a valores de `secrets/`, `.env.local` o `local.settings.json`.

> **Advertencia sobre el estado de la carpeta:** Según [TRASPASO_OPENCODE.md](../../TRASPASO_OPENCODE.md), la fuente de verdad de la aplicación móvil y los avances de la etapa 5 es la copia `/Users/karma007/github/casa-domotica-app` (rama `main`, fusión `0e35af3`), la cual quedó fuera del alcance de esta auditoría por permisos de sistema.
> - En `/Users/karma007/integrador9nocuatri`, el **backend sí incluye la etapa 5** (endpoints de video en [VideoEndpoints.cs](../../backend/Home/src/CasaDomotica.Home.Api/VideoEndpoints.cs) y migración `005_private_video.sql`).
> - En cambio, los **contratos y la app móvil en esta carpeta permanecen en etapa 4**: no existe `StartVideo` en `contracts/`, hay 30 esquemas en `contracts/v1/schemas` (en lugar de los 37 documentados para etapa 5), y `mobile-app/casa-domotica/src/core/api.ts` aún no incorpora los métodos de video.
> - El repositorio Git local no tiene remoto configurado y mantiene múltiples cambios y archivos nuevos sin commit.
> - Falta `scripts/test-live-video.py` en disco, aunque la documentación lo referencia.

---

## 1. Arquitectura y flujo de datos actual

```mermaid
flowchart LR
  subgraph Dispositivo
    A["casa-pi (Python)<br/>HW simulado, QEMU Pi 3"]
  end
  A -- "D2C: TelemetryReported, MotionDetected,<br/>AccessRequested, CommandResult (v1)" --> H[IoT Hub]
  H -- "consumer group home-functions-v1" --> F["Home.Functions<br/>IngestIoTEvents"]
  F -- "inválidos" --> Q[(Blob iot-quarantine)]
  F -- "POST /api/v1/internal/device-events<br/>aserción ES256" --> HOME["Home API"]
  HOME --> HDB[(HomeDb)]
  HOME -- "Outbox" --> SB["Service Bus<br/>house-events-v1"]
  SB -- "security-v1" --> SEC["Security API + worker"]
  SB -. "notifications-v1 (sin consumidor)" .-> X(("?"))
  SEC --> SDB[(SecurityDb)]
  APP["App Expo"] -- "REST + Bearer" --> ID["Identity"]
  APP -- REST --> HOME
  APP -- REST --> SEC
  APP -- REST --> AS["Assistant"]
  AS --> ID & HOME & OAI[Azure OpenAI]
  HOME -- "authz/check (token de servicio)" --> ID
  HOME -- "Método directo = tipo de orden" --> H --> A
  HOME -. "SignalR stateChanged (sin cliente en app)" .-> APP
```

### Flujo de telemetría y eventos (casa → app)
1. El agente Python (`casa-pi`) construye el sobre v1 en `src/casa_pi/models.py`, lo persiste en un outbox de SQLite (`src/casa_pi/persistence/sqlite.py`) y lo envía por MQTT hacia Azure IoT Hub mediante un hilo de red dedicado (`src/casa_pi/transport/iot.py`).
2. La Azure Function `IngestIoTEvents` (`backend/Home.Functions/IoTIngestion.cs`) lee el evento desde Event Hub (`home-functions-v1`), extrae el `deviceId` de la propiedad autenticada del sistema `iothub-connection-device-id`, valida el contrato con `DeviceEvents.Parse` y lo reenvía a Home mediante `POST /api/v1/internal/device-events` usando una aserción JWT firmada con ES256 (`service:home-functions`). Los eventos inválidos o rechazados se almacenan en el contenedor privado `iot-quarantine`.
3. `Home` (`DeviceIngestion.cs`) ejecuta una transacción serializable para registrar el evento en `HomeInbox` (deduplicación), guardar telemetría en `HomeTelemetry`, actualizar la proyección de luces (`LightStateProjection`) o estado de órdenes, y encolar un evento de negocio en `HomeOutbox`.
4. `OutboxWorker` publica los eventos en el topic `house-events-v1` de Azure Service Bus.
5. `SecurityBusWorker` (`backend/Security/src/CasaDomotica.Security.Infrastructure/SecurityBusWorker.cs`) consume la suscripción `security-v1` y persiste actividad, incidentes y metadatos de capturas en `SecurityDb`. La suscripción `notifications-v1` no tiene consumidor implementado aún.
6. La app móvil **hace polling cada 15 segundos** (`src/core/state.tsx`) a `GET /api/v1/houses/{houseId}/status` y recarga al volver a primer plano, dado que aún no tiene cliente SignalR conectado.

### Flujo de órdenes (app → casa)
1. La app envía `POST /api/v1/houses/{houseId}/lights/{lightId}/commands` o `POST /api/v1/houses/{houseId}/resources/{resourceId}/commands` con `idempotencyKey`.
2. `Home` autoriza la acción contra `Identity` (`POST /api/v1/identity/internal/authz/check`), valida la asociación y frescura del recurso/dispositivo en `SqlHomeRuntime` y persiste la orden con secuencia monotónica y vencimiento acotado.
3. `CommandWorker` invoca `DeviceDispatcher.DispatchNextAsync`, reclama atómicamente la orden en BD (para no reenviar acciones físicas ambiguas) e invoca el método directo en IoT Hub con el nombre igual al tipo de orden (`SetLight`, `SetLightingMode`, `SetSecurityMode`, `OpenDoor`, `CaptureImage`, `StartVideo`).
4. El agente responde HTTP `202` únicamente como confirmación de recepción en cola (`AdmissionQueue`), ejecuta en el hilo principal y emite el resultado final `CommandResult` por telemetría D2C.
5. `Home` reconcilia la orden al recibir el `CommandResult` y la app consulta el resultado mediante `GET /api/v1/commands/{commandId}` o `GET /api/v1/houses/{houseId}/commands/by-key/{key}`.

### Flujos de capturas y video privado
- **Capturas:** Al despachar `CaptureImage`, `Home` genera un token temporal (guardando solo el hash en `HomeCaptureJobs`) y entrega `uploadUrl` + `uploadToken`. El dispositivo sube la imagen binaria (`JPEG`/`PNG`, máx. 5 MiB) a `POST /internal/captures/{captureId}/upload` (contenedor Blob `captures`) y emite `CaptureUploaded`. `Security` sirve el contenido autenticado con `Cache-Control: private, no-store` y orquesta el análisis con Azure Vision.
- **Video privado:** `StartVideo` crea una sesión exclusiva por casa en `HomeVideoSessions` (180 s) y entrega ticket de productor. El dispositivo sube segmentos MPEG-TS secuenciales (`POST /internal/video/{sessionId}/segments/{sequence}`) y ventana de playlist (`POST /internal/video/{sessionId}/playlist`). `Home` genera el manifiesto HLS relativo y sirve playlist/segmentos bajo autorización `home:read`.

### Herramientas auxiliares independientes
- `monitorear-sensores.py`: ejecuta `az iot hub monitor-events` directamente sobre `i9n-karma-iothub` / `raspberry-sim`. Es una utilidad de consola para demostraciones; no pasa por el backend.
- `documentacion/simulacion/wokwi-pico-w/main.py`: simulación autónoma en MicroPython para Raspberry Pi Pico W sin conectividad de red.

---

## 2. Inventario de lo ya implementado (Funcional)

| Módulo | Componentes y capacidades codificadas |
|---|---|
| **Identity** (`.NET 10`, Clean Architecture) | - Endpoints públicos: `POST /api/v1/identity/auth/login`, `refresh`, `logout`, `GET /me`, `GET /.well-known/jwks.json`.<br>- Endpoints internos: `POST /internal/token` (intercambio de aserción ES256 con protección anti-replay en tabla `IdentityAssertions`) y `POST /internal/authz/check`.<br>- Seguridad: contraseñas PBKDF2, JWT ES256 con audiencias explícitas (`Identity.Public`, `Identity.Internal`, `Home.Public`, `Security.Public`), sesiones revocables, rotación de refresh tokens.<br>- Rate limiting separado entre autenticación de usuarios (`authentication`, 10/min) y servicios (`service-authentication`, 60/min).<br>- Matriz de autorización `admin` / `resident` (`AuthorizeUser.cs`) y aislamiento de permisos por cliente de servicio (`ServiceAuthorization.cs`).<br>- Operación CLI: `--migrate`, `--provision-runtime`, `--bootstrap-admin` (migración `001_identity.sql`). |
| **Home** (`.NET 10`, Clean Architecture) | - Endpoints de lectura y órdenes: `/status`, `/lights/{lightId}/commands`, `/resources`, `/resources/{resourceId}/commands`, `/commands/{commandId}`, `/commands/by-key/{key}`, `/telemetry`, `/security`.<br>- Ingesta y subida interna: `/api/v1/internal/device-events`, `/internal/captures/{captureId}/upload` (validación de firma/tipo/tamaño/ETag), `/internal/video/{sessionId}/segments/{sequence}` y `/playlist`.<br>- Video público: `POST/GET/DELETE /api/v1/houses/{houseId}/video/sessions/...`, `playlist.m3u8` y `segments/{sequence}.ts`.<br>- Workers en segundo plano: `CommandWorker`, `OutboxWorker`, `VideoCleanupWorker`.<br>- SignalR Hub `/hubs/home` con Azure SignalR Service (`SignalRStateNotifier` envía `stateChanged` / `permissionRevoked`).<br>- Operación CLI: `--migrate`, `--provision-runtime`, `--bind-device`, `--bind-resource` (migraciones `001` a `005`). |
| **Home.Functions** (`.NET 10` Isolated) | - `IngestIoTEvents` con `EventHubTrigger` (`%IoTConsumerGroup%`), validación de contrato `DeviceEvents.Parse`, envío autenticado con JWT ES256 hacia `Home` y retención en Blob `iot-quarantine` para mensajes inválidos o rechazados. |
| **Security** (`.NET 10`, Clean Architecture) | - `SecurityBusWorker` consumiendo `security-v1` con deduplicación transaccional, inbox/outbox y dead-letter para contratos inválidos.<br>- Endpoints bajo `/api/v1/security/houses/{houseId}`: `/mode` (delegado a Home para evitar estado obsoleto), `/activity`, `/activity/{eventId}`, `/incidents`, `/incidents/{eventId}` con paginación por cursor y filtros.<br>- Gestión de capturas: `/captures`, `/captures/{id}`, `/captures/{id}/content`, `POST .../analysis` (Azure Vision), `DELETE .../captures/{id}` (asíncrono), `.../deletion`, `GET/PUT /capture-retention`.<br>- Diagnósticos `/diagnostics/bus` y `/diagnostics/capture-storage`. Migraciones `001` y `002`. |
| **Assistant** (`.NET 10` Minimal API) | - `POST /api/v1/assistant/houses/{houseId}/ask`: valida sesión llamando a Identity (`/me`), obtiene el estado actual desde Home (`/status`) y consulta Azure OpenAI usando `DefaultAzureCredential`. Opera en modo de solo lectura. |
| **Contratos** (`contracts/v1` y `v2`) | - Especificaciones OpenAPI para Identity, Home y Security.<br>- 30 esquemas JSON en `v1` + `device-state-reported.json` en `v2`.<br>- Colección de fixtures válidos y mutantes negativos.<br>- Scripts Python de validación (`validate_contracts.py`, `validate_fixtures.py`, `matrix_check.py`, `adversarial_audit.py`). |
| **App Móvil** (`Expo 58`, `RN 0.88`, `TS`) | - Cliente HTTP (`src/core/api.ts`) con restauración de sesión en `SecureStore`, refresh serializado y protección contra race conditions de 401 tardíos.<br>- Pantallas conectadas a APIs reales: Login, Inicio (actividad reciente y sensores), Luces (`SetLight`/`SetLightingMode` con control de frescura), Seguridad (modo efectivo, armar/desarmar e incidentes paginados), Actividad y Accesos/Puerta (`OpenDoor`), Capturas (visualización privada con Bearer, análisis, borrado y retención), Asistente y Configuración.<br>- Seguimiento de órdenes en memoria (`src/core/commands.ts`) sin reenvío automático.<br>- 4 suites de pruebas unitarias en `__tests__/`. |
| **Agente `casa-pi`** (`Python`) | - Cola de admisión con deduplicación en vuelo (`AdmissionQueue`), secuencia monotónica de comandos, persistencia SQLite con outbox y recuperación de estado `executing` tras caídas.<br>- Soporte de gemelo digital (`agentConfiguration`), modo automático/manual de luces, alarma y pulso de puerta.<br>- Hardware simulado (`SimulatedHardware`) mediante archivos JSON locales y unidad `systemd` endurecida (`deploy/casa-pi.service`).<br>- Pruebas unitarias exhaustivas (ej. `tests/test_light_command.py`, 1144 líneas). |
| **Scripts y VM** | - Scripts Python de despliegue e inspección en Azure (`deploy-*.py`, `provision-service-identities.py`, `bootstrap-admin.py`) y pruebas en vivo sin mutar datos (`test-live-*.py`).<br>- VM QEMU en `rasberrypi4/` que emula una **Raspberry Pi 3** (`raspi3b`) con SSH en puerto `50022`. |

---

## 3. Lo que está a medias, con TODOs o inconsistente

No se detectaron comentarios `TODO`, `FIXME` o `NotImplemented` en el backend, app móvil ni scripts (sí hay lanzamientos explícitos de `NotImplementedError` / `RuntimeError` en los stubs de hardware/imagen del agente Pi). Las brechas e inconsistencias reales son las siguientes:

### A. Desalineación crítica de contrato entre Raspberry Pi y Backend
1. **Ausencia de `DeviceStateReported` v2 en el agente:** `SqlHomeRuntime.AdmitAsync` exige que la luz tenga `StateReportedAtUtc` reciente (< 60 s) y `LightingMode == "manual"` para admitir `SetLight`. Como `casa-pi` solo emite `TelemetryReported` v1 (que no actualiza `StateReportedAtUtc` ni el modo de iluminación), **el control de luces permanece bloqueado indefinidamente**.
2. **`snapshot.source` rechazado:** En modo simulado, `casa-pi` envía `"source": "simulated"` en `CommandResult` (`commands.py` / `models.py`). Sin embargo, `DeviceEvents.Parse` en el backend (`DeviceEvents.cs` línea 62) exige estrictamente `"device"`, enviando cualquier confirmación simulada a cuarentena.
3. **Esquema incompatible en `AccessRequested`:** El agente envía `{attemptId, method, templateId, expiresAtUtc}` (`fingerprint.py`), pero `DeviceEvents.Parse` exige `roomId` (`DeviceEvents.cs` línea 76).
4. **Acoplamiento `roomId` ↔ `LightId`:** `DeviceIngestion.cs` (línea 61) exige que el `roomId` de `MotionDetected` y `AccessRequested` exista en la tabla `HomeLights` como un `LightId` del dispositivo.
5. **Capacidades faltantes en el agente:** `AzureTransport.METHODS` no incluye `CaptureImage` ni `StartVideo`; `transport/images.py` lanza `NotImplementedError`; `hardware/real/__init__.py` lanza `RuntimeError`.
6. **Pérdida de `correlationId`:** `DeviceDispatcher` no incluye `correlationId` en el payload del método directo y `casa-pi` rechaza propiedades desconocidas en el nivel superior, por lo que el agente genera un UUID nuevo y rompe la correlación de punta a punta.
7. **Código de respuesta ante repetición exacta:** Si el backend reenvía una orden ya terminada, `AzureTransport.receive_method` devuelve `429` cuando el estado retornado no es `pending`, lo que el despachador interpreta como `rejected/deviceRejected`.

### B. Brechas e inconsistencias en Backend
- **Microservicio de Notificaciones inexistente (Etapa 6):** Existe la suscripción `notifications-v1` en Service Bus, permisos definidos en Identity (`notifications:read`, `notifications:manage`) y clave provisionada, pero no hay código ni proyecto de servicio.
- **Gestión de miembros y biometría ausentes (Etapas 7 y 8):** `Identity` no expone endpoints de miembros, invitaciones ni cambio/recuperación de contraseña (`identity:manage:members` está sin uso). No existe persistencia ni API para personas autorizadas o sesiones biométricas.
- **Assistant incompleto (Etapa 9):**
  - Implementado en un único `Program.cs` de 62 líneas sin Clean Architecture ni especificación OpenAPI.
  - CORS fijado a `http://localhost:8089` y `http://127.0.0.1:8089`.
  - No valida el JWT localmente ni consume el permiso `assistant:read` con su identidad de servicio; delega la comprobación llamando a `/identity/me`.
  - Solo consulta `/status` de Home; no integra eventos de Security, historial ni ubicación.
- **Mapeo de errores en `HomeApiErrors`:** No contempla `deviceOffline` en el `switch` de códigos de estado (`Home/Api/Program.cs` línea 171), devolviendo `503` genérico.
- **Inconsistencia de errores en `Security`:** Su `ExceptionHandler` solo mapea `sessionRevoked` (401) y convierte cualquier otra excepción en 503; no usa `ContractProblems` ni propagación estándar de `correlationId` como `Identity` y `Home`.
- **OpenAPI desactualizado:**
  - `home-api.json` declara `/internal/captures/{captureId}/upload` bajo el servidor `/api/v1`, pero el endpoint real está mapeado en la raíz (`/internal/...`).
  - Faltan en OpenAPI las rutas de video (`/video/sessions/...`, `/internal/video/...`), el Hub `/hubs/home`, los diagnósticos de `Security` y la API de `Assistant`.
- **Dependencia obligatoria de Azure SignalR:** `Home` falla al arrancar si falta `ConnectionStrings:SignalR`, dificultando la ejecución local aislada, mientras que la app móvil no tiene cliente `@microsoft/signalr` implementado.
- **APIM:** No configurado (Etapa 10).

### C. Errores y pendientes en la App Móvil (`mobile-app/casa-domotica`)
- **Bug de bloqueo permanente en órdenes rechazadas:** `api.ts` (línea 73) solo marca `definitelyNotApplied = true` para los códigos HTTP `400, 401, 403, 404, 422, 501`. Cuando `Home` devuelve `409` (`pendingCommand`, `manualModeRequired`) o `503` (`deviceOffline`), `useCommandTracking` deja la orden en estado `unresolved = true`; al no existir la orden en el servidor, la consulta por `idempotencyKey` devuelve 404 y **bloquea el botón de control durante toda la sesión**.
- **`configureExtensions()` sin registrar:** Ningún archivo inicializa el adaptador `ServiceExtensions`. Como resultado, las pantallas de Personas, Registro Biométrico, Miembros, Ubicación, Preferencias/Correo y Cámara (en esta copia local) fallan con `"Este servicio todavía no está conectado."`.
- **Desfase de Etapa 5 en esta copia:** `CameraPlayer.tsx` no pasa cabeceras `Authorization: Bearer` a `expo-video` y `api.ts` carece de las rutas de sesiones de video.
- **Botón sin efecto en Login:** `"Ver interfaz sin conexión"` navega a `/`, pero `AppScreen.tsx` redirige inmediatamente de vuelta a `/login` mientras no exista `app.profile`.
- **Código muerto:** `src/features/home/screens/HomeScreen.tsx` contiene el placeholder obsoleto del hito `C08`.
- **Casa única:** `state.tsx` toma exclusivamente `profile.houses[0]`; no hay selector de casas.
- **Cobertura de dispositivo:** Faltan pruebas en teléfono/emulador Android físico y generación de APK instalable (solo se han hecho exportaciones de bundle).

### D. Dispositivo e infraestructura
- **Hardware y VM:** `rasberrypi4/` emula una Pi 3 (`raspi3b`), incapaz de validar cámara CSI o GPIO de Pi 4. `config/hardware.example.toml` tiene `configured = false`, sin definición de pines, sensores reales ni alimentación.

---

## 4. Hoja de ruta recomendada (Priorizada)

| Prioridad | Acción concreta | Criterio de cierre / Resultado esperado |
|---|---|---|
| **P0** | **Unificar la fuente de verdad.** Comparar `/Users/karma007/integrador9nocuatri` contra `/Users/karma007/github/casa-domotica-app` (`main`). Sincronizar contratos y frontend de etapa 5 (o respaldar backend/docs/agente en el remoto), restaurar `test-live-video.py` y ejecutar todas las suites de prueba base. | Una sola base de código limpia, sin cambios sin rastrear, con pruebas de Identity, Home, Security, Assistant, App y Contratos en verde. |
| **P1** | **Corregir la semántica de errores de órdenes (Home + App).** Mapear `deviceOffline` explícitamente en `HomeApiErrors` (ej. 409/422 con `code` estructurado) y actualizar `api.ts` para evaluar `problem.code` y `409` antes de marcar una orden como ambigua/bloqueada. | Un rechazo previo a la admisión (`deviceOffline`, `manualModeRequired`, `pendingCommand`) nunca bloquea la UI. |
| **P1** | **Alinear contrato Raspberry ↔ Home v2 (en diseño/esquemas).** Definir envío periódico de `DeviceStateReported` v2, política para `source="simulated"` (en dev vs prod), esquema unificado de `AccessRequested`, desacoplamiento de `roomId` respecto a `LightId`, y paso de `correlationId` en métodos directos. | Contratos `v1`/`v2` y fixtures actualizados, listos para implementar en la etapa correspondiente. |
| **P2** | **Saneamiento del frontend móvil.** Eliminar `HomeScreen.tsx` (C08), arreglar o retirar el botón sin conexión en Login, añadir selector de casa en `state.tsx` e implementar el adaptador real de `ServiceExtensions` conectando las rutas ya existentes (ej. video de etapa 5). | Ninguna pantalla operativa queda huérfana ni muestra errores por adaptador no configurado. |
| **P3** | **Etapa 6 — Notificaciones.** Implementar servicio/Function con Clean Architecture, `NotificationsDb`, consumidor de `notifications-v1`, API de preferencias/destinos verificados e integración con Azure Communication Services Email (envíos reales solo bajo acción explícita del usuario). | Preferencias persistentes y flujo de avisos conectado al móvil. |
| **P4** | **Etapa 7 — Miembros e invitaciones.** Implementar en `Identity` listado, invitación por token opaco hasheado, revocación de membresía, cambio y recuperación de contraseña; conectar pantallas de Miembros. | Gestión de residentes y ciclo de vida de credenciales funcional y probado. |
| **P5** | **Etapa 8 — Personas y biometría.** Verificar disponibilidad/permisos de Azure Face API (`Identify`/`Verify`), diseñar contrato para lector físico de huella, implementar CRUD/vigencia/revocación y sesiones biométricas en backend y app. | Registro y revocación de personas autorizadas sin depender de datos ficticios. |
| **P6** | **Etapa 9 — Asistente completo y ubicación.** Estructurar `Assistant` en capas, publicar OpenAPI, autenticar con permiso `assistant:read`, enriquecer contexto con datos de `Security` e historial acotado, configurar CORS dinámico y añadir endpoints de ubicación de la casa. | Asistente de solo lectura con contexto completo y pantalla de ubicación conectada. |
| **P7** | **Etapa 10 — Integración final de software (Entrega A).** Integrar `@microsoft/signalr` en la app con reconexión REST, configurar Azure API Management (APIM) y CORS, unificar `ContractProblems` en los 4 servicios, completar OpenAPI, generar APK Android instalable y probar en emulador/teléfono real. | Entrega A cerrada con matriz de verificación completa. |
| **P8** | **Etapa 11 — Integración física en Raspberry Pi 4 (Entrega B).** Implementar HAL GPIO real, `DeviceStateReported` v2, `CaptureImage` + subida Blob, productor de video MPEG-TS (`ffmpeg`), asociar dispositivos con `--bind-device` / `--bind-resource` y validar flujo completo app → Azure → Pi → confirmación. | Entrega B completada con hardware físico real. |
