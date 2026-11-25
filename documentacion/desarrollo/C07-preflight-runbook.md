# C07 — Preflight y contratos del primer flujo (corrección C07, intervención 15/18)

**Plan:** P001-r2 · **Encargo:** C07 corrección · **Intervención:** 15/18 (quedan 3)  
**Fecha de observación:** 31 de octubre de 2026  
**Autor:** subagente implementador C07

## Resumen de la corrección

La tercera pasada de C07 corrige los defectos concretos detectados por el revisor:

1. **Matriz real:** `matrix_check.py` carga las operaciones de los OpenAPI, compara `security`, `status`, `schema` y fixture, y valida el contenido del fixture contra el schema exacto declarado por el OAS.
2. **Manifest de enlaces explícito:** `tests/matrix_links.json` versionado con `apiPath/method/direction/status/schema/fixture`.
3. **JWT separado de HTTP body:** `identity/service-token-request.json` es un body sintáctico con `grantType` + assertion placeholder; los claims JWT se prueban en `jwt-contract.json`.
4. **Home command resource:** terminal requiere `result` objeto no nulo con `status` coincidente; invariante C10 (`commandId`/`type` iguales) en checker semántico.
5. **CommandResult:** `rejected`/`expired`/`unknown`/`failed` requieren `reasonCode` no nulo; `pending`/`executed` lo requieren nulo.
6. **Punteros de fragmento internos:** `validate_contracts.py` resuelve `#/$defs/...` contra el mismo documento.
7. **Auditoría adversarial:** `tests/adversarial_audit.py` inyecta mutaciones temporales y verifica que el checker las rechace aunque los archivos existan.
8. Sin tocar agente/app/backend/Git/registro ni consumir/recolectar secretos.

## 1. Cambios / archivos

Nuevos/modificados dentro de `contracts/v1/**` y `documentacion/desarrollo/**`:

```text
contracts/
├── .gitignore
├── requirements-dev.txt
└── v1/
    ├── README.md
    ├── openapi/
    │   ├── identity-api.json
    │   └── home-api.json
    ├── schemas/
    │   ├── authz-check-request.json
    │   ├── authz-check-response.json
    │   ├── command-result.json
    │   ├── common.json
    │   ├── device-command.json
    │   ├── device-twin.json
    │   ├── home-command-resource.json
    │   ├── home-command-response.json
    │   ├── home-status.json
    │   ├── identity-jwks.json
    │   ├── identity-login-request.json
    │   ├── identity-logout-request.json
    │   ├── identity-me-response.json
    │   ├── identity-refresh-request.json
    │   ├── identity-service-token-request.json
    │   ├── identity-service-token-response.json
    │   ├── identity-token-response.json
    │   ├── jwt-contract.json
    │   ├── light-command-request.json
    │   ├── problem-details.json
    │   └── telemetry-envelope.json
    ├── fixtures/
    │   ├── authz/
    │   ├── command-result/
    │   ├── device-command/
    │   ├── device-twin/
    │   ├── home-api/
    │   ├── identity/
    │   ├── jwt/
    │   ├── negative-mutants/
    │   └── telemetry-envelope/
    └── tests/
        ├── adversarial_audit.py            (nuevo)
        ├── matrix_check.py                 (reescrito)
        ├── matrix_links.json               (nuevo)
        ├── validate_contracts.py
        └── validate_fixtures.py

documentacion/desarrollo/
└── C07-preflight-runbook.md (este archivo)
```

No se modificaron archivos del agente Raspberry, del paquete móvil, de la documentación original, ni de `.opencode/equipo/P001.md`.

## 2. Decisiones cerradas (propuestas para revisión) y pendientes

### Perfiles de token JWT

| Perfil | Emisor | Audiencia | Claims clave | Vida dev |
|---|---|---|---|---|
| Usuario access | `Identity` | `["Identity.Public", "Home.Public"]` (array explícito) | `sub`, `sid`, `jti`, `scope` | 300 s |
| Usuario refresh | hash opaco server-side | — | `tokenFamily`, `sessionId`, `hash` | 604800 s |
| Servicio assertion (Home → Identity.TokenEndpoint) | `service:home` | `Identity.TokenEndpoint` | `iss`, `sub`, `client_id=home`, `jti` | ≤ 60 s |
| Servicio token (Home → Identity.Internal) | `Identity` | `Identity.Internal` | `sub=service:home`, `client_id=home`, `scope=identity:authorize` | 300 s |

### Decisiones de negocio reflejadas

