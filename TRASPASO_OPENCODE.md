# Traspaso a OpenCode — Casa Domótica

Actualizado: 14 de noviembre de 2026, hora de Ciudad de México.

## Objetivo y reglas del usuario

Completar las 12 etapas del proyecto, numeradas de la **0 a la 11**, siguiendo [el plan maestro](documentacion/desarrollo/PLAN_MAESTRO_ETAPAS.md). Completar cada etapa con código, contratos, pruebas, despliegue y documentación; no darla por terminada solo porque compile.

- No hay Raspberry Pi disponible. **No modificar ni probar ahora su agente o hardware**. La etapa 11 y la aceptación física se hacen cuando el usuario tenga el equipo y pida integrarlo.
- No inventar lecturas, imágenes, dispositivos ni resultados exitosos en producción o en la app. Los datos de ejemplo, imágenes generadas en memoria y dobles son admisibles únicamente en pruebas aisladas.
- El usuario autorizó continuar con la implementación y las conexiones de Azure sin pedirle autorización repetidamente. No enviar correos ni mensajes reales sin una acción explícita del usuario; implementar su envío no equivale a autorizar pruebas de envío.
- No imprimir, copiar al repositorio ni enviar credenciales, tokens, claves, imágenes privadas o archivos de `secrets/` y `.env.local`. La primera cuenta administradora usa el correo personal proporcionado por el usuario; no se debe publicar su contraseña.

## Ubicaciones y documentos

