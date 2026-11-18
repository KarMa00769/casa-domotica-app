# Seguimiento de estabilización y revisión de cierre — Casa Domótica

Fecha: 17–18 de noviembre de 2026  
Referencia histórica conservada: [AUDITORIA_ARQUITECTURA.md](AUDITORIA_ARQUITECTURA.md)

Este documento registra la consolidación entre copias locales, la investigación de cierre sobre órdenes ambiguas (`OpenDoor`, luces, capacidades y video), los cambios aplicados en `/Users/karma007/integrador9nocuatri`, las verificaciones ejecutadas y el estado para continuar hacia la Etapa 6.

---

## 1. Base de trabajo elegida y diferencias entre carpetas

- **Base principal elegida:** `/Users/karma007/integrador9nocuatri`.
- **Motivo:** Es la única carpeta que conserva el sistema completo: backend (`Identity`, `Home`, `Home.Functions`, `Security`, `Assistant`), contratos, aplicación móvil, scripts, documentación de arquitectura y runbooks (`C07`, `C08`, `C11`), agente Python `documentacion/device/raspberry-agent/`, simulación Wokwi, VM `rasberrypi4/` y configuración protegida local (`.env.local`, `secrets/`, `local.settings.json`).
- **Consolidación realizada desde `/Users/karma007/github/casa-domotica-app` (`main` @ `533213b`, merge `0e35af3`):**
  - Se copiaron exactamente **21 archivos nuevos** de la Etapa 5 (4 esquemas JSON de video, 16 fixtures válidos/mutantes de video y `scripts/test-live-video.py`).
  - Se copiaron exactamente **22 archivos modificados** de la Etapa 5 (endurecimiento de video en `Home` + pruebas, contratos/OpenAPI/matriz de video, integración HLS privada de cámara en móvil, `deploy-home.py`, `publish-home-code.py`).
  - Se conservaron intactos [README.md](../../README.md) raíz, toda la documentación propia, `documentacion/device/raspberry-agent/`, `rasberrypi4/`, `secrets/`, `.env.local` y `local.settings.json`.
- **Sincronización selectiva y diferencias entre carpetas:**
  - La copia con remoto `/Users/karma007/github/casa-domotica-app` parte de `main` @ `533213b` (`origin`: `https://github.com/KarMa00769/casa-domotica-app.git`).
  - En `/Users/karma007/integrador9nocuatri` permanecen exclusivamente los artefactos locales no pertenecientes al alcance del respaldo de código (`README.md` raíz, runbooks/guías locales, `documentacion/device/raspberry-agent/`, `rasberrypi4/`, `monitorear-sensores.py`, `secrets/`, `.env.local` y `local.settings.json`).
  - Los cambios revisados de esta estabilización (4 archivos en `contracts/v1/`, 9 archivos en `backend/Home/`, 2 scripts de despliegue/verificación en `scripts/`, 9 actualizados y 2 huérfanos C08 eliminados en `mobile-app/casa-domotica/`, y 3 en `documentacion/desarrollo/`) se sincronizan selectivamente en `/Users/karma007/github/casa-domotica-app`.

---

## 2. Traza completa del flujo de órdenes ambiguas y cierre del bug heurístico

### 2.1. Por qué la heurística anterior (`35 s` o dos `404`) no tenía garantía del servidor

Al trazar el flujo completo entre `mobile-app/casa-domotica` y `backend/Home`:

1. **Envío y timeout del cliente ([api.ts](../../mobile-app/casa-domotica/src/core/api.ts)):**
   - La app envía `POST /api/v1/houses/{houseId}/resources/{resourceId}/commands` (por ejemplo, `OpenDoor` con `expiresAtUtc` máximo de 10 s) o `POST .../lights/{lightId}/commands` (30 s) con `idempotencyKey`.
   - El cliente aborta a los 60 s mediante `AbortController`, devolviendo `ServiceError` con `definitelyNotApplied = false`.
