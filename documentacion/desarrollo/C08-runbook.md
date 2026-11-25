# C08 — Base compilable nativa: backend + mobile (encargo 19/30)

**Plan:** P001-r2 · **Encargo:** C08 · **Intervención:** 19/30  
**Fecha:** 1 de noviembre de 2026  
**Alcance:** esqueleto local compilable. No autenticación funcional, no órdenes reales, no ingesta Azure, no APK.

## 1. Estructura entregada

```text
backend/
├── global.json
├── Directory.Build.props
├── Identity/
│   ├── CasaDomotica.Identity.sln
│   ├── src/Domain/Application/Infrastructure/Api
│   └── tests/Domain.Tests/Application.Tests
├── Home/
│   ├── CasaDomotica.Home.sln
│   ├── src/Domain/Application/Infrastructure/Api
│   └── tests/Domain.Tests/Application.Tests
└── Home.Functions/
    └── CasaDomotica.Home.Functions.csproj (compila, sin triggers activos)

mobile-app/casa-domotica/
├── app/                  # Expo Router
├── src/
│   ├── app/providers/
│   ├── features/home/
│   └── shared/{theme,components}
├── __tests__/
├── scripts locales en scripts/
└── package.json + package-lock.json

scripts/
├── start-identity.sh
├── start-home.sh
├── test-backend.sh
└── health-smoke.sh
```

## 2. Decisiones de arquitectura

- **Clean Architecture** por microservicio: `Domain` no referencia infraestructura, EF, Azure ni HTTP; `Application` solo referencia `Domain`; `Infrastructure` implementa puertos; `Api` compone todo.
- **Independencia de puertos:** Identity en `http://localhost:5001`, Home en `http://localhost:5002`.
- **Persistencia C08:** repositorios en memoria. C09/C10 introducirán EF + Azure SQL sin tocar Domain.
- **Tokens JWT C08:** `StubTokenService` no criptográfico; C09 lo reemplaza por firma real con JWKS.
- **Endpoints C08:** todos los endpoints de negocio devuelven `501 Not Implemented`. Solo `/health` responde `200`.
- **Home.Functions settings:** `backend/Home.Functions/local.settings.json` se desversionó del repositorio (`git rm --cached`) y se añadió a `.gitignore`. Se versiona `local.settings.example.json` como plantilla sin secretos:
  - `AzureWebStorage`: `UseDevelopmentStorage=false` (no arranca host de Functions sin Azurite; se documenta explícitamente).
  - `FUNCTIONS_WORKER_RUNTIME`: `dotnet-isolated`.
  - El `.csproj` copia `local.settings.json` solo si existe (`Condition="Exists('local.settings.json')"`), por lo que un `git clone` fresco compila sin el archivo local.
- **GUIDs de soluciones:** los placeholders (`{SRC_ID}`, `{DOMAIN_ID}`, etc.) de `backend/Identity/CasaDomotica.Identity.sln` y `backend/Home/CasaDomotica.Home.sln` se reemplazaron por GUIDs reales generados con `uuidgen`.
- **Home.Functions:** compila con el SDK de Azure Functions, no tiene funciones registradas. C12 añadirá el trigger de ingesta cuando exista consumer group y autorización.
- **Mobile:** Expo SDK 58, React Native 0.88.1, React 19.3.0, Node 26 compatible según `engines` de Expo. Pantalla base muestra "desconectado (C08)" sin afirmar estado de la casa.

## 3. Comandos locales y resultados

### Backend

```bash
./scripts/test-backend.sh
```

Resultado actual:

```text
=== Building Identity ===
Build succeeded. 0 Warning(s), 0 Error(s)
Passed! Identity.Domain.Tests: 2
Passed! Identity.Application.Tests: 1
=== Building Home ===
Build succeeded. 0 Warning(s), 0 Error(s)
Passed! Home.Domain.Tests: 2
Passed! Home.Application.Tests: 1
=== Building Home.Functions (no active triggers) ===
Build succeeded. 0 Warning(s), 0 Error(s)
=== Backend tests complete ===
```

### Health smoke

```bash
./scripts/health-smoke.sh
```

Resultado:

```text
=== Starting smoke services ===
Identity -> http://localhost:5001
Home     -> http://localhost:5002
=== Waiting for readiness ===
OK    Identity /health http://localhost:5001/health -> HTTP 200
OK    Home /health http://localhost:5002/health -> HTTP 200
OK    Identity process 49013 owns port 5001
OK    Home process 49014 owns port 5002
=== Asserting business endpoints are 501 ===
OK    Identity business endpoint -> HTTP 501
OK    Home business endpoint -> HTTP 501
=== Smoke passed ===
```