| Tema | Decisión |
|---|---|
| 202 | `pending`; nunca efecto aplicado. |
| CommandResult | `executed` exige snapshot `{lightOn, lightingMode, source, appliedAtUtc}` y `stateRevision` entero; `reasonCode` null. |
| reasonCode | `null` para `pending`/`executed`; `rejected` → `{invalidPayload, unauthorized, forbidden, duplicateChanged, sequenceRejected, deviceRejected}`; `expired` → `expired`; `unknown` → `unknown`/`failed`; `failed` → `failed`. |
| Pending | Estado de orden Home, no resultado Pi. |
| Twin | Solo umbrales/reportSeconds/version; `lightingMode` legado ignorado con advertencia. |
| Autorización | Online por request y antes de dispatch; 401/403/503 con bodies unívocos; sin cache. |
| Logout | Público, refresh token en body, 204 idempotente. |
| Idempotencia | Clave requerida; replay mismo resultado; 409 si contenido difiere. |
| deviceId | Requerido en orden Pi como check adicional, no autoridad. |
| commandSequence | Generado Home, persistente por luz. |
| IDOR | 404 si no es miembro; no enumerar casas ajenas. |
| Replay | 202 `HomeCommandResponse` pending; 200 `HomeCommandResource` terminal; no crea evento ni vuelve a pending. |

### Correcciones localizadas respecto a la revisión

| Punto | Cambio realizado |
|---|---|
| A `/authz/check` | Único endpoint. Security `serviceBearerAuth`; body `userId`/`sessionId`/`houseId`/`action`. 200 solo `decision=allowed`; 403 denegado/revocado; 503 indisponible. |
| B logout/TTLs | `security: []`; refresh token en body; 204 idempotente. `expiresIn=300`, `refreshExpiresIn=604800`; assertion ≤ 60 s. |
| C JWT/JWKS | `jwt-contract.json` unificado; `object_pairs_hook` detecta duplicados; JWKS en `/api/v1/identity/.well-known/jwks.json`; JWK EC/P-256/ES256 sin `d`. |
| D replay | 202 pending / 200 terminal / 409 conflicto; `commandId` original. |
| E reasonCode | Requerido para terminal error; null para pending/executed; validado en schema y semantic checker. |
| F delta C11 | Tabla en §3; no se toca Python del agente. |
| G matriz real | `matrix_check.py` carga OAS; `matrix_links.json` explícito; valida security/status/schema/contenido; auditoría adversarial incluida. |
| H docs | Lenguaje corregido: runtime empty no es evidencia de auditoría; checks control plane no prueban application code. |

## 3. Tabla delta C11 (agente actual vs contrato v1)

| Aspecto | Agente actual | Contrato v1 (C07) | Impacto / decisión |
|---|---|---|---|
| `correlationId` | No lo genera/usaba | Requerido en eventos, requests y responses | Agente debe propagar el recibido o generar uno en cada mensaje. |
| `type` en resultados válidos | `CommandResult` fijo no siempre usado | `type` en `CommandResult` = `{SetLight, SetLightingMode, SetSecurityMode, OpenDoor, CaptureImage}` | Agente debe incluir `type`. |
| Snapshot | No aplica / no envía | `executed` exige snapshot completo + `stateRevision` | Agente debe capturar estado real/simulado y enviarlo. |
| `stateRevision` | No existe | Entero monotónico por luz, validado por Home | Agente debe persistir e incrementar por luz. |
| `seq` / `deviceId` | No los usaba | `commandSequence` generado Home; `deviceId` check adicional | Agente valida que `deviceId` coincide y serializa `commandSequence`. |
| TTL de orden | No forzado | Ventana de orden ≤ 30 s (`expiresAtUtc - issuedAtUtc`) | Agente rechaza orden expirada. |
| `failed` | No modelado | Nuevo estado terminal con `reasonCode=failed` | Agente puede emitir `failed` cuando corresponda. |
| Claim/efecto/finish | No atómico | Claim, efecto y `CommandResult` fin en la misma transacción lógica | Si falla después del efecto: estado `unknown`, no re-ejecutar automáticamente. |
| Recovery `unknown` | No modelado | Crash post-claim produce `unknown` con `commandId`/`eventId` duradero | Operador humano o replay HTTP decide; no retry automático. |
| Replay | No existe | Replay HTTP idempotente; 202 pending / 200 terminal | Agente no reabre estado histórico; Home mantiene el recurso. |
| Modo twin/lineage | No diferenciado | `lightingMode` legado se ignora con advertencia diagnóstica | No sobrescribir `lighting_mode` local con twin antiguo. |

