# C11 — Agente Pi: primera orden de luz local durable (encargo 44/46)

**Plan:** P001-r2 · **Encargo:** C11 · **Fecha:** 2 de noviembre de 2026  
**Estado:** parche para verificación (no aceptado).  
**Alcance:** flujo local `SetLight`/`SetLightingMode` en el agente simulado, con confirmación durable conforme al contrato v1. No backend .NET, no SQL/Azure, no app móvil, no firmware físico real.

## 1. Dependencia de C07

C11 se construye sobre los contratos v1 cerrados en C07:

- `contracts/v1/schemas/device-command.json`
- `contracts/v1/schemas/command-result.json`
- `contracts/v1/schemas/telemetry-envelope.json`
- `contracts/v1/schemas/device-twin.json`
- `contracts/v1/schemas/common.json`

Los eventos que emite el agente se validan formalmente contra esos schemas usando el entorno `contracts/.venv` (offline).

## 2. Archivos modificados / creados

Solo dentro de `documentacion/device/raspberry-agent/**`, `scripts/verify-agent.sh` y este runbook.

| Archivo | Cambio |
|---|---|
| `src/casa_pi/models.py` | `event()` incluye `correlationId` (UUID). Helpers `light_snapshot()` y `command_result()` conformes a `command-result.json`. Reloj inyectable. |
| `src/casa_pi/persistence/sqlite.py` | `state_revision`, `last_command_sequence`, `outbox` archive, `atomic_outcome()` transaccional, recovery durable `executing` → `unknown` con `correlationId` original, migración aditiva DDL, `apply_light_state()` atómico. |
| `src/casa_pi/control/commands.py` | Validación `deviceId`, `commandSequence` estricta (`type is int >= 0`) para luz, clasificación expiración, duplicados exacto/cambiado, secuencia monótona, `claim` antes del efecto, efecto devuelve delta, outcome atómico (estado+revision+resultado+evento), snapshot + `stateRevision`. |
| `src/casa_pi/control/configuration.py` | `lightingMode` del device-twin se ignora con advertencia; no sobrescribe `lighting_mode` local. |
| `src/casa_pi/agent.py` | `AdmissionQueue` separa metadata de admisión (`correlationId`) del body y rastrea comandos inflight en memoria para deduplicar antes de que el main thread ejecute. El worker nunca toca SQLite. Auto-luz atómico con `apply_light_state()`. |
| `src/casa_pi/hardware/simulated.py` | Añadido `_write_inputs()` helper de tests. |
| `simulator/control.py` | `--sequence` obligatorio para todo comando v1 (`device-command.json` lo requiere globalmente); `--sequence` negativo rechazado antes de escribir JSON; `--mode` requerido `auto/manual` para luz y `armed/disarmed` para seguridad. |
| `tests/schema_helper.py` | Falla cerrado si `jsonschema` no está disponible; descubre `purelib` del venv sin hardcodear versión de Python. |
| `tests/test_light_command.py` | 54 tests C11 incluyendo aplicado, schema, duplicados exacto/cambiado, duplicados mientras el original está en cola, validación wire-shape completa C07 para todos los métodos, rechazo de metadata schema-inválida, tipo JSON exacto, keys extra, secuencia global, attemptId UUID/null, intento nulo sin pulso, expirado, rechazo, cola llena cross-thread, overflow replay, recovery correlación (columna y body legacy), crash pre/post efecto, migración DDL, atomicidad, modo, stateRevision, twin legacy, callback real sin mutar body, protección de ejecutado ante cola saturada, fallo post-efecto del driver, revisión efectiva sin cambio de luz, CLI schema-valid, backfill legacy terminal completo, executing→unknown in-process preservando correlación original, lock AdmissionQueue. |
| `tests/test_iot.py` | Adaptado al comportamiento legacy del twin; verifica que `receive_method` no muta el payload del método directo. |
| `scripts/verify-agent.sh` | Usa Python del venv de contratos cuando existe; ejecuta tests + validación formal. |

## 3. Decisiones clave