2. **Cancelación del servidor frente a buffering/latencia previa a la transacción:**
   - Antes de llegar a `SqlHomeRuntime.AdmitAsync` / `AdmitCapabilityAsync`, la solicitud ejecuta `IdentityAuthorizer.CheckAsync` (`HttpClient` hacia `Identity` con timeout de 15 s) y al abrir `HomeDb` puede pasar por `SqlWarmupInterceptor` (hasta 5 reintentos con esperas de 5 s si Azure SQL Serverless está reanudándose).
   - Además, `CancellationToken ct` no se cancela instantáneamente si el cliente perdió la conexión por corte de red intermedio o buffering en proxy/App Service antes de detectar cierre de socket.
3. **Transacción de admisión y consulta `by-key` ([SqlHomeRuntime.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/SqlHomeRuntime.cs)):**
   - `AdmitAsync` y `AdmitCapabilityAsync` abren una transacción `IsolationLevel.Serializable`, validan la clave de idempotencia, verifican `expiresAt > now` usando `TimeProvider` y registran la orden en `HomeCommands`.
   - Mientras la solicitud original siga detenida antes del commit de la transacción (o antes de entrar en ella), `GET /api/v1/houses/{houseId}/commands/by-key/{key}` devuelve **`404 NotFound`** y `GET /resources` devuelve `pendingCommand: null`.
   - **Conclusión demostrada:** ni el paso de 35 s en el reloj del cliente ni dos respuestas `404` acompañadas de una actualización exitosa de estado demuestran por sí solos que la solicitud original no vaya a terminar su admisión en el servidor instantes después (por ejemplo, tras una reanudación de SQL o demora de autorización dentro de la ventana de vigencia).
   - Asimismo, si una solicitud concurrente con la misma `idempotencyKey` compite en la inserción, `SqlHomeRuntime` ahora captura `DbUpdateException` y relee la fila existente (igual que `VideoSessions.StartAsync`), evitando convertir una carrera idempotente en un `500`/`503`.
4. **Expiración y despacho ([SqlDispatchQueue.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/SqlDispatchQueue.cs), [DeviceDispatcher.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/DeviceDispatcher.cs)):**
   - Una vez admitida en `HomeCommands`, la orden pasa al despacho. Si vence antes de `ClaimAsync`, `SqlDispatchQueue.ExpireAsync` la marca `expired` (`Active = 0`). Si vence después de `ClaimAsync` (envío a IoT Hub ya iniciado), pasa a `unknown` (`Active = 1`) y nunca se reenvía.

### 2.2. Corrección fundamentada implementada

1. **Eliminación de la heurística de tiempo/conteo en [commands.ts](../../mobile-app/casa-domotica/src/core/commands.ts):**
   - Se retiraron `AMBIGUOUS_ADMISSION_WINDOW_MS`, `startedAt`, `notFoundChecks`, `canReleaseMissingCommand` y `recordMissingCommandCheck`.
   - Se incorporó `reconcileMissingCommand(scope)`: cuando `by-key` devuelve `404` y la actualización de estado del servidor tiene éxito, desbloquea la interacción de la UI (`unresolved: false`) pero **conserva `key`** (la `idempotencyKey` original).
   - `beginCommand(scope, candidateKey)` reutiliza automáticamente `current.key` si existe una clave conservada, evitando generar una segunda clave distinta que pudiera producir una duplicación física (como una segunda apertura de `OpenDoor`) si la solicitud demorada se admitió después.
   - La clave solo se limpia con `releaseRejectedCommand(scope)` (rechazo confirmado previo a admisión distinto de `duplicateChanged`) o `completeTerminalCommand(scope, command)` (cuando el servidor confirma un estado terminal y la reconciliación termina con éxito).
2. **Propagación real de errores en reconciliación ([state.tsx](../../mobile-app/casa-domotica/src/core/state.tsx), [useResource.ts](../../mobile-app/casa-domotica/src/features/app/useResource.ts)):**
   - `ApplicationProvider.reload()` y `useResource.reload()` ahora relanzan el error (`throw e`) después de actualizar el estado visual de error, en lugar de capturarlo y retornar una promesa resuelta.
   - Todos los refrescos en segundo plano o botones pasivos adjuntan `.catch(() => {})`, mientras que `useCommandTracking` y `CameraScreen.recover()` esperan explícitamente `reconcileRef.current()` / `Promise.all([devices.reload(), app.reload()])` antes de desbloquear el estado local. Si la reconciliación falla, el bloqueo ambiguo y la clave se mantienen intactos y se informa el error.