Características de seguridad/portabilidad:

- Usa `mktemp -d` respetando `$TMPDIR`; logs y PIDs aislados en ese directorio.
- `trap cleanup` se instala **antes** de lanzar procesos; al terminar mata solo sus propios PIDs y hace `wait`.
- Ejecuta los DLL compilados directamente (`dotnet <dll>`) para evitar huérfanos de `dotnet run`.
- **Preflight port check:** si el puerto ya está ocupado por otro proceso, falla inmediatamente sin matar al ocupante.
- **Readiness poll acotado:** espera hasta `MAX_WAIT_SEC` (default 30 s) consultando `/health`.
- **Verificación de propiedad del puerto:** tras readiness confirma que el PID propio es quien escucha (mitiga TOCTOU).
- **Asserts exactos:** `/health` debe ser `200`; un endpoint de negocio de cada API debe ser `501`.
- Puerto configurable vía `IDENTITY_PORT` / `HOME_PORT` para pruebas aisladas.

Pruebas dirigidas realizadas:

| Escenario | Resultado |
|---|---|
| Smoke normal | EXIT 0, 200 + 501 en ambas APIs, procesos limpios. |
| Puerto ocupado por `python3 -m http.server 5001` | EXIT 1, ocupante no eliminado. |
| Concurrencia real (primer smoke ya escuchando) | Segundo smoke EXIT 1; primero EXIT 0. |
| Señal `TERM` durante smoke | Procesos dotnet terminados, puertos liberados. |

### Mobile

```bash
cd mobile-app/casa-domotica
npm install
npm run typecheck   # 0 errores
npm run lint        # 0 errores
npm run test        # 1 passed
npx expo-doctor     # 20/20 checks passed
```

## 4. Versiones y fuentes

| Paquete | Versión | Fuente / justificación |
|---|---|---|
| .NET SDK | 10.0.401 | `dotnet --list-sdks` local; `global.json` fija `10.0.100` con `latestFeature`. |
| Expo SDK | 58.0.22 | Última estable comprobada (`npm view expo versions`); `engines` incluye Node 26. |
| React Native | 0.88.1 | Requerido por `jest-expo` 58 y Expo SDK 58 (`@react-native/jest-preset ^0.88.1`). |
| React | 19.3.0 | Peer de React Native 0.88; Expo doctor valida 19.3.0. |
| TypeScript | 6.0.3 | Recomendado por `expo-doctor` para SDK 58. |
| Jest | 30.5.2 | Recomendado por `expo-doctor` para SDK 58; compatible con `jest-expo` 58. |

## 5. Límites explícitos

- **No conexión Azure:** no se crearon ni configuraron recursos; no se envió telemetría ni se conectó a SQL.
- **No APK:** Android SDK/AVD no está instalado; `expo start --android` requiere ese tooling.
- **No autenticación real:** endpoints de login/refresh/logout devuelven 501.
- **No ingesta de funciones:** `Home.Functions` compila pero no tiene triggers; C12 pendiente.
- **No SQLite/AsyncStorage en el teléfono:** sesión y caché en memoria para C08.

## 6. Pendientes que requieren autorización

- Crear consumer group dedicado en IoT Hub.
- Instalar Android SDK/AVD, Azure Functions Core Tools, Azurite si se desea ejecutar localmente con listeners.
- Login real contra SQL, migraciones EF, firma JWT real.
- Órdenes de luz con CommandResult durable (C10).
- Navegación completa y pantallas adicionales (C13).

## 7. Estado Git

Repositorio local inicializado (no existía ancestro). Commits locales de C07 y C08:

```text
789f0f6 C08 corrección: health-smoke seguro, local.settings protegido, GUIDs sln
5406edb C08 doc: versiones validadas por expo-doctor y notas de commit
a3f54b3 C07 local contracts + C08 base compilable (Identity/Home + Expo mobile). No Azure. Independent verification pending.
```

- No remote, no push.
- No se modificó la configuración global de Git.
- Git asignó autor local automáticamente a partir del usuario/hostname del sistema (`José Ortiz <karma007@Joses-MacBook-Air.local>`); no se inventó identidad externa.

## 8. Notas post-commit

- `mobile-app/casa-domotica/README.md` fue ajustado después del commit para reflejar las versiones finales validadas por `expo-doctor`.
- Los archivos originales del proyecto (`mobile-app/paquete-opencode 2/`, `rasberrypi4/`, documentación original, `.opencode/equipo/`) permanecen sin `git add`.
- `backend/Home.Functions/local.settings.json` se desversionó (`git rm --cached`) y se mantiene local; `local.settings.example.json` está versionado como plantilla.
