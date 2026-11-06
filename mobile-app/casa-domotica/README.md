# Casa Domótica — Mobile app (C08 base)

Base de Expo + React Native + TypeScript para Android. C08 es un esqueleto local; no conecta al backend ni simula éxito.

## Estructura

```text
app/                  # Expo Router entry points
src/
  app/providers/      # App-level providers (SafeArea, etc.)
  features/           # Feature modules (home, etc.)
  shared/             # Theme, components, utilities
__tests__/            # Unit tests
```

## Requisitos

- Node.js compatible con Expo SDK 58 (oficialmente `^22.13.0 || ^24.3.0 || ^26.0.0 || >=27.0.0`, según `engines` de `expo@58.0.22`).
- Expo SDK 58, React Native 0.88.1, React 19.3.0, TypeScript 6.0.3 (validado por `npx expo-doctor`).
- Android SDK/AVD o dispositivo físico para ejecutar en Android (no disponible en este entorno).

## Scripts

```bash
cd mobile-app/casa-domotica
npm install
npm run typecheck
npm run lint
npm run test
npx expo start --android   # requiere Android SDK/AVD o adb reverse + dispositivo
```

## Conexión local al backend

Con un emulador Android, la dirección del host es `10.0.2.2`.
Con un dispositivo físico, usar `adb reverse tcp:5001 tcp:5001` y `adb reverse tcp:5002 tcp:5002`.

- Identity API: http://localhost:5001
- Home API: http://localhost:5002

## Estado C08

- Pantalla base muestra "desconectado (C08)" sin afirmar que la casa está encendida.
- Autenticación real, órdenes de luz, ingesta de telemetría y navegación completa quedan para C09–C13.