3. **Manejo explícito de `duplicateChanged` y mensajes honestos en [screens.tsx](../../mobile-app/casa-domotica/src/features/app/screens.tsx):**
   - Si al reenviar con la clave conservada se recibiera `409 duplicateChanged`, el cliente no limpia la clave, marca `unresolved: true` y solicita consultar el resultado real asociado a esa clave.
   - Se eliminó el mensaje falso `"El servicio confirmó que la orden no fue registrada."`. Ahora el mensaje describe exactamente lo comprobado: `"La orden aún no aparece registrada en el servicio y se actualizó el estado. Si vuelves a solicitar la acción, se reutilizará la misma clave de idempotencia."` (y su equivalente en `CameraScreen` usando `pendingKey` y `videoUnresolved`).

### 2.3. Verificación final del ciclo de recuperación (intención original, rechazo previo tras demora y expiración)

Sobre la conservación de `idempotencyKey`, se cerraron tres escenarios adicionales verificados mediante pruebas de comportamiento que atraviesan [api.ts](../../mobile-app/casa-domotica/src/core/api.ts), [commands.ts](../../mobile-app/casa-domotica/src/core/commands.ts), [useCommandTracking](../../mobile-app/casa-domotica/src/features/app/screens.tsx) y `backend/Home`:

1. **Vínculo explícito a la operación original (cambio de acción, payload o destino):**
   - [commands.ts](../../mobile-app/casa-domotica/src/core/commands.ts) ahora conserva el descriptor completo `CommandRequestSpec` (`houseId`, `targetKind`, `targetId`, `type`, `payload` normalizado y `expiresAtUtc`) junto con `idempotencyKey`.
   - Si tras una solicitud ambigua y consulta `404` el usuario intenta otra acción o parámetro (por ejemplo, cambiar `SetLight { on: true }` por `SetLight { on: false }` o `SetLightingMode`), `beginCommand` compara `requestSignature(...)` y devuelve `{ ok: false, reason: 'mismatch' }` sin enviar solicitud de red y sin reutilizar la clave original para una intención distinta. La recuperación permanece ligada a la operación original.
2. **Rechazo previo a la admisión en segundo intento con solicitud inicial aún demorada:**
   - Todo fallo ambiguo (`!definitelyNotApplied`) o incompatible marca `ambiguous: true` mediante `markCommandAmbiguous(scope)`.
   - `handleCommandPreAdmissionRejection(scope, code)` distingue dos situaciones:
     - Si es el primer intento y nunca hubo ambigüedad previa (`!current.ambiguous && code !== 'duplicateChanged'`), libera de inmediato la clave con `releaseRejectedCommand(scope)` porque el backend garantizó rechazo previo a `SaveChangesAsync`.
     - Si ya existía una solicitud previa ambigua (`current.ambiguous === true`) —o el error fue `409 duplicateChanged`—, el rechazo pre-admisión recibido por un segundo intento (por ejemplo `409 deviceOffline` o `422 requestExpired`) **no borra** `key` ni `request`: conserva la identidad original con `unresolved: true` para consultar `GET /commands/by-key/{key}` y recuperar la orden si la primera solicitud completó su admisión tarde.