- Carpeta de trabajo principal: `/Users/karma007/integrador9nocuatri`.
- Copia limpia para el respaldo GitHub: `/Users/karma007/github/casa-domotica-app`.
- Repositorio privado: `https://github.com/KarMa00769/casa-domotica-app`.
- Estado y evidencia detallada: [ESTADO_BACKEND_AZURE.md](documentacion/desarrollo/ESTADO_BACKEND_AZURE.md).
- Contrato y pendientes del dispositivo: [CONTRATO_CASA_DISPOSITIVO.md](documentacion/desarrollo/CONTRATO_CASA_DISPOSITIVO.md).
- Frontend: `mobile-app/casa-domotica` (React Native, Expo y TypeScript). Backend: `backend/` (.NET/C#). Contratos: `contracts/v1` y `contracts/v2`.

**Importante:** el Git de la carpeta principal tiene un historial distinto (C07–C11) y no tiene remoto; no empujar desde ahí. La copia de GitHub es la fuente de verdad para la app y ya contiene la etapa 5 en la rama `stage-5-video`. No hacer `git add -A`, `reset`, `clean` ni reemplazar carpetas indiscriminadamente. Para respaldar, verificar que la copia de GitHub esté limpia y copiar únicamente archivos revisados, excluyendo secretos y generados. La carpeta principal conserva documentación, agente Pi y Raspberry que no están en la copia de GitHub.

## Estado de las etapas

| Etapa | Estado al detenerse |
| --- | --- |
| 0 | Respaldo y diagnóstico completados. |
| 1 | Login, sesiones y autorización implementados y publicados; roles y claves separadas por servicio. |
| 2 | Casa, sensores y órdenes preparados y comprobados sin dispositivo físico. |
| 3 | Seguridad y actividad publicados; consumidor y acceso a Service Bus comprobados sin generar eventos. |
| 4 | Software de capturas privadas y análisis preparado y publicado; falta verificar con una imagen real autorizada y con la cámara física. |
| 5 | **Completada sin cámara física; contrato, backend, Azure y móvil publicados.** Ver sección siguiente. |
| 6–10 | Pendientes de completar según el plan maestro: notificaciones, miembros, biometría, asistente/ubicación y aceptación integral. Hay componentes parciales que deben revisarse antes de modificarlos. |
| 11 | Aplazada por el usuario hasta disponer de Raspberry y solicitar su integración. |

El respaldo anterior era `65a562d` (`Verify and publish private capture services`). La etapa 5 está en `main` mediante la fusión `0e35af3`; la rama `stage-5-video` conserva los commits `b51adb5`, `4b1c6dc` y `46483bb`. Antes de cualquier publicación nueva, comparar el estado real del código, GitHub y Azure. No afirmar que la aplicación funciona al 100 %: falta trabajo de software y la aceptación con equipo físico.

## Lo que sí quedó hecho y comprobado

- **Identidad:** login real contra SQL, refresh/rotación, logout y revocación; roles `admin` y `resident`, audiencias por API y comprobaciones de membresía. Hay claves ES256 de servicio distintas en Key Vault. El límite de solicitudes internas se separó del de login.
- **Casa:** recursos asociados por casa, telemetría sin inventar datos, frescura por luz, órdenes persistentes con vencimiento e idempotencia, despacho sin repetir acciones físicas ambiguas e inbox/outbox. El consumidor IoT de Azure Functions está publicado, sin prueba de lectura física.
- **Seguridad:** API y consumidor `security-v1`, incidentes y actividad persistentes, deduplicación y control de acceso. Las consultas reales devolvieron cero registros y rechazaron otra casa y sesiones revocadas. Se verificó acceso a Service Bus sin consumir mensajes.
- **Capturas:** trabajo ligado a casa/dispositivo/sesión; subida privada con clave temporal cuya huella se almacena, límite de 5 MiB, validación JPEG/PNG y ETag; consultas autorizadas, análisis independiente con Azure Vision, borrado asíncrono y retención opcional desactivada por defecto. La comprobación real devolvió cero capturas, confirmó acceso al contenedor privado y rechazó recursos o claves inexistentes. Vision rechazó una clave incorrecta y aceptó la configurada ante una solicitud vacía. No se subió ninguna imagen real ni ficticia.
- **Video privado:** sesiones breves exclusivas por casa, orden `StartVideo`, ticket de productor con solo huella, segmentos MPEG-TS secuenciales y acotados, playlist HLS generada por el servidor, reproducción autenticada, cierre/expiración/revocación y limpieza con reintentos. Contrato y fixtures completos; contenedor privado `video-streams` y permisos mínimos en Azure.
- **Móvil:** pantallas de login, Casa, Seguridad, actividad, capturas, cámara y permisos conectadas a las APIs implementadas. La cámara usa `expo-video` con cabeceras Bearer en playlist y segmentos, estados `connecting/live/ended/failed` y nunca una URL inventada. Exportación Android y pruebas locales pasaron; **una exportación de Expo no es un APK instalado ni prueba en teléfono**.
- Evidencia vigente: 55 pruebas de Home, 29 de Identity, 18 de Security, 3 de Assistant, 28 móviles, TypeScript, lint, 37 contratos, 99 fixtures, 46 vínculos de matriz y 6 casos adversariales. La verificación real de Azure no creó sesiones de video ni transmitió contenido.

## Etapa 5 — cerrada sin cámara física

La etapa 5 quedó implementada y publicada desde la copia de GitHub, no desde el historial C07–C11 de la carpeta principal. El código está en la rama `stage-5-video` (commits `b51adb5`, `4b1c6dc` y `46483bb`) y `main` contiene la fusión `0e35af3`.

- **Contrato:** `StartVideo` está en `device-command.json` y `command-result.json`; se añadieron esquemas de sesión, inicio, playlist y resultado de segmento, rutas OpenAPI, fixtures y mutantes negativos. Validación: 37 esquemas, 99 fixtures, 46 vínculos y 6 casos adversariales.
- **Backend:** sesión breve exclusiva por casa, idempotencia, ticket de productor con solo huella SHA-256, segmentos MPEG-TS secuenciales con límites, playlist generada por el servidor, HLS privado, autorización por sesión, cierre/expiración/revocación y limpieza con reintentos. Una carrera de inicio devuelve la sesión existente o un conflicto, no un 503. Un segmento fallido o ambiguo se puede reintentar y el blob existente se adopta sin sobrescribir. Cerrar una sesión expira la orden no confirmada para no bloquear la cámara.
- **Permisos:** iniciar/cerrar exige `home:control:capture` (administrador); consultar estado, playlist y segmentos exige `home:read`. El productor y la orden siguen exigiendo permiso administrativo.
- **Azure:** migración `005_private_video.sql` aplicada y `/ready` verificado; contenedor privado `video-streams` sin acceso público; `Storage Blob Data Contributor` limitado a ese contenedor para la identidad de Home; `Video__UploadBaseUrl` y `Video__PlaybackBaseUrl` configurados. Los scripts crean el contenedor, asignan el rol, configuran las URL y verifican las rutas protegidas con reintentos durante el calentamiento.
- **Móvil:** inicio, consulta, recuperación por clave y cierre de sesión; `expo-video` con `contentType: hls`, sin caché y cabeceras Bearer en playlist y segmentos, sin token en la URL. La pantalla solo muestra el reproductor en `live`, consulta `connecting`, limpia al cerrar/expirar y no inventa una transmisión sin cámara.
- **Pruebas:** 55 de Home, 29 de Identity, 18 de Security, 3 de Assistant, 28 móviles, TypeScript, lint y contratos. La comprobación real autorizada no creó sesiones ni video: sin token 401; cámara/sesión/playlist/segmento inexistentes 404; productor con token inválido 401; una cámara inexistente no creó ninguna orden.
- **Límites:** no hay cámara ni productor físico; no se afirma video real. La propagación de cabeceras HLS en Android y la cámara física se comprueban en las etapas 10 y 11. El streaming por App Service en plan gratuito puede limitar CPU, memoria o egreso. La limpieza se probó con dobles.
- **Reversión:** volver al código de `65a562d` o `b84bfcc`; la migración y el contenedor son aditivos. No borrar tablas, blobs ni datos sin revisión y autorización. Repetir `/ready` y las rutas protegidas después de revertir.

No se modificó la Raspberry, no se envió correo, no se subió imagen real y no se presentó una transmisión inventada.

## Comandos útiles de verificación

Ejecutar desde la carpeta principal, después de revisar el código y el alcance:

```bash
dotnet test backend/Home/CasaDomotica.Home.sln --verbosity quiet
dotnet test backend/Identity/CasaDomotica.Identity.sln --verbosity quiet
dotnet test backend/Security/tests/CasaDomotica.Security.Domain.Tests/CasaDomotica.Security.Domain.Tests.csproj --verbosity quiet
dotnet test backend/Security/tests/CasaDomotica.Security.Infrastructure.Tests/CasaDomotica.Security.Infrastructure.Tests.csproj --verbosity quiet
cd contracts/v1
../.venv/bin/python tests/validate_contracts.py
../.venv/bin/python tests/validate_fixtures.py
../.venv/bin/python tests/matrix_check.py
../.venv/bin/python tests/adversarial_audit.py
```

Para la app, desde `mobile-app/casa-domotica`:

```bash
npm test -- --runInBand
npm run typecheck
npm run lint
npx expo export --platform android --output-dir /private/tmp/casa-android-verificacion
```

Las comprobaciones reales existentes incluyen `scripts/test-live-home.py`, `scripts/test-live-security.py`, `scripts/test-live-captures.py` y `scripts/test-live-video.py`; leerlos primero y no ejecutarlos en paralelo si eso satura la instancia gratuita o los límites de identidad. El de video no crea sesiones: usa cámara y sesión inexistentes para comprobar rechazos. No agregar datos de prueba a Azure. Las URL de los servicios reales para Expo están en `.env.local`, que permanece fuera de Git.

## Azure y operación

El grupo del proyecto es `rg-integrador9nocuatri`. Los servicios usados incluyen Identity, Home y Security en App Service, SQL separado, Key Vault, IoT Hub, Service Bus con `house-events-v1`, almacenamiento Blob privado (`captures` y `video-streams`) y Vision. Home tiene `Storage Blob Data Contributor` limitado a cada contenedor que usa. Hay otros recursos y funcionalidades todavía pendientes: consultar el plan y el estado antes de decidir cambios. Las identidades administradas deben tener permisos limitados a sus recursos.

El plan App Service disponible es gratuito y ha mostrado demoras o respuestas 503 durante arranques y despliegues. Los scripts conservan diagnósticos protegidos localmente; no imprimirlos sin sanear. Evitar duplicar operaciones Azure mientras sigan ejecutándose. Registrar cualquier costo o dependencia externa real y no tratar un recurso `Running` como prueba de funcionalidad.

## Actualización del 26 de noviembre de 2026

- El repositorio `KarMa00769/casa-domotica-app` recibió el paquete `device/` (ESP32, agente nuevo, instalación y pruebas).
- La copia canónica de trabajo es `/Users/karma007/github/casa-domotica-app`.
- `device/agent` se conserva como agente nuevo en evaluación; `documentacion/device/raspberry-agent` sigue intacto como referencia. Ninguno reemplaza al otro.
- Se corrigió la telemetría de movimiento del agente nuevo para que no quede en `true` indefinidamente.
- Se ejecutaron 130 pruebas .NET, 52 móviles, 60 esquemas, 121 fixtures, 75 vínculos de matriz, 42 pruebas del agente nuevo y 78 del agente viejo.
- Notifications volvió a `/ready` 200 tras agregar la regla exacta de Azure SQL y reiniciar la Function.
- La app corre en `tmux` como `casa-expo` en `http://localhost:8089`.
- Siguen pendientes: hardware físico, cámara CSI, `StartVideo`, device twin del agente nuevo, ruta Azure IoT, APK, APIM, correo real, Face, ubicación real y OpenAI con datos reales.
