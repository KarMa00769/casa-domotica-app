# Casa Domótica

Aplicación móvil y servicios backend para un sistema de casa domótica. El proyecto está en desarrollo: la app es una base desconectada y varias rutas del backend aún no están implementadas.

## Estructura

- `mobile-app/casa-domotica`: aplicación Android con Expo, React Native y TypeScript.
- `backend/Identity`: servicio de identidad en .NET.
- `backend/Home` y `backend/Home.Functions`: servicio de casa y Azure Functions.
- `contracts`: contratos y ejemplos de integración.
- `device`: firmware del ESP32, agente del dispositivo y paquete de instalación para la Raspberry Pi.
- `scripts`: comandos para iniciar y probar los servicios locales.

## Ejecutar localmente

Consulta [la guía de la app](mobile-app/casa-domotica/README.md) para los requisitos y comandos de Expo. Para iniciar los servicios, ejecuta `scripts/start-identity.sh` y `scripts/start-home.sh`; usa `scripts/test-backend.sh` para sus pruebas. Revisa los archivos de configuración de ejemplo y configura las credenciales localmente, sin subirlas al repositorio.

## Dispositivo físico

El firmware y el agente están en `device/`. La puesta en marcha de la placa se hace con
`device/tests/bringup.py`; el traslado a la Raspberry Pi está descrito paso a paso en
[`device/deploy/PI-CHECKLIST.md`](device/deploy/PI-CHECKLIST.md).