3. **Plazos de expiración — resolución autoritativa del servidor (sin heurística del reloj del teléfono):**
   - **Recuperar una operación** significa consultar su estado real en el servidor mediante `GET /api/v1/houses/{houseId}/commands/by-key/{key}?expiresAtUtc=...` o repetir exactamente la misma operación (`houseId`, `targetKind`, `targetId`, `type`, `payload`) reutilizando **la misma `idempotencyKey` y el mismo `expiresAtUtc` original** dentro de su vigencia (`10 s` en `OpenDoor`; `30 s` en luces, seguridad y captura). Tanto [api.ts](../../mobile-app/casa-domotica/src/core/api.ts) (`capability` y `light`) como [light-command-request.json](../../contracts/v1/schemas/light-command-request.json), [Program.cs](../../backend/Home/src/CasaDomotica.Home.Api/Program.cs) y [HomeOperations.cs](../../backend/Home/src/CasaDomotica.Home.Application/Commands/HomeOperations.cs) acotan el plazo enviado al servidor mediante `min(clientExpiresAtUtc, maximumDeadline)`.
   - Una vez superado el `expiresAtUtc` en el reloj local (`nowMs >= deadlineMs`), `beginCommand` devuelve `{ ok: false, reason: 'expired' }` y **no renueva** ni genera otra orden nueva; `reconcileMissingCommand(scope)` ya **no elimina** `key` comparando `Date.now()` contra `expiresAtUtc + 5000 ms` (`cleared_expired` retirado).
   - **Evidencia autoritativa del servidor ([SqlHomeRuntime.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/SqlHomeRuntime.cs) y `recoverTrackedCommand` en [commands.ts](../../mobile-app/casa-domotica/src/core/commands.ts)):**
     - Al consultar `by-key`, si la orden existe y está `pending` pero ya venció según el reloj del servidor (`ExpireOverdueAsync`), pasa atómicamente a `unknown` (`Active = true`) si ya fue reclamada (`DispatchedAtUtc != null`) o a `expired` (`Active = false`) si no fue reclamada, devolviendo `200 OK` con su estado real. Una orden `unknown` conserva su `key` y bloquea nuevas órdenes hasta recibir resultado terminal.
     - Si la orden no existe en `HomeCommands` y el reloj del servidor confirma que `expiresAtUtc <= now`, `SqlHomeRuntime.FindByKeyAsync` persiste de forma transaccional `(HouseId, IdempotencyKey)` en **`dbo.HomeExpiredCommandKeys`** ([006_expired_command_keys.sql](../../backend/Home/migrations/006_expired_command_keys.sql), [HomeDb.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/HomeDb.cs)) y responde **`422 requestExpired`**. `AdmitAsync` y `AdmitCapabilityAsync` consultan `HomeExpiredCommandKeys` y `expiresAt <= now` dentro de `IsolationLevel.Serializable` tanto al inicio como justo antes de `CommitAsync` (con reintento controlado ante interbloqueos `SqlException 1205`), garantizando que una clave expirada sobreviva reinicios, múltiples réplicas e intentos de admisión tardía.
     - Tras un `404` inicial, `recoverTrackedCommand` espera la reconciliación de estado (`handlers.reconcile()`) y vuelve a consultar `findByKey(key, expiresAtUtc)` para detectar si la solicitud original completó su admisión o expiró durante la actualización de estado.
   - **Iniciar una nueva operación** (con nueva `idempotencyKey` y nuevo `expiresAtUtc`) solo ocurre tras recibir un estado terminal del servidor (`executed`, `rejected`, `expired`, `failed`), un rechazo pre-admisión en primer intento sin ambigüedad (`!ambiguous`), o un **`422 requestExpired`** autoritativo en `by-key` seguido de reconciliación de estado exitosa (`releaseRejectedCommand`).

---

## 3. Cambios locales aplicados en toda la estabilización

- **Contratos (`contracts/v1`):**
  - [problem-details.json](../../contracts/v1/schemas/problem-details.json) y [common.json](../../contracts/v1/schemas/common.json): enum `code` ampliado con `pendingCommand`, `manualModeRequired`, `duplicateChanged`, `deviceOffline`, `requestExpired` y `noReport`.
  - [light-command-request.json](../../contracts/v1/schemas/light-command-request.json): propiedad opcional `expiresAtUtc` referenciando `common.json#/$defs/dateTimeUtc`.
  - [home-api.json](../../contracts/v1/openapi/home-api.json): rutas de video consolidadas, `422` en `/lights/{lightId}/commands`, servidor local en `/internal/captures/{captureId}/upload`, parámetro query opcional `expiresAtUtc` y respuestas `400`/`422` en `/houses/{houseId}/commands/by-key/{key}`.
