# Casa Domótica

Aplicación móvil y servicios backend para una casa domótica con Raspberry Pi/ESP32 y servicios de Azure.

## Estado actual

- **Identity, Home, Security, Notifications y Assistant** están implementados en .NET 10 y desplegados en Azure.
- La **app móvil** en React Native/Expo/TypeScript está conectada a las APIs reales; no usa datos simulados en producción.
- El **agente nuevo** de `device/agent` está en evaluación: usa un ESP32 como placa de E/S, emite `DeviceStateReported` v2 y soporta captura. Todavía no reemplaza al agente histórico.
- El **agente histórico** de `documentacion/device/raspberry-agent` se conserva como referencia.
- La integración física completa, la cámara CSI, `StartVideo` y la aceptación en Raspberry Pi 4B siguen pendientes. No se presentan como terminadas.

## Estructura

```text
backend/
├── Identity/          Login, sesiones, roles, miembros e invitaciones
├── Home/              Casa, luces, órdenes, telemetría, capturas y video
├── Security/          Seguridad, actividad, incidentes, capturas y biometría
├── Notifications/     Preferencias y correo
├── Assistant/         Consultas de solo lectura con Azure OpenAI
└── Home.Functions/    Ingesta de eventos de IoT Hub
contracts/             OpenAPI, JSON Schema y fixtures
device/                Firmware ESP32 + agente nuevo + instalación en Raspberry Pi
documentacion/         Arquitectura, planes, contratos y agente histórico
mobile-app/            App Expo/React Native
rasberrypi4/           Arranque de la Raspberry virtual con QEMU
scripts/               Despliegue, pruebas y arranque local
infra/                 APIM
```

## App local

Requisitos: Node compatible con Expo SDK 58 y acceso a los servicios configurados.

```bash
cd mobile-app/casa-domotica
npm ci
npx expo start --web --port 8089
```

Para Android:

```bash
npm run android
```

El archivo `.env.local` contiene solo URLs públicas de los servicios y está fuera de Git. No colocar claves ni cadenas de conexión en variables `EXPO_PUBLIC_*`. En web no se persiste el refresh token; para persistencia real usar Android/Expo Go.

## Backend local

El backend usa Azure SQL, Key Vault, Azure SignalR, IoT Hub, Service Bus y Blob. No hay un modo completamente offline ni Docker Compose. Para ejecutarlo en local hay que exportar la configuración protegida y permitir temporalmente la IP local en Azure SQL.

Consulta `documentacion/desarrollo/ESTADO_BACKEND_AZURE.md` para el estado detallado y `documentacion/desarrollo/PLAN_MAESTRO_ETAPAS.md` para el plan por etapas.

## Verificación

```bash
dotnet test backend/Home/CasaDomotica.Home.sln --verbosity quiet
dotnet test backend/Identity/CasaDomotica.Identity.sln --verbosity quiet
dotnet test backend/Security/tests/CasaDomotica.Security.Domain.Tests/CasaDomotica.Security.Domain.Tests.csproj --verbosity quiet
dotnet test backend/Security/tests/CasaDomotica.Security.Infrastructure.Tests/CasaDomotica.Security.Infrastructure.Tests.csproj --verbosity quiet
dotnet test backend/Assistant.Tests/CasaDomotica.Assistant.Tests.csproj --verbosity quiet
dotnet test backend/Notifications/tests/CasaDomotica.Notifications.Tests/CasaDomotica.Notifications.Tests.csproj --verbosity quiet

cd mobile-app/casa-domotica
npm test -- --runInBand --no-watchman
npm run typecheck
npm run lint
```

Contratos:

```bash
cd contracts/v1
../.venv/bin/python tests/validate_contracts.py
../.venv/bin/python tests/validate_fixtures.py
../.venv/bin/python tests/matrix_check.py
../.venv/bin/python tests/adversarial_audit.py
```

Agente nuevo:

```bash
python3 -m venv .venv-device
. .venv-device/bin/activate
pip install -r device/agent/requirements.txt jsonschema referencing
python device/tests/test_agent_local.py
```

## Dispositivo físico

- Firmware y cableado: `device/firmware/casa_esp32/`
- Agente nuevo: `device/agent/`
- Instalación en Raspberry Pi: `device/deploy/PI-CHECKLIST.md`
- Agente histórico: `documentacion/device/raspberry-agent/`
- Raspberry virtual: `rasberrypi4/README.md`

No flashear hardware ni enviar correos reales sin autorización explícita.