- **CommandResult durable:** todo resultado (executed, rejected, expired, unknown) se persiste en SQLite y se emite como evento `CommandResult` dentro de un envelope `telemetry-envelope.json`.
- **Atomicidad:** `claim` inserta `executing`; luego efecto físico; luego `atomic_outcome()` actualiza el comando y emite el evento en la misma transacción SQLite.
- **EventId estable:** el `eventId` se genera al persistir el resultado. Un *replay* exacto del mismo comando devuelve el mismo payload almacenado, incluyendo `eventId` y `correlationId`.
- **correlationId:** viaja como metadata de admisión separada del body; el payload wire conserva `additionalProperties:false` de `device-command.json`. La correlación durable se resuelve en el hilo principal y se reutiliza para `executed`, `rejected`, `expired` y `unknown`.
- **stateRevision:** contador monótono persistente por luz. Se incrementa solo cuando `light_on` o `lighting_mode` realmente cambian; si el comando no altera el estado, se reporta la revisión efectiva actual sin bump.
- **commandSequence:** secuencia monótona por luz desde Home. El Pi rechaza secuencias viejas (`sequenceRejected`) sin revertir el estado aceptado.
- **source:** en modo simulado `source="simulated"`; en modo real sería `"device"` (modo real falla explícito en este entregable).
- **Twin legacy:** `properties.desired.agentConfiguration.lightingMode` se ignora con diagnóstico; el modo solo cambia por comando.
- **Duplicados:** exacto → mismo resultado sin nuevo efecto; cambiado → rechazo transitorio sin sobrescribir el resultado original.
- **Resultados terminales protegidos:** `atomic_outcome` nunca reemplaza una fila en estado terminal (`executed`, `rejected`, `expired`, `unknown`, `failed`); un rechazo por cola llena sobre un comando ya ejecutado devuelve el resultado original.
- **Post-efecto desconocido:** cualquier excepción del driver durante o después del efecto físico produce `unknown` con la correlación original, sin snapshot ni avance de revisión, y sin repetir el efecto en recovery.
- **Recovery:** al arrancar, cualquier comando en `executing` pasa a `unknown`, se archiva el envelope en `outbox` y se emite un evento `CommandResult` durable; nunca se re-ejecuta automáticamente.

## 4. Comandos y resultados reales

```bash
./scripts/verify-agent.sh
```

Resultado:

```text
=== Agent unit tests ===
Ran 78 tests in 0.552s
OK

=== Contract schema validation ===
All contracts passed formal validation (offline registry + fragment pointers).
All fixtures passed formal validation (offline registry).
=== Agent verification complete ===
```

Desglose:

- 24 tests originales del agente siguen pasando.
- 54 tests de C11 pasan.
- Validación formal offline de 21 schemas + 2 OpenAPI + 69 fixtures pasa.

## 4.1 Correcciones aplicadas (encargo 31/36)

- **Sequence estricta:** `SetLight`/`SetLightingMode` exigen `commandSequence` entero `>= 0`; bool, float, string, negativo o ausente se rechazan como `invalidPayload` antes de cualquier efecto.
- **Thread owner:** el callback de red nunca toca SQLite. Las órdenes rechazadas por cola llena se encolan en una cola thread-safe y el hilo principal las drena/persiste.
- **Recovery de correlación:** al recuperar un comando `executing` como `unknown`, se reutiliza el `correlationId` de admisión; si no existe, se genera un UUID único y se persiste consistentemente.
- **Outbox archive:** cada `CommandResult` se archiva en tabla `outbox`; si el bounded `events` lo poda, un *replay* exacto lo reinserta con el mismo `eventId`/`correlationId` sin nuevo efecto.
- **Migración DDL aditiva:** `Store` detecta columnas faltantes (`event_id`, `correlation_id`) con `PRAGMA table_info` y las añade con `ALTER TABLE`, preservando filas, comandos y eventos existentes.
- **Atomicidad completa:** `_execute` devuelve un delta de estado; `atomic_outcome` aplica estado, `stateRevision`, resultado y evento en una sola transacción SQLite. Un fallo de escritura post-efecto deja el comando en `executing` y recovery emite `unknown` sin repetir el efecto.
- **Fail-closed en validación:** `schema_helper.py` lanza error si `jsonschema` no está disponible; `verify-agent.sh` usa el Python del venv de contratos.

## 4.2 Correcciones aplicadas (encargo 34/36)