- **Backend (`backend/Home`):**
  - [006_expired_command_keys.sql](../../backend/Home/migrations/006_expired_command_keys.sql), [HomeDb.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/HomeDb.cs), [HomeAdministration.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/HomeAdministration.cs), [Program.cs](../../backend/Home/src/CasaDomotica.Home.Api/Program.cs), [SqlHomeRuntime.cs](../../backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/SqlHomeRuntime.cs): tabla compartida `dbo.HomeExpiredCommandKeys`, permisos mínimos para `home_api`, `ExpireOverdueAsync` (`unknown` vs `expired`), verificación autoritativa en `FindByKeyAsync`, barrera transaccional en `AdmitAsync`/`AdmitCapabilityAsync` con reintento ante `SqlException 1205` y prueba aislada real `--verify-sql-isolation` contra SQL Server/Azure SQL.
  - [HomeOperationsTests.cs](../../backend/Home/tests/CasaDomotica.Home.Application.Tests/HomeOperationsTests.cs) y [HomeApiIntegrationTests.cs](../../backend/Home/tests/CasaDomotica.Home.Application.Tests/HomeApiIntegrationTests.cs): añadidas `PreAdmissionRejectionsPreserveExplicitProblemCodesWithoutCreatingOrders`, `DelayedOpenDoorAdmissionReturns404OnEarlyByKeyQueriesAndReusedKeyNeverDuplicatesOrder` y `ByKeyRecoveryAuthoritativelyResolvesServerExpiryAndPreservesClaimedUnknownOrders` (incluyendo persistencia tras reinicio de `HomeDb`/`SqlHomeRuntime`).
- **Scripts de despliegue y prueba en vivo (`scripts/`):**
  - [deploy-home.py](../../scripts/deploy-home.py) y [test-live-home.py](../../scripts/test-live-home.py): ejecución automática de `--verify-sql-isolation` tras migrar/provisionar `home_api`, y comprobación HTTP de `commands/by-key` vigente (`404`), vencida (`422 requestExpired`) y persistida (`422` sin `expiresAtUtc`).
- **Aplicación móvil (`mobile-app/casa-domotica`):**
  - [api.ts](../../mobile-app/casa-domotica/src/core/api.ts): `ServiceError` incluye `code`, mensajes específicos por código, clasificación precisa de `definitelyNotApplied`, aceptación de `expiresAtUtc` explícito en `capability`/`light` y envío opcional de `expiresAtUtc` en `commandByKey`.
  - [commands.ts](../../mobile-app/casa-domotica/src/core/commands.ts), [state.tsx](../../mobile-app/casa-domotica/src/core/state.tsx), [useResource.ts](../../mobile-app/casa-domotica/src/features/app/useResource.ts), [screens.tsx](../../mobile-app/casa-domotica/src/features/app/screens.tsx), [AppScreen.tsx](../../mobile-app/casa-domotica/src/features/app/AppScreen.tsx), [models.ts](../../mobile-app/casa-domotica/src/core/models.ts): propagación de errores en reconciliación, vínculo explícito a `CommandRequestSpec` y `expiresAtUtc` original, retención ante rechazos pre-admisión en segundos intentos con ambigüedad previa, ciclo `recoverTrackedCommand` con reconsulta posterior a `reconcile()` y liberación únicamente ante cierre autoritativo del servidor, recuperación `videoByKey` en cámara, retiro del botón sin conexión inoperante y limpieza de `ServiceExtensions`.
  - Eliminados los archivos huérfanos C08 `src/features/home/screens/HomeScreen.tsx` y `src/shared/components/ThemedText.tsx`.
  - [api.test.ts](../../mobile-app/casa-domotica/__tests__/api.test.ts) y [commands.test.ts](../../mobile-app/casa-domotica/__tests__/commands.test.ts): pruebas para códigos pre-admisión, 409/503 ambiguos, reenvío verbatim de `expiresAtUtc`, query `expiresAtUtc` en `commandByKey`, `videoByKey`, cambio de intención bloqueado (caso 1), rechazo pre-admisión sobre primer intento demorado (caso 2), plazo sin renovación por reloj local, reloj del teléfono adelantado respecto al servidor, `404` inicial seguido de admisión durante reconciliación y orden reclamada con resultado `unknown`.
