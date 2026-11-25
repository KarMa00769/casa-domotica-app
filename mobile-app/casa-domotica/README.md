# Casa Domótica — aplicación Android

React Native, Expo Router y TypeScript. La aplicación exige sesión iniciada, guarda el token de renovación en `Expo SecureStore`, consulta todos los servicios reales (`Identity`, `Home`, `Security`, `Notifications` y `Assistant`) y se suscribe a SignalR (`/hubs/home`) con reconciliación REST tras cada reconexión o revocación de permisos.

## Ejecutar

Usa Node compatible con `package.json` y Expo SDK 58 (`npm ci`). Copia `.env.example` a `.env` o `.env.local` (fuera de Git) con URLs públicas HTTPS/HTTP hacia los backends o Azure API Management. Nunca coloques claves, secretos ni cadenas de conexión en variables `EXPO_PUBLIC_*`.

- En navegador: `npm run web` (configura `Cors:Origins` en los backends o APIM).
- En emulador Android: usa `10.0.2.2` o las URLs HTTPS públicas desplegadas.
- En teléfono físico: usa la URL pública HTTPS (APIM / App Service) o `adb reverse`.

## Arquitectura adaptada (Etapa 10)

- `src/core/api.ts`: cliente HTTP unificado, renovación de sesión con `SecureStore`, manejo de `correlationId`, errores tipados (`definitelyNotApplied`) y recarga de permisos ante HTTP `403`.
- `src/core/realtime.ts`: cliente SignalR JSON Hub v1 compatible con Azure SignalR Service (`/hubs/home/negotiate`), reconexión con backoff exponencial, invalidación ante `stateChanged`, limpieza inmediata ante `permissionRevoked` y reconciliación REST previa a desbloquear controles.
- `src/core/state.tsx`: estado global con selección múltiple de casas (`selectHouse`), limpieza total de cachés y órdenes en memoria al cambiar cuenta/casa/rol, frescura estricta (`> 60 s` bloquea controles) y bloqueo durante reconciliación.
- `eas.json` y `app.json`: perfiles reproducibles de compilación Android (`preview` para APK instalable y `production` para AAB). La generación local/en la nube de APK requiere Android SDK/Gradle local o cuenta EAS.

## Verificar

```sh
npm run typecheck
npm run lint
npm test -- --no-watchman --runInBand
npx expo export --platform android --output-dir /private/tmp/casa-android-stage10
```

Las respuestas simuladas existen exclusivamente en `__tests__/`; la aplicación nunca inventa estados de la vivienda, ubicación ni evidencia.
