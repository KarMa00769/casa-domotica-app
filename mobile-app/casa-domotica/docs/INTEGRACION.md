# Conexión del frontend al backend

Actualizado al 20 de noviembre de 2026 en `/Users/karma007/integrador9nocuatri`.

## Estado actual de puertos y servicios (Etapa 10)

Todos los puertos de la aplicación móvil están conectados a contratos HTTP reales y tiempo real SignalR:

| Servicio | Adaptador / archivos | Alcance verificado en código y pruebas |
| --- | --- | --- |
| **Identity** | `src/core/api.ts`, `src/core/secureSession.ts`, `screens.tsx` | Login, refresh atómico en `SecureStore`, logout, `/identity/me`, miembros, invitaciones, aceptación, cambio y recuperación de contraseña. |
| **Home + SignalR** | `src/core/api.ts`, `src/core/realtime.ts`, `src/core/state.tsx` | Estado de luces, frescura `60 s`, recursos/capacidades (`SetSecurityMode`, `OpenDoor`, `CaptureImage`), idempotencia por clave sin reenvío automático, video privado HLS, ubicación real (`404` hasta configurar) y cliente SignalR JSON v1 (`/hubs/home/negotiate`) con reconciliación REST al reconectar y revocación inmediata en `permissionRevoked` / HTTP `403`. |
| **Security** | `src/core/api.ts`, `screens.tsx` | Modo efectivo, actividad, accesos e incidentes paginados con filtros, capturas privadas con cabecera `Authorization`, análisis Vision, política de retención, personas autorizadas y sesiones biométricas (rostro/huella). |
| **Notifications** | `src/core/api.ts`, `screens.tsx` | Preferencias separadas, verificación y confirmación de destinatario, envío explícito de correo de prueba con `Idempotency-Key` y consulta de estado `delivery`. |
| **Assistant** | `src/core/api.ts`, `screens.tsx` | Consultas de solo lectura (`POST /ask`) con historial acotado (<= 6 turnos) y diagnóstico de modelo (`/diagnostics/model`). |

## Cambios de caché, permisos y frescura

- `selectHouse(houseId)` permite alternar casa cuando la cuenta tiene múltiples membresías.
- Cambiar de cuenta (`login`/`logout`), cambiar de casa (`selectHouse`), cambiar de rol o recibir `permissionRevoked` limpia órdenes pendientes en memoria (`clearCommands()`), reinicia sesión de cámara y recarga los recursos mediante `sessionKey`.
- Al reconectar SignalR o expirar `60 s` desde el último reporte (`stale`), los controles de luces, puerta y seguridad permanecen bloqueados hasta confirmar una lectura REST vigente.

## Pendiente físico / externo fuera de este entorno local

- Despliegue en Azure de servicios actualizados (`Home`, `Security`, `Notifications`, `Assistant`, `APIM`).
- Compilación nativa de `.apk` con Android SDK/Gradle local o `eas build -p android --profile preview` (`eas.json` incluido).
- Validación interactiva en teléfono/emulador Android físico (teclado, texto escalado del sistema, botón Atrás y reproducción HLS en dispositivo) y aceptación de hardware Raspberry en Etapa 11.