- **Documentación:**
  - [CONTRATO_CASA_DISPOSITIVO.md](CONTRATO_CASA_DISPOSITIVO.md): matriz de incompatibilidades `casa-pi` ↔ `Home` para Etapa 11 (sin modificar el agente).
  - [AUDITORIA_ARQUITECTURA.md](AUDITORIA_ARQUITECTURA.md): restaurada como referencia histórica.

---

## 4. Verificaciones ejecutadas tras los cambios finales

1. **Contratos (`contracts/v1`):**
   - `../.venv/bin/python tests/validate_contracts.py` → **PASS**: `Total: 37, failures: 0`.
   - `../.venv/bin/python tests/validate_fixtures.py` → **PASS**: `Total fixtures: 99`, `Shape mismatches: 0, Semantic mismatches: 0`.
   - `../.venv/bin/python tests/matrix_check.py` → **PASS**: `Matrix valid: 46 links verified against OpenAPI`.
   - `../.venv/bin/python tests/adversarial_audit.py` → **PASS**: `All 6 adversarial cases were correctly rejected`.
   - `../.venv/bin/python -m unittest tests/test_service_authz_contract.py` → **PASS**: `Ran 1 test in 0.002s` (`OK`).
2. **Backend `.NET 10` (`dotnet test --no-restore`):**
   - `CasaDomotica.Home.sln`: Domain **2/2**, Application **56/56** (**58/58** total, incluye `ByKeyRecoveryAuthoritativelyResolvesServerExpiryAndPreservesClaimedUnknownOrders`, `DelayedOpenDoorAdmissionReturns404OnEarlyByKeyQueriesAndReusedKeyNeverDuplicatesOrder` y `PreAdmissionRejectionsPreserveExplicitProblemCodesWithoutCreatingOrders`).
   - *(En la pasada inmediatamente previa sobre módulos no modificados posteriormente: `CasaDomotica.Identity.sln` **29/29**, `CasaDomotica.Security.Domain.Tests` **7/7**, `CasaDomotica.Security.Infrastructure.Tests` **11/11**, `CasaDomotica.Assistant.Tests` **3/3**).*
3. **Aplicación móvil (`mobile-app/casa-domotica`):**
   - `npm run typecheck` (`tsc --noEmit`) → **PASS** (0 errores).
   - `npm run lint` (`eslint .`) → **PASS** (0 errores; advertencia informativa de versión TS 6.0.3 por `@typescript-eslint/typescript-estree`).
   - `npm test -- --watchman=false --runInBand` → **PASS** (**4/4 suites, 41/41 pruebas**).
   - *(Bundle Android `npx expo export --platform android --output-dir /private/tmp/casa-android-verificacion` verificó 1174 módulos `.hbc` 2.6 MB en la pasada previa antes del ajuste de recuperación autoritativa).*

---

## 5. Límites de la verificación, cierre y respaldo Git preparado

- **Estado de cierre:** **Bloque inicial cerrado, publicado y verificado en Azure (18 de noviembre de 2026).** Una operación ambigua solo pierde su `idempotencyKey` cuando existe resolución autoritativa del servidor (estado terminal confirmado o `422 requestExpired` en `by-key` con reconciliación exitosa posterior), eliminando cualquier liberación basada en el reloj del teléfono.
- **Límites de las pruebas:**
  - Las pruebas unitarias/integración locales usan SQLite en memoria, `FakeClock`/`TimeProvider`, dobles y `fetchMock`.
  - Contra Azure real (`rg-integrador9nocuatri`) se ejecutó `scripts/deploy-home.py --deploy` incluyendo `--migrate`, `--provision-runtime`, `--verify-sql-isolation` sobre Azure SQL (`HomeDb` con usuario de ejecución `home_api`, migración `006_expired_command_keys.sql`), despliegue en `i9n-home-karma26`, verificación de `/ready` y rutas protegidas, más `scripts/test-live-home.py` y `scripts/test-live-video.py` en verde.
  - La app móvil queda lista para continuar con las Etapas 6–10 (APK y prueba en emulador/teléfono Android en Etapa 10); no se modifica el agente de Raspberry Pi (Etapa 11).