- **Metadata de admisión separada:** `AdmissionQueue` almacena el body wire sin mutar y guarda `correlationId` en un envelope interno. El `device-command.json` sigue prohibiendo propiedades extra; la comparación de duplicados usa solo el contenido del comando.
- **Protección de resultados terminales:** `reject_queue_full` consulta el registro previo antes de persistir; si ya existe un resultado terminal para el mismo body exacto, devuelve ese resultado sin overwrite. `atomic_outcome` rechaza insert/update sobre filas terminales.
- **Excepción post-efecto como `unknown`:** cualquier `ValueError`/`Exception` del driver durante o después del efecto se clasifica como `unknown`, no como `rejected`, y recovery no repite el efecto.
- **Revisión efectiva:** `stateRevision` solo avanza cuando `light_on` o `lighting_mode` cambian realmente. Los comandos que no alteran el estado reportan la revisión actual sin bump.
- **Recovery con outbox:** `_recover_executing` archiva el envelope `unknown` en `outbox` dentro de la misma transacción, permitiendo replay tras poda sin pérdida de `eventId`/`correlationId`.
- **Validación de UUID centralizada:** `models.is_uuid()` usa `uuid.UUID`; no hay regex defectuosas.
- **Tipos inválidos transitorios:** un comando con `type` no implementado se rechaza como `invalidPayload` sin persistir un `CommandResult` schema-inválido.
- **Portabilidad:** `verify-agent.sh` y `schema_helper.py` descubren `purelib` del venv con `sysconfig`, sin hardcodear `python3.15`.
- **CLI:** `simulator/control.py` exige `--mode` explícito para `SetLightingMode` y default method-aware `armed` solo para `SetSecurityMode`; `--sequence` es obligatorio para luz.

## 4.3 Correcciones aplicadas (encargo 37/39)

- **No-op inicial modo auto:** `atomic_outcome` compara `light_on` y `lighting_mode` contra los mismos defaults efectivos que usa el agente (`False` y `"auto"`). `SetLightingMode auto` sobre una DB vacía no produce un cambio real y deja `stateRevision` en `0`; cambiar a `manual` sí avanza la revisión.
- **Duplicados con original aún en cola:** `AdmissionQueue` registra en memoria los `commandId` admitidos a `inbound`. Un duplicado exacto de un comando pendiente devuelve `pending` sin encolarlo de nuevo; un duplicado con body cambiado devuelve `duplicateChanged` transitorio sin cancelar la ejecución original. El worker no escribe en SQLite.
- **Rechazo por cola llena transitorio:** `reject_queue_full` nunca persiste un resultado terminal por overflow; solo reproduce un resultado terminal previo o devuelve un rechazo transitorio. Esto evita que un duplicado en la cola de rechazos cancele una orden original admitida con `202`.
- **Compatibilidad legacy:** `_recover_executing` prioriza `correlation_id` de columna, hace fallback al `correlationId` legado dentro del body JSON, y solo genera un UUID nuevo si ambos faltan. La comparación de duplicados ignora la metadata interna `correlationId` de filas antiguas, preservando el body histórico sin exponer campos schema-inválidos.
- **CLI schema-válido:** `simulator/control.py` exige `--sequence` para todo comando v1, rechaza secuencias negativas antes de escribir el JSON y valida `--mode` según el tipo. Los ejemplos de operación reflejan flags correctos.

## 4.4 Correcciones aplicadas (encargo 40/42)

- **Wire-shape antes del replay:** `Commands._validate_wire_shape()` valida keys, tipos y payload antes de la deduplicación. Un comando entrante con `correlationId`, keys extra, tipo `1` en lugar de `true`, o `1.0` en lugar de `1` se rechaza como `invalidPayload` transitorio, sin sobrescribir el original ni ejecutar. Una orden válida en forma pero expirada sigue devolviendo el resultado durable original.
- **Comparación canónica type-preserving:** `_commands_equal` usa `json.dumps(sort_keys=True)` para ignorar orden de keys pero mantener `true`/`1`/`1.0` distintos.
- **Lock del mapa in-flight:** `AdmissionQueue.put()` realiza la detección de duplicado, el enqueue y el registro en `inflight` bajo un mismo lock, evitando que `complete()` elimine un id antes de que se haya registrado. El mapa queda acotado por la capacidad de la cola.
- **Backfill de terminal legacy:** `Store.ensure_event_persisted()` puede reconstruir el envelope desde el resultado durable completo (`eventId`, `correlationId`, snapshot/rev) cuando no hay outbox. Filas V0 incompletas se etiquetan como límite de compatibilidad: no se fabrican eventos, pero una orden nueva y distinta avanza normalmente.
- **Executing → unknown in-process:** si una orden duplicada encuentra la fila original aún en `executing` (por fallo del outcome), `apply`/`reject_queue_full` la finalizan como `unknown` durable y archivable, sin repetir el efecto. Si SQLite sigue fallando, se devuelve un `unknown` transitorio explícito.

## 4.5 Correcciones aplicadas (encargo 44/46)