## 4. Comandos locales y resultados exactos

### Instalación de dependencias formales (autorizado, aislado)

```bash
cd contracts
python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install jsonschema referencing openapi-spec-validator
.venv/bin/python -m pip freeze > requirements-dev.txt
```

### Validación formal (trifecta + auditoría adversarial)

```bash
cd contracts/v1
../.venv/bin/python tests/validate_contracts.py
../.venv/bin/python tests/validate_fixtures.py
../.venv/bin/python tests/matrix_check.py
../.venv/bin/python tests/adversarial_audit.py
```

Resultado actual:

```text
Formal contract validation results
Total: 23, failures: 0
All contracts passed formal validation (offline registry + fragment pointers).

Formal fixture validation results
Manifest version: 1.0.0
Total fixtures: 69
Shape mismatches: 0, Semantic mismatches: 0
All fixtures passed formal validation (offline registry).

Endpoint / security / schema / fixture matrix (loaded from OpenAPI)
Matrix valid: 22 links verified against OpenAPI (security, status, schema, fixture content).

Adversarial audit results
All 6 adversarial cases were correctly rejected.
```

### Versiones de herramientas

```text
azure-cli 2.91.0
dotnet 10.0.401
node v26.8.1
npm 11.19.0
python 3.15.0
java 26.0.2.1
git 2.54.0 (Apple Git-157)
jq-1.7.1-apple
jsonschema 4.26.0
openapi-spec-validator 0.9.0
referencing 0.37.0
```

### Faltantes

```text
func          -> FUNC_NOT_FOUND
adb           -> ADB_NOT_FOUND
emulator      -> EMULATOR_NOT_FOUND
Android SDK   -> ANDROID_SDK_NOT_FOUND
```

## 5. Inventario Azure observado vs documental

No se ejecutaron nuevas consultas Azure en esta corrección. El inventario observado en entregas anteriores sigue vigente:

- IoT Hub `i9n-karma-iothub` F1 Active; **solo consumer group `$Default`**.
- Storage `sti9nkarma26` Standard_LRS privado TLS1.2.
- 4 Web Apps y 3 Function Apps `Running` según portal, con runtime `""` en la vista documental previa.
- SQL server `sql-i9n-karma26` con 4 bases `Paused`.
- SignalR, APIM, Cognitive, Communication, Maps confirmados.
- Service Bus y VM TURN no creados.

**Notas corregidas:**

- El runtime `""` en la documentación histórica **no es evidencia de auditoría** de que no haya código publicado; solo refleja una vista previa sin inspección directa.
- Los checks de control plane no prueban código de aplicación.
- No se inspeccionaron ni listaron claves, connection strings ni secrets en esta corrección.

## 6. Operaciones reales siguientes con posible consumo (sin ejecutar)

| Operación | Recurso | Posible consumo/cargo |
|---|---|---|
| Crear consumer group dedicado | IoT Hub | Control plane, sin cargo directo; modifica recurso existente |
| Instalar Core Tools / Azurite / Android SDK | Local | Sin cargo Azure |
| Login/SELECT1/migraciones SQL | Azure SQL | Reanuda bases paused; consume crédito free tier |
| Enviar telemetría Pi → IoT Hub | IoT Hub F1 | Cuota 8,000 mensajes/día |
| Desplegar Functions/App Service | Azure | Ejecuciones/storage según uso |
| Consumir Event Hubs data-plane | IoT Hub | Mensajes + checkpoints |

## 7. Gate C07 — ¿apto?

**Veredicto local: los contratos, fixtures, matriz OAS y auditoría adversarial pasan sin errores. C07 está listo para revisión formal, pero no se declara integrado ni aprobado hasta que el revisor lo acepte.**

### Subpasos demo posibles sin SQL/IoT real

- Fake adapter Home/app con banner de simulación.
- Unit tests de dominio con adaptadores falsos.
- Diseño de esquemas SQL sin ejecutar migraciones.
- Implementación local del agente simulado.

## 8. Estado Git / commit

- Raíz **no es repositorio Git**.
- **No se inicializó Git**.
- **No se hizo commit**.
- `contracts/.gitignore` excluye `.venv/`, `__pycache__/` y `.DS_Store` de futuros commits.

## 9. Límites

- Validación formal offline; no pruebas contra servicios Azure reales.
- Fixtures son ilustrativos; no contienen secrets ni tokens firmados reales.
- Los contratos v1 cubren solo el primer flujo de luz.
- Consumer group dedicado no existe; bloqueo real para ingesta Event Hubs.
- No se instalaron herramientas globales.
