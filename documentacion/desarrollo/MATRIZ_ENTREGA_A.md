# Matriz de comprobaciones, operación y cierre de Entrega A

Actualizado: 20 de noviembre de 2026 (preparación local en `/Users/karma007/integrador9nocuatri`).

## 1. Matriz de comprobaciones de software (Etapas 1–10)

| Área | Alcance cubierto en código y contratos | Evidencia local verificada | Pendiente externo / físico |
|---|---|---|---|
| **Identidad y acceso (`Identity`)** | Login, refresh concurrente con rotación atómica, logout, `/me`, membresías, invitaciones con hash único, cambio y recuperación de contraseña, matriz de acciones (`home:read`, `home:control:*`, `home:manage`, `members:manage`, `security:manage`). | `CasaDomotica.Identity.sln` (Domain + Application), `test_service_authz_contract.py`, `identity-api.json`. | Despliegue en Azure de cambios locales recientes (Etapas 7 y 9) y envío real de correo de recuperación solo bajo solicitud del usuario. |
| **Casa e ingesta IoT (`Home` + `Home.Functions`)** | Luces manual/automático, frescura 60 s (`DeviceStateReported` v2), órdenes con idempotencia y vencimiento (`10 s` puerta / `30 s` resto), ubicación real (`404` hasta configurar), video HLS privado (`/video/sessions/...`), SignalR (`/hubs/home`) con validación previa de `home:read` y revocación (`permissionRevoked`). | `CasaDomotica.Home.sln` (Domain + Application), migraciones `001`–`007`, `home-api.json`, `SIGNALR_HUB.md`. | Despliegue en Azure de migración `007_house_location.sql`, `SignalR`/cors actualizado y tráfico físico de Raspberry (Etapa 11). |
| **Seguridad y biometría (`Security`)** | Consumo `security-v1` desde Service Bus con inbox/outbox, modo efectivo, incidentes/actividad/accesos paginados, capturas privadas en Blob, análisis Vision, retención de capturas y personas/enrolamientos biométricos. | `CasaDomotica.Security.Domain.Tests` + `CasaDomotica.Security.Infrastructure.Tests`, migraciones `001`–`004`, `security-api.json`. | Aprobación de Azure Face Limited Access para `Identify`/`Verify`, despliegue de `Security` (`deploy-security.py --deploy`) y lector físico en Etapa 11. |
| **Notificaciones (`Notifications`)** | Azure Functions HTTP + consumidor `notifications-v1`, preferencias en `NotificationsDb`, verificación explícita de destinatario, correo de prueba idempotente vía Azure Communication Services Email, seguimiento `requested/accepted/failed/unknown/delivered`. | `CasaDomotica.Notifications.sln` (`Notifications.Tests`), migraciones `001`–`002`, `notifications-api.json`. | Despliegue con `deploy-notifications.py --deploy` y prueba de correo real autorizada por el usuario. |
| **Asistente (`Assistant`)** | Lecturas autorizadas hacia Home y Seguridad (`status`, `telemetry`, `resources`, `mode`, `activity`, `incidents`), contexto minimizado + `nowUtc`, historial <= 6 turnos, sin herramientas de control, respuesta honesta sin reportes, defensa contra inyección, `/ready`, `/diagnostics/model`, `X-Correlation-ID` y `ProblemDetails`. | `CasaDomotica.Assistant.Tests`, `assistant-api.json`. | Despliegue en Azure con `deploy-assistant.py --deploy` y prueba viva contra reportes reales (`test-live-assistant.py`). |
| **Gateway APIM (`infra/apim`)** | Plantilla Bicep `Consumption` (`apim.bicep`), manifiesto explícito de rutas públicas (`routes-manifest.json`), bloqueo `404` a `/internal/`, rate-limit `120/min` por IP, CORS explícito y propagación de `X-Correlation-ID`. | `scripts/deploy-apim.py --validate` contra los 5 archivos OpenAPI `contracts/v1/openapi/*.json`. | Publicación del recurso APIM en Azure (`deploy-apim.py --deploy`). |
| **App móvil Android (`mobile-app/casa-domotica`)** | Cliente HTTP completo, `SecureStore`, SignalR JSON v1 (`src/core/realtime.ts`) con reconexión y reconciliación REST previa a desbloquear controles, cambio de casa y limpieza total de cachés, frescura automática > 60 s, `BackHandler` Android, `eas.json` (`preview` APK). | `tsc --noEmit`, `eslint .`, suite Jest completa (`__tests__/*.test.ts(x)`), `npx expo export --platform android`. | Compilación nativa de `.apk` (requiere Android SDK/Gradle local o `eas build -p android --profile preview`) y pruebas manuales en emulador/teléfono físico (teclado, texto escalado, botón Atrás). |