- **Guard wire completo C07:** `_validate_wire_shape()` aplica los requisitos compartidos del contrato a todos los métodos: `commandSequence` entero `>= 0` obligatorio para `SetSecurityMode`/`OpenDoor`; `attemptId` opcional UUID/null para luz; `attemptId` UUID obligatorio para puerta. `SetSecurityMode` sin secuencia y `OpenDoor` con `attemptId` no-UUID se rechazan antes del efecto. `OpenDoor` con `attemptId` null es forma válida pero `Access` lo deniega sin pulso.
- **Backfill con evidencia completa:** `Store.ensure_event_persisted()` solo reconstruye eventos `executed` cuando el resultado completo pasa `is_complete_command_result()` y dispone de `appliedAtUtc` conocido. Errores sin timestamp original, `stateRevision` booleano, snapshots parciales o filas V0 incompletas no generan envelopes fabricados; se devuelve `unknown` explícito conservando el historial.
- **Correlación original prevalece:** `_durable_correlation_id()` prioriza `correlation_id` de columna, luego el `correlationId` legacy del body, y solo al final la correlación de admisión de una reentrega. `_finalize_executing_as_unknown()` usa esa correlación durable, por lo que el resultado/evento/outbox `unknown` conserva la identidad C1 del flujo original.
- **Resultados incompletos no se presentan como v1:** `apply` y `reject_queue_full` verifican que un resultado terminal sea completo antes de replay; de lo contrario devuelven `unknown` transitorio con correlación conocida, sin borrar ni alterar la fila legacy.

## 5. Ejemplo de resultado sintético

Un `SetLight on` ejecutado en modo simulado produce:

```json
{
  "schemaVersion": 1,
  "type": "CommandResult",
  "eventId": "<uuid>",
  "occurredAtUtc": "2026-11-01T22:15:00Z",
  "correlationId": "<uuid>",
  "payload": {
    "commandId": "cmd-SetLight-on-001",
    "status": "executed",
    "type": "SetLight",
    "reasonCode": null,
    "reason": null,
    "snapshot": {
      "lightOn": true,
      "lightingMode": "manual",
      "source": "simulated",
      "appliedAtUtc": "2026-11-01T22:15:00Z"
    },
    "stateRevision": 1,
    "eventId": "<uuid>",
    "correlationId": "<uuid>"
  }
}
```

## 6. Límites explícitos

- **No Azure:** el transporte `AzureTransport` sigue existiendo pero no se conecta ni envía datos reales. `LocalTransport` es el usado en las pruebas C11.
- **No backend .NET:** no se invocan las APIs Identity/Home.
- **No SQL real:** SQLite local aislado en temp dirs de tests.
- **No app móvil:** C11 no toca `mobile-app/`.
- **No firmware físico:** modo real falla explícito; solo se valida el adaptador simulado.
- **No nuevos actuadores:** se conservan puerta/seguridad existentes; no se añaden cámara/Blob/WebRTC.

## 7. Pendientes que requieren autorización

- Conectar `AzureTransport` a un IoT Hub real (consumer group, credenciales).
- Implementar modo real con controladores GPIO/Camera/huella física.
- Integrar con backend Home API (C10) para recibir órdenes reales.
- Blob para capturas de imagen.
- WebRTC / reconocimiento facial.

## 8. Estado Git

Commits locales de C11:

```text
db262a4 C11 correccion: sequence estricta, thread owner, recovery corr, outbox, migracion DDL, atomicidad
35e3ebe C11 doc: hash de commit y estado Git
ac83e9c C11: agente Pi local, CommandResult durable conforme contrato v1
```

Archivos incluidos:

- `documentacion/device/raspberry-agent/src/`
- `documentacion/device/raspberry-agent/tests/`
- `documentacion/device/raspberry-agent/config/`
- `documentacion/device/raspberry-agent/pyproject.toml`
- `documentacion/device/raspberry-agent/README.md`
- `documentacion/device/raspberry-agent/OPERACION.md`
- `documentacion/device/raspberry-agent/deploy/casa-pi.service`
- `documentacion/device/raspberry-agent/simulator/`
- `documentacion/desarrollo/C11-runbook.md`
- `scripts/verify-agent.sh`

No se versionan:

- `VERIFICACION*.json` (evidencia Azure histórica).
- `SIMULACION_AZURE.md` (guía de conexión Azure).
- `deploy/azure-dependencies.json` (inventario Azure).
- venv, DBs, `__pycache__`, outputs de simulación.

Los 12 untracked originales de la raíz permanecen sin `git add`.