- **Respaldo Git publicado en `/Users/karma007/github/casa-domotica-app` (`origin/main`):**
  - Commits publicados: `e81dae1` (`Stage 5.1: harden authoritative command recovery with SQL persistence`) y `424ab5a` (`Fix SQL Server execution strategy deadlock wrapping in SqlHomeRuntime`), sobre la línea base recuperable `533213b`.
  - Incluidos selectivos: `contracts/v1/openapi/home-api.json`, `contracts/v1/schemas/common.json`, `contracts/v1/schemas/light-command-request.json`, `contracts/v1/schemas/problem-details.json`, `backend/Home/migrations/006_expired_command_keys.sql`, `backend/Home/src/CasaDomotica.Home.Api/ContractProblems.cs`, `backend/Home/src/CasaDomotica.Home.Api/Program.cs`, `backend/Home/src/CasaDomotica.Home.Domain/Interfaces/IHomeRuntime.cs`, `backend/Home/src/CasaDomotica.Home.Application/Commands/HomeOperations.cs`, `backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/HomeAdministration.cs`, `backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/HomeDb.cs`, `backend/Home/src/CasaDomotica.Home.Infrastructure/Runtime/SqlHomeRuntime.cs`, `backend/Home/tests/CasaDomotica.Home.Application.Tests/HomeOperationsTests.cs`, `backend/Home/tests/CasaDomotica.Home.Application.Tests/HomeApiIntegrationTests.cs`, `scripts/deploy-home.py`, `scripts/test-live-home.py`, `mobile-app/casa-domotica/__tests__/api.test.ts`, `mobile-app/casa-domotica/__tests__/commands.test.ts`, `mobile-app/casa-domotica/src/core/api.ts`, `mobile-app/casa-domotica/src/core/commands.ts`, `mobile-app/casa-domotica/src/core/models.ts`, `mobile-app/casa-domotica/src/core/state.tsx`, `mobile-app/casa-domotica/src/features/app/AppScreen.tsx`, `mobile-app/casa-domotica/src/features/app/screens.tsx`, `mobile-app/casa-domotica/src/features/app/useResource.ts`, `documentacion/desarrollo/CONTRATO_CASA_DISPOSITIVO.md`, `documentacion/desarrollo/AUDITORIA_ARQUITECTURA.md`, `documentacion/desarrollo/ESTADO_BACKEND_AZURE.md` y `documentacion/desarrollo/SEGUIMIENTO_ESTABILIZACION.md`.
  - Eliminados: `mobile-app/casa-domotica/src/features/home/screens/HomeScreen.tsx` y `mobile-app/casa-domotica/src/shared/components/ThemedText.tsx`.
  - Excluidos explícitamente: secretos (`.env.local`, `secrets/`, `local.settings.json`), dependencias/generados (`node_modules/`, `bin/`, `obj/`, `.venv/`, `.expo/`), `README.md` raíz de GitHub, agente Raspberry (`documentacion/device/raspberry-agent/`, `rasberrypi4/`), `.opencode/` y `.DS_Store`.
- **Siguiente bloque en curso:**
  1. **Etapa 6 (Notificaciones, preferencias y correo)**, seguida sin interrupciones de **Etapa 7 (Miembros/invitaciones/contraseña)**, **Etapa 8 (Personas y biometría)**, **Etapa 9 (Asistente completo y ubicación)**, **Etapa 10 (SignalR en app, APIM, APK y pruebas Android)** y **Etapa 11 (Raspberry Pi 4 y hardware físico, aplazada)**.