## 2. Revisión de capacidad y costos actuales (Azure `rg-integrador9nocuatri`)

- **App Services (`Identity`, `Home`, `Security`, `Assistant`):** plan Free (`F1`) para pruebas académicas: costo base mínimo ($0 USD en F1), sujeto a límite de CPU diario (~60 min/día) y cold start / 503 al despertar tras inactividad. No usar polling agresivo ni múltiples pruebas vivas en paralelo.
- **Azure Functions (`Home.Functions`, `Notifications`):** plan Consumption: cobro por ejecución y memoria tras cuota gratuita mensual; requiere evitar bucles sin backoff.
- **Azure SQL Serverless / Basic:** cada servicio mantiene base aislada (`IdentityDb`, `HomeDb`, `SecurityDb`, `NotificationsDb`) con usuario de ejecución de privilegios mínimos separados del administrador.
- **Azure API Management (`apim.bicep`):** perfil `Consumption` (pago por millón de llamadas después de cuota gratuita, sin cargo fijo mensual como Developer/Standard).
- **Azure SignalR, Service Bus, Key Vault, Storage, Vision y OpenAI:** usar niveles Free/Basic/Pay-per-use con ciclos de retención definidos (`VideoCleanupWorker`, `CaptureCleanupWorker`, `BiometricRetentionWorker`, historial del Asistente <= 6 turnos) y presupuesto/alertas en suscripción Azure.

## 3. Diagnóstico, correlación y alertas recomendadas

- **Correlación obligatoria:** todos los servicios propagan `X-Correlation-ID` y devuelven `ProblemDetails` (`code` + `correlationId`) sin exponer secretos, tokens ni excepciones internas.
- **Sondas operativas:**
  - `/health`: proceso HTTP arriba.
  - `/ready`: conectividad SQL / configuración crítica de dependencias (`Home`, `Identity`, `Security`, `Assistant`, `Notifications`).
  - `/diagnostics/model` (`Assistant`), `/diagnostics/bus` y `/diagnostics/capture-storage` y `/diagnostics/face` (`Security`).
- **Alertas operativas sugeridas en Azure Monitor / Application Insights:**
  1. Tasa de respuestas `5xx` > 5 en 5 minutos en App Services / APIM.
  2. Latencia p95 > 5 s sostenida o fallos en `/ready`.
  3. Crecimiento de mensajes en Dead-Letter Queue (`house-events-v1` suscripciones `security-v1` y `notifications-v1`) o acumulación en Blob `iot-quarantine`.
  4. Cuota cercana al límite diario en F1 o errores `429`/`503` en Azure OpenAI / Email / Vision.

## 4. Despliegue y reversión reproducibles

1. **Verificación previa obligatoria en local:**
   ```bash
   python3 scripts/verify-entrega-a.py --with-export
   ```
2. **Orden de publicación en Azure (cuando el usuario decida desplegar):**
   - `Identity`: `python3 scripts/deploy-identity.py --deploy`
   - `Home`: `python3 scripts/deploy-home.py --deploy`
   - `Security`: `python3 scripts/deploy-security.py --deploy`
   - `Notifications`: `python3 scripts/deploy-notifications.py --deploy`
   - `Assistant`: `python3 scripts/deploy-assistant.py --deploy`
   - `APIM`: `python3 scripts/deploy-apim.py --deploy --publisher-email <correo>`
3. **Reversión reproducible:**
   - **Código fuente / artefactos:** volver al commit o etiqueta Git estable previa y re-ejecutar el script `deploy-*.py --deploy` correspondiente.
   - **Migraciones SQL:** todas las migraciones (`001`–`007` en Home, `001`–`004` en Security, `001`–`002` en Notifications) son **aditivas** (`CREATE TABLE` / `ADD COLUMN` anulable), permitiendo revertir el código del App Service sin destruir datos existentes.
   - **APIM:** re-aplicar el deployment ARM/Bicep anterior o validar rollback con `python3 scripts/deploy-apim.py --rollback <nombre-deployment>`.
   - **Móvil:** `app.json` conserva `version` y `android.versionCode`; un release anterior se reconstruye desde el tag Git con `eas build -p android --profile preview`.

## 5. Contrato Raspberry para Etapa 11

El detalle normativo de compatibilidad y brechas detectadas entre `casa-pi` y `Home` está documentado en [CONTRATO_CASA_DISPOSITIVO.md](CONTRATO_CASA_DISPOSITIVO.md). La Raspberry **no se modifica ni se prueba** dentro de Entrega A.
