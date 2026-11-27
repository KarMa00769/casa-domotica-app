# Estado verificable del backend

Plan vigente: [PLAN_MAESTRO_ETAPAS.md](PLAN_MAESTRO_ETAPAS.md). Este archivo conserva evidencia histórica; los apartados posteriores pueden actualizar estados anteriores. La preparación del plan maestro no cierra ninguna etapa.

## Etapa 0 — completada, 13 de noviembre de 2026

- Se respaldaron los cambios pertinentes de backend, contratos, app, scripts y plan en el repositorio privado `KarMa00769/casa-domotica-app`; commit de código `f1dbef024e005c5cc7b57d71d28d6a9ae2fa1ca1`. El `main` remoto se verificó después del push. La carpeta original conserva sus cambios locales.
- Se revisaron 104 archivos preparados para el commit contra claves privadas y patrones comunes de credenciales; no aparecieron coincidencias. `.env.local`, `secrets/`, dependencias, binarios generados e imágenes de VM quedaron fuera. Esta revisión por patrones no garantiza detectar todos los tipos de secreto.
- Consulta de Azure CLI: suscripción Azure for Students habilitada; referencias de Key Vault de Identidad resueltas. Comprobación HTTP: `/health` de Identidad 200 en 0,36 s, Casa 200 en 28,59 s y Asistente 200 en 27,17 s. `/ready` de Casa 200 en 29,65 s e Identidad 200 en 12,59 s después de un intento que agotó 30 s. Los timeouts anteriores de 15 s no bastaron para estas respuestas lentas; se observó latencia, sin demostrar su causa exacta. Repetir con límite adecuado y revisar logs si persiste.
- Reproducción: `az account show`, `python3 scripts/inspect-identity.py`, solicitudes HTTPS `/health` y `/ready` con límites de al menos 90 s para dependencias SQL, y `git ls-remote origin refs/heads/main` desde la copia del repositorio. Asistente tiene `/health`; no hay `/ready` para SQL porque no posee base propia. Estos checks no prueban funciones de negocio ni hardware.
- Reversión: el commit anterior `bb58b5632537259417b43afbf0bf93ee7dea3401` permanece en la historia; recuperar mediante una nueva reversión revisada, sin reescribir el historial remoto. Documentación de cierre puede estar en un commit posterior al de código.

Actualizado durante la ejecución iniciada el 12 de noviembre de 2026 (13 de noviembre UTC). No equivale a una entrega final de toda la plataforma.

## Identidad

- Código real de contraseña PBKDF2, JWT ES256/JWKS, sesiones y refresh rotatorio persistidos con EF Core en IdentityDb. Se eliminaron el usuario demo, el repositorio en memoria y el emisor de tokens provisionales.
- Migración `001_identity.sql` aplicada en Azure SQL. Usuario de ejecución `identity_api` con permisos de datos sobre las tablas de su servicio, sin DDL administrativo.
- App Service con identidad administrada y referencias de Key Vault resueltas para su conexión SQL y clave privada. Recursos previos de otros grupos no se modificaron.
- Se desplegó la API y se verificaron `/health`, `/ready` y JWKS. `/ready` terminó respondiendo correctamente contra Azure SQL después de permitir la IP exacta de salida que SQL observó (además de las direcciones declaradas por App Service). No se habilitó acceso a todas las IP.
- Script repetible `scripts/deploy-identity.py --deploy`; diagnóstico sin valores secretos en `scripts/inspect-identity.py`. Los registros protegidos locales están bajo `secrets/`, excluido de Git. La regla de migración local temporal se elimina al terminar.
- Seis pruebas de Identidad y compilación sin advertencias pasaron. Cuenta administradora real creada con el correo autorizado; sus credenciales están en un archivo local protegido (0600), excluido de Git. El script de pruebas HTTP reales verificó contraseña incorrecta, inicio de sesión/perfil, rotación de refresh, rechazo de reutilización con revocación de sesión y cierre de sesión. Pendiente: concurrencia SQL y ampliación de servicios/permisos.
- La revisión publicada incluye normalización de Problem Details y espera de reanudación de SQL al abrir conexiones, sin repetir transacciones. Hay cambios locales posteriores para distinguir una sesión revocada de permisos insuficientes: deben publicarse y verificarse.

## Casa

- Código en desarrollo: almacenamiento SQL de órdenes, idempotencia, secuencias, estado aplicado/inbox/outbox, autorización con Identidad, despachador IoT Hub y validación de eventos.
- La API sustituyó las rutas 501 y está desplegada, con HomeDb migrada y `/ready` contra SQL verificado. Tiene identidad administrada, secretos en Key Vault y permisos para IoT Hub, el topic y capturas privadas. Esto no prueba todavía un recorrido físico completo.
- Confirmación importante: el agente actual responde 202 al encolar el método directo, no al ejecutar. El despachador espera `CommandResult` por telemetría; no convierte aceptación en éxito.
- Nueve pruebas de Casa (dominio, autorización, payloads y eventos) pasaron antes de la última normalización HTTP. Repetir comprobación tras cada cambio relevante.
- Se implementó la validación de asociación y existencia privada de Blob antes de emitir `CaptureAvailable`. El contrato v2 `DeviceStateReported` define el primer snapshot completo: v1 TelemetryReported no incluye modo/revisión. Se configuraron claves separadas para Home Functions. Pendientes: tráfico físico por el consumidor y deduplicación/transacciones con almacenamiento real.

## Home Functions

- `IngestIoTEvents` publicado y confirmado en la lista de funciones de `func-i9n-home-karma26`. El runtime es .NET 10 aislado en Flex Consumption.
- Referencias de Key Vault de la firma de ingesta y conexión del endpoint IoT verificadas como `Resolved`. Consumer group exclusivo `home-functions-v1`; identidad de origen obtenida de metadatos autenticados de IoT Hub.
- Host/publicaciones en almacenamiento aislado `sti9nhomefn26`, mediante identidad administrada. Mensajes inválidos o no asociados se conservan en contenedor privado `iot-quarantine`. Las fallas transitorias no completan el lote.
- Se corrigió el empaquetado: el umask protegido daba permisos 0600 al código y el runtime no podía leer `extensions.json`. El ZIP ahora lleva directorios 0755 y archivos 0644; los archivos de credenciales siguen siendo privados.
- Publicar e indexar no verifica aún una lectura de un sensor real. No se enviaron reportes inventados para sustituir esa prueba.

## Infraestructura disponible

Service Bus Standard `sb-i9n-karma26` y topic `house-events-v1` activos, con suscripciones filtradas `security-v1` y `notifications-v1`. Home implementa productor outbox e invalidaciones SignalR con comprobación de sesión/permisos. Los consumidores de Seguridad y Notificaciones y la suscripción móvil todavía faltan. SQL HomeDb/SecurityDb/NotificationsDb estaban pausadas al revisarlas y pueden requerir reanudación al primer acceso. Face creado no demuestra acceso a Identify/Verify.

## Trabajo restante del objetivo completo

Completar/desplegar Casa e ingesta IoT, Service Bus/outbox/inbox, SignalR y suscripción móvil; crear Seguridad, Notificaciones y Asistente; conectar Blob/Vision/Face/Email/Maps según capacidad real; configurar APIM y adaptadores móviles; cerrar pruebas de contratos y Android; entregar contrato para complementar Raspberry. No usar éxitos o datos simulados para sustituir estas comprobaciones.

## Ajustes de integración móvil

Las órdenes de luz cuyo POST perdió la respuesta ahora pueden consultarse por su clave de idempotencia mediante GET, sin volver a enviar la acción física. Una respuesta no encontrada no desbloquea por sí sola una orden ambigua. La app diferencia servicio HTTP disponible de estado físico recibido; no habilita controles sin un reporte real.

La copia local tiene las URL HTTPS reales de Identidad y Casa en `.env.local`, excluido de Git. Comprobación posterior: TypeScript y lint correctos, 12 pruebas móviles, 6 de Identidad y 9 de Casa aprobadas. No equivalen a validación del hardware ni de los servicios pendientes.

El 13 de noviembre se cerró la navegación de pantallas sin sesión: la app redirige al login tras restaurar SecureStore, y una sesión activa redirige del login al inicio. TypeScript, lint y 12 pruebas móviles pasaron tras el cambio. La secuencia y criterios de aceptación de las funcionalidades restantes están en [PLAN_EJECUCION_FUNCIONALIDADES.md](PLAN_EJECUCION_FUNCIONALIDADES.md).

La consulta de telemetría de Casa y las correcciones de revocación se publicaron en Azure. La prueba `scripts/test-live-home.py` verificó el acceso del administrador real, el rechazo sin token y el rechazo después del cierre de sesión; devolvió cero lecturas reales. Pasaron 9 pruebas de Casa, 6 de Identidad y 12 móviles. Aún no se han completado los servicios de Seguridad, Notificaciones ni Asistente, ni la integración física.

## Avance posterior: seguridad y asistente

- La consulta autenticada del último modo de seguridad reportado se publicó en Casa y se conectó a la pantalla. La prueba real confirmó acceso autorizado y rechazo sin sesión. No hay aún reporte real, historial de incidentes ni órdenes para armar/desarmar; el control está deshabilitado. El cliente rechaza modos inválidos y muestra estado desconocido cuando no hay reportes.
- Se creó y publicó el servicio de Asistente de solo lectura. Comprueba la sesión con Identidad y consulta Casa con el mismo permiso de usuario; no tiene herramientas de control. Su identidad administrada tiene el rol de usuario de Azure OpenAI sobre el recurso del proyecto. La app usa su endpoint HTTPS. Con la cuenta real se verificaron respuesta sin reportes y rechazos por sesión ausente, casa ajena y sesión revocada. Tres pruebas de autorización locales pasaron. No se ha probado todavía una llamada al modelo con datos reales de la casa.
- La pantalla de cámara, el transporte privado de video, Seguridad completa y Notificaciones siguen pendientes. No se ha enviado correo ni se han generado lecturas simuladas.

## Etapa 1 — completada, 13 de noviembre de 2026

- Código de etapa respaldado en commit `9299569` de `KarMa00769/casa-domotica-app`; Identidad publicada y `/ready` comprobado contra SQL. No se introdujeron migraciones adicionales. `scripts/deploy-identity.py` publica sin seguimiento bloqueante del CLI y verifica `/ready` por separado. Reversión: desplegar la versión anterior `9c94b74` tras revisar compatibilidad; no se han eliminado datos ni claves anteriores.
- La matriz de roles se resuelve usando sesión activa y membresía actual; acciones reservadas al administrador incluyen puerta, seguridad, avisos y miembros. Cada cliente de servicio tiene una lista independiente de acciones. Se ampliaron audiencias públicas explícitas y el contrato, documentado en `contracts/v1/AUTORIZACION_SERVICIOS.md`.
- Hay claves ES256 distintas en Key Vault para Casa, Seguridad, Notificaciones y Asistente y claves públicas fijadas en Identidad. La API rechaza claves reutilizadas, aserciones inválidas o repetidas y acciones ajenas. La concesión de acceso a cada clave privada a la identidad administrada de su servicio corresponde al despliegue de ese servicio; todavía no existen los servicios de Seguridad ni Notificaciones.
- Pruebas reales con la cuenta autorizada: login incorrecto, login/perfil, audiencias, renovación, reutilización, logout y revocación; dos renovaciones simultáneas con una válida y familia revocada; cuatro identidades de servicio y rechazos por sustitución, repetición y acciones ajenas. Casa siguió rechazando sesiones cerradas y respondió sin lecturas ficticias. No se crearon usuarios falsos ni se imprimieron credenciales.
- Pasaron 28 pruebas de Identidad (2 dominio y 26 aplicación), 16 móviles, TypeScript, lint, validación formal de contratos/69 fixtures y matriz OpenAPI de 22 enlaces; las pruebas incluyen rol residente/administrador, casa ajena y expiración de sesión. Se corrigió el cliente para impedir que una respuesta 401 tardía de una sesión anterior borre un nuevo login. La prueba de roles usa dobles aislados; no se ha creado un residente real.
- La etapa 1 cubre la infraestructura común de autorización. Integrar cada nueva API, configurar su acceso limitado a Key Vault y probar sus operaciones completas sigue en las etapas de ese servicio. La aceptación física permanece en la etapa 11.

## Etapa 2 — completada sin dispositivo, 13 de noviembre de 2026

- Casa e Identidad publicadas en Azure; migraciones aditivas `002_light_report_freshness.sql` y `003_capability_resources.sql` aplicadas a HomeDb y `/ready` comprobado contra SQL. Código respaldado en el commit `0660310`. El consumidor IoT existente sigue publicado; no se ha enviado un evento inventado ni comprobado un dispositivo físico.
- Las asociaciones de casa, dispositivo y recurso se validan en el servidor. Las órdenes de seguridad, puerta y captura requieren autorización administrativa, vencen en un plazo acotado y admiten recuperación por clave de idempotencia. La duración y el identificador físico de puerta proceden del servidor. La admisión persiste la orden y, para captura, su trabajo correspondiente. Una solicitud admitida solo significa pendiente, no ejecutada.
- El despacho registra el intento antes de contactar al dispositivo y no reenvía una orden de efecto físico ambiguo. Las carreras entre vencimiento, autorización y despacho no liberan un recurso ya reclamado; las confirmaciones autenticadas lo reconcilian. Inbox y outbox persistentes deduplican eventos; los inválidos se conservan en cuarentena privada. El contrato y las tareas futuras del agente están en [CONTRATO_CASA_DISPOSITIVO.md](CONTRATO_CASA_DISPOSITIVO.md).
- La frescura de una luz procede de su propia confirmación y no de telemetría de otro sensor. La app y la API distinguen información antigua, dispositivos ausentes y operaciones pendientes. No hay asociaciones, lecturas ni estados físicos ficticios. El modo provisional de seguridad seguirá migrándose al servicio dueño durante la etapa 3.
- Comprobaciones reales con la cuenta administradora: cero lecturas y asociaciones, rechazo sin sesión o con sesión revocada, aislamiento de otra casa y rechazo de una puerta desconocida sin crear orden. Las cuatro identidades de servicio y el permiso de captura se comprobaron contra Identidad. Se separó el límite de autenticación interna del inicio de sesión; once aserciones internas rechazadas no impidieron un login real posterior.
- Pasaron 37 pruebas de Casa, 29 de Identidad y 20 móviles; TypeScript, lint y exportación Android; 28 contratos, 77 fixtures, matriz OpenAPI y auditoría adversarial. Las pruebas con datos de ejemplo y dobles se ejecutaron solo en entornos aislados. La exportación Android no sustituye un APK instalable ni una prueba en teléfono.
- La asociación física, el primer estado completo, la ejecución GPIO y la prueba de extremo a extremo quedan expresamente aplazadas a la etapa 11. La subida de imagen, el servicio de Seguridad y el transporte de video pertenecen a etapas posteriores; la autorización de captura preparada aquí no demuestra una captura real.

## Etapa 3 — completada sin dispositivo, 13 de noviembre de 2026

- SecurityDb migrada y servicio de Seguridad publicado en `i9n-security-karma26`; Casa se volvió a publicar con el indicador de controlador de seguridad asociado. Código principal respaldado en el commit `ec2075d`. Las credenciales de SQL y firma están en Key Vault; la identidad del servicio solo recibe acceso a sus dos secretos, a recibir en `security-v1` y a publicar en el topic del proyecto. Se habilitaron logs de aplicación de nivel Warning para diagnóstico.
- El consumidor valida los eventos autenticados por Casa, deduplica por identificador y contenido y guarda inbox, actividad, incidente y outbox en una transacción. Un movimiento genera incidente según el modo que el dispositivo reportó para ese evento, sin depender del orden de llegada. Los fallos temporales se reintentan y los eventos inválidos van a la cola de errores. El resultado de una orden de puerta se registra sin afirmar la posición física de la puerta. La emisión de avisos es independiente y corresponde a la etapa 6.
- La API comprueba firma, audiencia, sesión y membresía de la casa; ofrece actividad y accesos filtrados, incidentes, detalles y cursor estable. Para evitar estados contradictorios, el modo visible se consulta a través de Seguridad a Casa, que valida la asociación actual del controlador; la proyección persistida conserva los reportes, pero no reemplaza esa comprobación. Armar, desarmar y abrir usan las órdenes administrativas de Casa y permanecen deshabilitados sin dispositivo.
- La pantalla de inicio consulta la actividad reciente; Seguridad muestra incidentes reales paginados y Actividad/Accesos y sus detalles usan las nuevas rutas. La app tiene configurada localmente la URL real; no se publicó `.env.local` ni se introdujeron datos simulados en producción.
- Prueba real: actividad e incidentes vacíos, ausencia de modo sin dispositivo, rechazo de casa ajena, token ausente y sesión revocada. Una consulta autorizada comprobó que la identidad de Seguridad puede acceder a `security-v1` mediante lectura no destructiva; la suscripción no tenía mensajes activos ni en errores. Hubo respuestas 503 transitorias durante el arranque de Azure, que no se trataron como éxitos; la verificación posterior pasó. No se ha probado la llegada de un evento físico ni se insertaron eventos artificiales en Azure.
- Pasaron 12 pruebas de Seguridad, 37 de Casa y 22 móviles, además de TypeScript, lint y exportación Android; 33 contratos, 81 fixtures y 34 vínculos de matriz. Las pruebas aisladas cubren duplicados, contenido alterado, eventos tardíos, permisos, audiencia, modo sin controlador y fallos temporales. La exportación no equivale a APK ni a una prueba en un teléfono.

## Etapa 4 — software preparado, 13 de noviembre de 2026

- HomeDb y SecurityDb migradas y ambas APIs publicadas. El código principal está respaldado en `31fc574`; las últimas correcciones y esta evidencia se incluyen en el commit posterior. La clave del recurso Vision se guarda en Key Vault y la referencia de Seguridad está resuelta. Casa y Seguridad tienen acceso limitado al contenedor privado `captures`; no se configuró ninguna política automática de borrado.
- Cada orden de captura crea un trabajo vinculado a casa, dispositivo y sesión. El método directo entrega una clave temporal cuya huella se guarda sin conservar la clave. La subida HTTPS acepta un máximo de 5 MiB, comprueba permisos vigentes, vencimiento, tipo, dimensiones y decodificación completa, y no sobrescribe archivos. Repetir el mismo contenido recupera el resultado; cambiarlo con la misma clave produce conflicto. Un evento autenticado solo publica metadatos tras verificar el archivo y su versión. El contrato del futuro agente está en [CONTRATO_CASA_DISPOSITIVO.md](CONTRATO_CASA_DISPOSITIVO.md).
- Seguridad registra capturas, las muestra por casa y entrega su contenido mediante una solicitud autenticada y sin caché, comprobando que la versión del Blob no cambió. El análisis con Vision se solicita expresamente, se ejecuta por separado y conserva el incidente y la captura si falla. La eliminación es administrativa y asíncrona; la app diferencia pendiente, bloqueada y confirmada. La retención es configurable por administrador y está desactivada mientras no exista una política. Los archivos de subidas ambiguas no se borran automáticamente como si fueran basura.
- Verificación real: cero capturas, acceso al contenedor privado, rechazo de casa ajena, captura inexistente y clave de subida inexistente; lectura de la política sin modificarla. Vision rechazó una clave incorrecta y autenticó la configurada ante una solicitud vacía; no se envió ninguna imagen. Se comprobó después el consumidor de Seguridad y el rechazo de sesión revocada. Las pruebas aisladas cubren imágenes inválidas y truncadas, vencimiento, contenido cambiado, acceso ajeno, archivo ausente, retención, eliminación condicionada y fallo del proveedor.
- La primera publicación de Casa falló después de un error 502 al copiar un paquete de 525 MiB que incluía plataformas innecesarias. Se esperó a que Azure la marcara fallida y se publicó un paquete específico de Linux x64 de 23 MiB; `/ready`, la nueva ruta y las pruebas reales respondieron. Los scripts de publicación reproducen ese empaquetado. Durante el reinicio hubo demoras y respuestas de error; se comprobó la recuperación antes de cerrar esta etapa.
- Pasaron 44 pruebas de Casa, 18 de Seguridad y 24 móviles, TypeScript, lint, exportación Android y validación de 33 contratos, 83 fixtures y 36 vínculos de matriz. Las imágenes generadas se usaron solo en memoria durante pruebas locales. Falta una imagen real autorizada para verificar el resultado visual y semántico de Vision; la captura de la casa y el controlador de Raspberry se comprobarán en la etapa 11. La exportación Android no es todavía un APK instalado.

## Etapa 5 — completada sin cámara física, 14 de noviembre de 2026

- Código respaldado en `b51adb5` (contrato, runtime y móvil), `4b1c6dc` (verificación de despliegue) y `46483bb` (evidencia y comprobación real) de la rama `stage-5-video`; `main` contiene la fusión `0e35af3`. El trabajo se hizo sobre la copia limpia de GitHub; la carpeta principal conserva su historial distinto y no se mezcló.
- HomeDb migrada con `005_private_video.sql`: tablas `HomeVideoSessions` y `HomeVideoSegments`, índices de exclusividad por casa e idempotencia, y permisos de datos para `home_api`. El operador `--migrate` terminó correctamente y `/ready` respondió 200 contra Azure SQL.
- Contenedor privado `video-streams` creado con acceso público desactivado. La identidad administrada de Home (`04aecbca-71fc-45b7-a9c9-e8c5599a18f2`) tiene `Storage Blob Data Contributor` limitado a ese contenedor. Se configuraron `Video__UploadBaseUrl` y `Video__PlaybackBaseUrl` con el host HTTPS de Home. Los scripts `deploy-home.py` y `publish-home-code.py` crean el contenedor, asignan el rol, configuran las URL y verifican las rutas protegidas con reintentos para el calentamiento de App Service.
- Contrato: `StartVideo` añadido a `device-command.json` y `command-result.json`, con la regla correcta de `snapshot`/`stateRevision` nulos para video. Se añadieron esquemas de sesión, inicio, playlist y resultado de segmento, rutas OpenAPI públicas e internas, fixtures válidos y mutantes negativos. Validación formal: 37 esquemas, 99 fixtures, 46 vínculos de matriz y 6 casos adversariales rechazados.
- Runtime: sesión breve exclusiva por casa, idempotencia por clave, orden durable `StartVideo`, ticket de productor con solo huella SHA-256, segmentos MPEG-TS secuenciales y acotados, playlist generada por el servidor, reproducción HLS privada con autorización por sesión, cierre/expiración/revocación, limpieza asíncrona y reintento de borrados transitorios. Una carrera de inicio se resuelve como sesión existente o conflicto, no como 503. Un segmento fallido o ambiguo se puede reintentar y el blob existente se adopta sin sobrescribir. Cerrar la sesión expira la orden no confirmada para no bloquear la cámara.
- Permisos: iniciar y cerrar una sesión exigen `home:control:capture` (administrador); consultar estado, playlist y segmentos exige `home:read` (miembro autorizado). La orden `StartVideo` y el productor siguen exigiendo permiso administrativo.
- Móvil: `api.ts` incorpora inicio, consulta, recuperación por clave y cierre de sesión; la reproducción usa `expo-video` con `contentType: hls`, `useCaching: false` y cabeceras Bearer en playlist y segmentos, sin token en la URL. La pantalla consulta `connecting` mientras no hay playlist real, solo muestra el reproductor en `live`, limpia la sesión al cerrar/expirar/cerrar sesión y no inventa una transmisión sin cámara. La app distingue permisos administrativos y de miembro.
- Pruebas: 55 de Home (53 de aplicación y 2 de dominio, incluidas rutas HTTP, reintentos, adopción de blob, limpieza y permisos), 29 de Identity, 18 de Security, 3 de Assistant, 28 móviles, TypeScript, lint y validación de contratos. La comprobación real autorizada no creó sesiones ni video: sin token devolvió 401; cámara/sesión/playlist/segmento inexistentes devolvieron 404; un productor con token inválido devolvió 401; una cámara inexistente no creó ninguna orden.
- Límites: no hay cámara ni productor físico; no se afirma reproducción real. La propagación de cabeceras HLS en el dispositivo Android y el comportamiento con cámara real se verifican en las etapas 10 y 11. El streaming pasa por App Service; el plan gratuito puede limitar CPU, memoria o egreso. La retención y limpieza se comprobaron con dobles, no con video de la vivienda.
- Reversión: volver al código de `65a562d` o al respaldo `b84bfcc`; la migración y el contenedor son aditivos. No eliminar tablas, blobs ni datos sin una revisión y autorización explícitas. Repetir `/ready` y las rutas protegidas después de cualquier reversión.

## Etapa 5.1 (Bloque inicial de entrega A) — completada y verificada en Azure, 18 de noviembre de 2026

- Commits publicados en `origin/main` (`KarMa00769/casa-domotica-app`): `e81dae1` (`Stage 5.1: harden authoritative command recovery with SQL persistence`) y `424ab5a` (`Fix SQL Server execution strategy deadlock wrapping in SqlHomeRuntime`). Reversión base: commit anterior `533213b` (`HomeDb` conserva migración aditiva `006`).
- Migración aditiva aplicada en `HomeDb`: `006_expired_command_keys.sql` (`dbo.HomeExpiredCommandKeys`, permiso `SELECT,INSERT,UPDATE,DELETE` para `home_api`).
- Contrato y runtime: `GET /api/v1/houses/{houseId}/commands/by-key/{key}` acepta `expiresAtUtc` opcional, reconcilia vencimientos autoritativamente con reloj del servidor (`unknown` si ya reclamada antes de vencer; `expired` o `422 requestExpired` persistido en `HomeExpiredCommandKeys` si no admitida) y bloquea admisiones tardías dentro de `IsolationLevel.Serializable` con reintento ante interbloqueos `SqlException 1205` envueltos por `SqlServerExecutionStrategy`. Se retiró el umbral por reloj local en `mobile-app/casa-domotica/src/core/commands.ts` (`SEGUIMIENTO_ESTABILIZACION.md`).
- Verificaciones ejecutadas:
  - Contratos: 37 esquemas validados (0 fallos), 99 fixtures (0 discrepancias), 46 vínculos OpenAPI, 6 casos adversariales rechazados y prueba `test_service_authz_contract.py` aprobada.
  - Pruebas unitarias/integración: `CasaDomotica.Home.sln` 58/58 (2 dominio, 56 aplicación); móvil 41/41 en 4 suites, TypeScript y ESLint sin errores.
  - Despliegue y Azure SQL real (`python3 scripts/deploy-home.py --deploy`): `--migrate`, `--provision-runtime`, `--verify-sql-isolation` en Azure SQL `HomeDb` con usuario `home_api`, actualización de Identity (`i9n-identity-karma26`) y Home (`i9n-home-karma26`), `/ready` 200 y rutas protegidas verificadas.
  - Pruebas HTTP reales en Azure: `python3 scripts/test-live-home.py` (telemetría real vacía, modo seguridad autorizado, recursos, casa ajena, dispositivo desconocido, expiración autoritativa y tombstones de `by-key`, rechazo de sesión revocada) y `python3 scripts/test-live-video.py` (rechazo sin token/recurso ausente sin fabricar sesiones ni streams) aprobadas.

## Etapa 6 — software local preparado (pendiente de despliegue Azure), 20 de noviembre de 2026

- Trabajo ejecutado únicamente en local (`/Users/karma007/integrador9nocuatri`), sin modificar ni desplegar recursos en Azure ni empujar a GitHub privado todavía.
- **Seguridad (`backend/Security`):** migración `003_security_preferences.sql` y endpoints `GET/PUT /api/v1/security/houses/{houseId}/preferences` para `captures` y `analysis`.
- **Notificaciones (`backend/Notifications`):** solución `CasaDomotica.Notifications.sln` en capas (`Domain`, `Application`, `Infrastructure`, `Functions`), migración `001_notifications.sql` (`NotificationsInbox`, `NotificationPreferences`, `NotificationDeliveries`), `AcsEmailProvider` con estados explícitos (`requested`, `accepted`, `failed`, `unknown`, `delivered`), consumidor `notifications-v1` y endpoints de preferencias, verificación/confirmación de destinatario, `test-email` idempotente y consulta de entrega.
- **Contratos (`contracts/v1`):** `notifications-api.json`, actualización de `security-api.json`, esquemas `notification-preferences.json`, `notification-preferences-request.json`, `notification-delivery.json` y `security-preferences.json`, más fixtures correspondientes.
- **Móvil (`mobile-app/casa-domotica`):** `.env.example` con `EXPO_PUBLIC_NOTIFICATIONS_URL`, modelos actualizados en `src/core/models.ts` (retirando `preferences`, `savePreferences` y `testEmail` de `ServiceExtensions`), métodos reales en `src/core/api.ts`, y `PreferencesScreen` en `src/features/app/screens.tsx` conectada para preferencias divididas (Seguridad + Notificaciones), verificación/confirmación de destinatario, envío de prueba con `Idempotency-Key` y consulta de estado del proveedor.
- **Scripts preparados localmente:** `scripts/deploy-notifications.py` y `scripts/test-live-notifications.py` (verificación de sintaxis aprobada con `py_compile`, sin ejecutar en Azure).
- **Verificaciones locales ejecutadas tras los cambios finales:**
  - Contratos `v1`: 42/42 esquemas y OpenAPI, 104/104 fixtures, 54/54 vínculos de matriz, 6/6 casos adversariales rechazados y `test_service_authz_contract.py` aprobado.
  - Backend `.NET 10`: Identity 29/29, Home 58/58, Security 19/19, Assistant 3/3 y Notifications 6/6 (todos con 0 fallos).
  - Móvil: Jest 45/45 en 4 suites, `tsc --noEmit` sin errores, `eslint` sin errores y exportación Android (`npx expo export --platform android`, 1174 módulos).
- **Pendiente para cierre en la nube de Etapa 6:** ejecutar `python3 scripts/deploy-security.py --deploy`, `python3 scripts/deploy-notifications.py --deploy`, `python3 scripts/test-live-security.py` y `python3 scripts/test-live-notifications.py` (y agregar `EXPO_PUBLIC_NOTIFICATIONS_URL` en `.env.local` al publicar), además de no enviar correos reales sin autorización explícita del usuario.

## Etapa 7 — software local preparado (pendiente de despliegue Azure), 20 de noviembre de 2026

- Trabajo ejecutado únicamente en local (`/Users/karma007/integrador9nocuatri`), manteniendo intactos los recursos en Azure y sin enviar correos reales ni exponer secretos.
- **Migración SQL (`backend/Identity/migrations/002_members_and_tokens.sql`):**
  - Agrega `EmailVerified bit NOT NULL DEFAULT(1)` en `dbo.IdentityUsers`.
  - Crea `dbo.IdentityInvitations` (rol restringido a `resident`, `TokenHash varchar(64) UNIQUE`, `ExpiresAtUtc`, `AcceptedAtUtc`, `RevokedAtUtc`) y `dbo.IdentityPasswordResetTokens` (`TokenHash varchar(64) PK`, `ExpiresAtUtc`, `UsedAtUtc`).
  - Actualizados `IdentityAdministration.MigrateAsync` (ejecución ordenada de todas las migraciones `.sql`) y `ProvisionRuntimeAsync` (permisos de datos sobre las nuevas tablas para `identity_api`).
- **Dominio, aplicación e infraestructura de Identidad (`backend/Identity`):**
  - Nuevas interfaces `IAccountStore` e `IAccountEmailSender` ([IAccountStore.cs](../../backend/Identity/src/CasaDomotica.Identity.Domain/Interfaces/IAccountStore.cs)), casos de uso en [AccountOperations.cs](../../backend/Identity/src/CasaDomotica.Identity.Application/Accounts/AccountOperations.cs), persistencia transaccional `IsolationLevel.Serializable` en [SqlAccountStore.cs](../../backend/Identity/src/CasaDomotica.Identity.Infrastructure/Persistence/SqlAccountStore.cs) y `NullAccountEmailSender` local en [NullAccountEmailSender.cs](../../backend/Identity/src/CasaDomotica.Identity.Infrastructure/Services/NullAccountEmailSender.cs).
  - Reglas garantizadas:
    - Solo el administrador de la casa puede listar miembros/invitaciones, invitar residentes (`role` fijo `resident`), revocar invitaciones pendientes o revocar membresías de residentes (nunca de administradores ni la propia).
    - Revocar a un residente elimina su membresía y revoca de inmediato todas sus sesiones activas (`RevokedAt`), bloqueando tanto `IsActiveAsync` como `AuthorizeUser`.
    - Los tokens opacos de invitación (72 h) y recuperación (15 min) se almacenan únicamente como hash SHA-256, son de un solo uso y validan correo destino.
    - Los invitados nuevos definen contraseña (14–128 caracteres); los usuarios existentes verifican su contraseña actual sin restablecerla ni sobrescribirla.
    - `POST /api/v1/identity/auth/password/change` verifica la contraseña actual, actualiza el hash PBKDF2 y revoca todas las sesiones activas.
    - `POST /api/v1/identity/auth/password-reset/request` aplica trabajo de costo uniforme y siempre responde `202 Accepted` sin revelar si la cuenta existe o si su correo está verificado (protección contra enumeración); `confirm` exige cuenta habilitada y verificada, marca el token usado y revoca todas las sesiones activas.
  - Rutas nuevas expuestas en [Program.cs](../../backend/Identity/src/CasaDomotica.Identity.Api/Program.cs) y normalización de `422 requestExpired` en [ContractProblems.cs](../../backend/Identity/src/CasaDomotica.Identity.Api/ContractProblems.cs).
- **Contratos (`contracts/v1`):**
  - 7 esquemas nuevos (`identity-members-response.json`, `identity-invitation-request.json`, `identity-invitation-created.json`, `identity-accept-invitation-request.json`, `identity-password-change-request.json`, `identity-password-reset-request.json`, `identity-password-reset-confirm.json`), actualización de `identity-api.json`, 7 fixtures y 7 vínculos en `matrix_links.json`.
- **Móvil (`mobile-app/casa-domotica`):**
  - [models.ts](../../mobile-app/casa-domotica/src/core/models.ts) y [api.ts](../../mobile-app/casa-domotica/src/core/api.ts): tipos y llamadas reales para `members`, `inviteResident`, `revokeInvitation`, `removeResident`, `acceptInvitation`, `changePassword`, `requestPasswordReset` y `confirmPasswordReset` (retirando `members` e `invite` de `ServiceExtensions`).
  - [AppScreen.tsx](../../mobile-app/casa-domotica/src/features/app/AppScreen.tsx) y [screens.tsx](../../mobile-app/casa-domotica/src/features/app/screens.tsx): conectadas `MembersScreen`, `AcceptInvitationScreen` (desde Login, sin registro público), `PasswordRecoveryScreen` (desde Login) y sección `Cambiar contraseña` en `SettingsScreen` (cierra sesión al completar).
- **Verificaciones locales ejecutadas tras los cambios finales:**
  - Contratos `v1`: 49/49 esquemas y OpenAPI, 111/111 fixtures, 61/61 vínculos de matriz, 6/6 casos adversariales rechazados y `test_service_authz_contract.py` aprobado.
  - Backend `.NET 10`: Identity 34/34 (2 dominio + 32 aplicación, incluyendo 5 pruebas nuevas en `AccountOperationsTests` con SQLite real), Home 58/58, Security 19/19, Assistant 3/3 y Notifications 6/6 (0 fallos).
  - Móvil: Jest 47/47 en 4 suites, `tsc --noEmit` sin errores, `eslint` sin errores y exportación Android (`npx expo export --platform android`, 1174 módulos).
- **Pendiente externo para cierre en la nube de Etapa 7:** ejecutar `python3 scripts/deploy-identity.py --deploy` para aplicar `002_members_and_tokens.sql` en Azure SQL y publicar `i9n-identity-karma26`, y configurar/autorizar el proveedor de correo si se desea envío real de enlaces/tokens de recuperación.

## Etapa 8 — software local preparado (pendiente de despliegue Azure y aprobación Face), 20 de noviembre de 2026

- Trabajo ejecutado únicamente en local (`/Users/karma007/integrador9nocuatri`), manteniendo intactos los recursos en Azure.
- **Separación cuentas móviles vs acceso físico y migración SQL (`backend/Security/migrations/004_persons_and_biometrics.sql`):**
  - Nuevas tablas `dbo.SecurityPersons` y `dbo.SecurityEnrollmentSessions` en `SecurityDb` (independientes de `IdentityUsers`), con permisos concedidos a `security_api` en `SecurityAdministration.ProvisionRuntimeAsync`.
  - Reglas de dominio en [BiometricAccess.cs](../../backend/Security/src/CasaDomotica.Security.Domain/BiometricAccess.cs): toda persona inicia en estado `pending` (nunca `authorized` antes de completar un registro válido); el acceso físico solo se concede si `status == "authorized"`, no fue revocada ni purgada, `ValidUntilUtc > now` y la confianza es `>= 0.75`.
- **Ciclo biométrico, Face y huella física ([BiometricOperations.cs](../../backend/Security/src/CasaDomotica.Security.Application/BiometricOperations.cs), [SqlBiometricStore.cs](../../backend/Security/src/CasaDomotica.Security.Infrastructure/SqlBiometricStore.cs), [AzureFaceBiometricProvider.cs](../../backend/Security/src/CasaDomotica.Security.Infrastructure/AzureFaceBiometricProvider.cs)):**
  - Comprobación explícita de permisos de Azure Face (`GET /diagnostics/face` y `CheckAccessAsync`): sin `Face:IdentifyVerifyApproved=true` o ante `401/403` de Microsoft Limited Access, el enrolamiento y la verificación facial quedan bloqueados como dependencia externa (`faceAccessPendingApproval`) sin fingir autorización.
  - Enrolamiento facial usa capturas privadas de Etapa 4 (`SecurityCaptures`) y exige confianza `>= 0.75`; si falla la confianza, elimina la referencia externa inmediatamente.
  - Contrato de lector físico de huella (`fingerprint`): la sesión pasa a `acquiring` esperando plantilla del lector físico de Etapa 11 (nunca biometría del teléfono) y exige `confidence >= 0.75`.
  - Expiración automática de sesiones de registro a los 15 minutos (`enrollmentExpired`), cancelación (`cancelled`) y revocación inmediata (`DELETE /persons/{personId}`).
  - **Minimización, retención y eliminación biométrica:** `SecurityPersons` nunca guarda imágenes crudas ni plantillas binarias de huella, solo una referencia externa mínima (`BiometricReferenceId`). Al revocar una persona o vencer su vigencia (`BiometricRetentionWorker` / `PurgeExpiredAsync`), se borra `BiometricReferenceId`, `ConfidenceScore` y `EnrollmentCaptureId`, se registra `RetentionPurgedAtUtc` y se solicita `DeletePersonAsync` en Azure Face.
- **Contratos (`contracts/v1`):**
  - 6 esquemas nuevos (`security-person.json`, `security-persons-page.json`, `security-person-create-request.json`, `security-enrollment.json`, `security-person-enrollment-created.json`, `security-enrollment-capture-request.json`), actualización de `security-api.json`, 6 fixtures y 9 vínculos en `matrix_links.json`.
- **Móvil (`mobile-app/casa-domotica`):**
  - [models.ts](../../mobile-app/casa-domotica/src/core/models.ts) y [api.ts](../../mobile-app/casa-domotica/src/core/api.ts): métodos reales para diagnóstico Face, listado/detalle/revocación de personas y sesiones biométricas (retirando `persons`, `enroll`, `enrollment`, `captureEnrollment`, `cancelEnrollment` y `revoke` de `ServiceExtensions`).
  - [AppScreen.tsx](../../mobile-app/casa-domotica/src/features/app/AppScreen.tsx) y [screens.tsx](../../mobile-app/casa-domotica/src/features/app/screens.tsx): conectadas `PersonsScreen`, `PersonDetailScreen` y `EnrollmentScreen` mostrando estado real de aprobación Face, progreso/cancelación y sin sustituir por biometría del teléfono.
- **Verificaciones locales ejecutadas tras los cambios finales:**
  - Contratos `v1`: 55/55 esquemas y OpenAPI, 117/117 fixtures, 70/70 vínculos de matriz, 6/6 casos adversariales rechazados y `test_service_authz_contract.py` aprobado.
  - Backend `.NET 10`: Identity 34/34, Home 58/58, Security 23/23 (7 dominio + 16 infraestructura, incluidas 4 pruebas biométricas en `BiometricOperationsTests` y rutas HTTP en `SecurityApiTests`), Assistant 3/3 y Notifications 6/6 (0 fallos).
  - Móvil: Jest 48/48 en 4 suites, `tsc --noEmit` sin errores, `eslint` sin errores y exportación Android (`npx expo export --platform android`, 1174 módulos).
- **Pendiente externo:** aprobación de acceso limitado de Microsoft para Azure Face `Identify`/`Verify` (si se habilita reconocimiento facial en nube), despliegue de `Security` (`deploy-security.py --deploy`) y pruebas físicas del lector de huella/cámara en Etapa 11.

## Etapa 9 — software local preparado (pendiente de despliegue Azure y ubicación real), 20 de noviembre de 2026

Todo el avance de Etapa 9 se preparó y verificó en local dentro de `/Users/karma007/integrador9nocuatri` (sin despliegues a Azure, sin pushes a GitHub y sin coordenadas ni respuestas inventadas).

- **Permiso administrativo `home:manage` (`Identity` y contratos):**
  - Se agregó `"home:manage"` a `AdminActions` en `backend/Identity/src/CasaDomotica.Identity.Application/Authentication/AuthorizeUser.cs`, a la lista del cliente `"home"` en `backend/Identity/src/CasaDomotica.Identity.Application/Authentication/ServiceAuthorization.cs`, a `AuthorizationTests.cs` y a `contracts/v1/AUTORIZACION_SERVICIOS.md`.
- **Ubicación real de la casa (`Home`):**
  - Migración aditiva `backend/Home/migrations/007_house_location.sql` (`dbo.HomeLocations`) y permisos en `HomeAdministration.cs` + mapeo `Locations`/`HouseLocationRow` en `HomeDb.cs`.
  - Endpoints en `backend/Home/src/CasaDomotica.Home.Api/Program.cs`: `GET /api/v1/houses/{houseId:guid}/location` (`home:read`, devuelve `404` mientras no existan coordenadas configuradas) y `PUT /api/v1/houses/{houseId:guid}/location` (`home:manage`, rechaza coordenadas inválidas o `0,0`).
  - Prueba de integración `HouseLocationRemainsUnconfiguredUntilAdminSavesRealCoordinates` en `HomeApiIntegrationTests.cs`.
- **Asistente completo de solo lectura (`Assistant`):**
  - Servicio `backend/Assistant/AssistantOperations.cs` y cableado en `backend/Assistant/Program.cs` (`TimeProvider.System`, `GET /diagnostics/model` y `POST /ask`).
  - Lecturas autorizadas con el token Bearer del usuario hacia Home (`status`, `telemetry`, `resources`) y Seguridad (`mode`, `activity` máx. 10, `incidents` máx. 5), contexto JSON minimizado con fecha UTC actual (`nowUtc`), respuesta honesta cuando no existen reportes sin invocar OpenAI, historial acotado (máximo 6 turnos solo `user`/`assistant`), defensa contra inyección de instrucciones y ausencia total de `tools` de control (solo lectura), más manejo de error `503` sin filtrar secretos ni detalles internos.
  - Ampliación de `backend/Assistant.Tests/AuthorizationTests.cs` a 5 pruebas cubriendo autorización, casa ajena, ausencia de reportes, contexto minimizado Home+Seguridad, historial inválido, `503` y `/diagnostics/model`.
- **Contratos `v1` y aplicación móvil:**
  - Esquemas nuevos `home-location.json`, `home-location-request.json`, `assistant-ask-request.json` y `assistant-ask-response.json`; OpenAPI nuevo `openapi/assistant-api.json` y rutas `/houses/{houseId}/location` en `openapi/home-api.json`; fixtures y vínculos actualizados en `tests/validate_fixtures.py` y `tests/matrix_links.json`.
  - En `mobile-app/casa-domotica`: modelos `AssistantTurn` y `Location` en `src/core/models.ts` (eliminando `location` de `ServiceExtensions`), clientes `location`, `saveLocation`, `ask(..., history)` y `assistantDiagnostics` en `src/core/api.ts`, pantallas reales `LocationScreen` (nunca solicita GPS ni precarga coordenadas ficticias) y `AssistantScreen` (historial <= 6 turnos, limpieza y diagnóstico del modelo) en `src/features/app/screens.tsx`, además de prueba en `__tests__/api.test.ts` (y `EXPO_PUBLIC_ASSISTANT_URL`).
- **Verificaciones locales ejecutadas tras los cambios finales:**
  - Contratos `v1`: 60/60 esquemas y OpenAPI (`Total: 60, failures: 0`), 121/121 fixtures (`Shape mismatches: 0, Semantic mismatches: 0`), 75/75 vínculos de matriz verificados, 6/6 casos adversariales rechazados y `test_service_authz_contract.py` aprobado (1 test OK).
  - Backend `.NET 10`: Identity 35/35 (2 dominio + 33 aplicación), Home 59/59 (2 dominio + 57 aplicación), Security 23/23 (7 dominio + 16 infraestructura), Assistant 5/5 y Notifications 6/6 (0 fallos, 0 omitidas).
  - Móvil: Jest 49/49 en 4 suites, `tsc --noEmit` sin errores, `eslint .` sin errores y exportación Android (`npx expo export --platform android --output-dir /private/tmp/casa-android-stage9`, 1174 módulos).
- **Pendiente externo:** despliegue en Azure de los cambios locales de `Identity`, `Home` (migración `007_house_location.sql`) y `Assistant`, configuración real de Azure OpenAI + prueba viva sobre reportes reales (`scripts/test-live-assistant.py`), y captura de coordenadas reales de la casa por un administrador desde la app o endpoint autorizado.

## Etapa 10 — Integración, SignalR, APIM y preparación local de Entrega A, 20 de noviembre de 2026

Todo el alcance de software, contratos, infraestructura APIM y móvil de Etapa 10 quedó implementado y verificado en local dentro de `/Users/karma007/integrador9nocuatri` (sin despliegues en la nube ni compilación nativa `.apk` por ausencia local de Android SDK/Gradle y permanencia en modo local).

- **SignalR y normalización backend (`Home`, `Assistant` y contratos):**
  - En `backend/Home/src/CasaDomotica.Home.Api/Program.cs` se agregó validación explícita de autorización (`home:read` y UUID válido de `houseId`) en `/hubs/home/negotiate` antes de negociar con Azure SignalR Service.
  - En `backend/Home/tests/CasaDomotica.Home.Application.Tests/HomeApiIntegrationTests.cs` se agregó `SignalRNegotiateRequiresAuthorizedHouseSessionAndNotifierRevokesAccess`, verificando rechazo `401`/`403` en negociación y emisión real de `stateChanged` y `permissionRevoked` con limpieza de suscripción en `HouseSubscriptions`.
  - En `backend/Assistant/Program.cs` y `backend/Assistant.Tests/AuthorizationTests.cs` se agregaron `X-Correlation-ID`, `ProblemDetails` normalizado con `code` + `correlationId`, `Cors:Origins` configurable y sonda `GET /ready`; además se añadió `Services__SecurityUrl` a `scripts/deploy-assistant.py`.
  - Documentación oficial del hub en `contracts/v1/SIGNALR_HUB.md`.
- **Cliente móvil SignalR, limpieza de cachés, múltiples casas y Android (`mobile-app/casa-domotica`):**
  - Implementado `src/core/realtime.ts` (`connectHouseRealtime`): cliente SignalR JSON Hub v1 compatible con Azure SignalR (`/hubs/home/negotiate`), handshake, pings, reconexión con backoff exponencial, invalidación en `stateChanged`, limpieza inmediata ante `permissionRevoked` y callback `onReconnected`.
  - Actualizados `src/core/api.ts`, `src/core/models.ts` y `src/core/state.tsx`: se eliminaron los puertos/stubs sin adaptar (`ServiceExtensions`, `services()`, `missingService()`, `UnavailableScreen`), se conectó cambio de casa (`selectHouse`), actualización de permisos (`refreshProfile` en `permissionRevoked` / HTTP `403` / botón manual), limpieza completa de cachés y órdenes al cambiar cuenta/casa/rol, ticker de frescura (`> 60 s`) y bloqueo por reconciliación REST (`reconciling`) antes de habilitar controles.
  - Actualizados `src/features/app/screens.tsx` (estado en tiempo real en `HomeScreen` y `SettingsScreen`, `sessionKey` en `TelemetryScreen` y `DoorScreen`), `src/features/app/AppScreen.tsx` (`BackHandler` Android y aviso de reconciliación), `README.md` y `docs/INTEGRACION.md`.
  - Preparados `app.json` (`android.versionCode: 1`) y `eas.json` (perfil `preview` con `buildType: "apk"`).
  - Nueva suite `__tests__/realtime.test.ts` + caso de callback `403` en `__tests__/api.test.ts`.
- **APIM, verificación unificada y documentación operativa de Entrega A:**
  - Creados `infra/apim/apim.bicep` (Consumption, CORS explícito sin `*`, rate-limit `120/min` por IP, `X-Correlation-ID`, eliminación de cabeceras internas y bloqueo `404` a cualquier ruta `/internal/`), `infra/apim/routes-manifest.json` y `scripts/deploy-apim.py` (`--validate`, `--deploy`, `--rollback`).
  - Creados `scripts/verify-entrega-a.py` (batería reproducible completa) y `documentacion/desarrollo/MATRIZ_ENTREGA_A.md` (matriz de comprobaciones Etapas 1–10, revisión de capacidad/costos, alertas recomendadas, despliegue/reversión y referencia al contrato Raspberry).
- **Verificaciones locales ejecutadas tras los cambios finales (`python3 scripts/verify-entrega-a.py --with-export`):**
  - Backend `.NET 10`: Identity **35/35** (2 dominio + 33 aplicación), Home **60/60** (2 dominio + 58 aplicación), Security **23/23** (7 dominio + 16 infraestructura), Assistant **6/6** y Notifications **6/6** (**130/130** pruebas .NET aprobadas, 0 fallos, 0 omitidas).
  - Contratos `v1`: **60/60** esquemas y OpenAPI (`Total: 60, failures: 0`), **121/121** fixtures (`Shape mismatches: 0, Semantic mismatches: 0`), **75** vínculos de matriz verificados, **6/6** casos adversariales rechazados y `test_service_authz_contract.py` aprobado (1 prueba OK).
  - APIM (`scripts/deploy-apim.py --validate`): manifiesto válido con **5** servicios, **59** operaciones públicas explícitas y **5** rutas `/internal/` bloqueadas/excluidas.
  - Móvil: `tsc --noEmit` (**0** errores), `eslint .` (**0** errores), Jest **52/52** en **5** suites (0 fallos, 0 omitidas) y exportación Android (`npx expo export --platform android --output-dir /private/tmp/casa-android-stage10`, **1175** módulos empaquetados).
- **Pendientes externos / físicos para cerrar Entrega A en la nube y Entrega B:**
  - Publicación en Azure de los cambios locales recientes (`Identity`, `Home`, `Security`, `Notifications`, `Assistant`) y de `infra/apim/apim.bicep` (`scripts/deploy-apim.py --deploy`).
  - Generación de binario `.apk` instalable (mediante `eas build -p android --profile preview` o Android SDK/Gradle local no instalado actualmente en esta Mac) y pruebas interactivas en emulador/teléfono Android físico.
  - Envío real de correos bajo acción del usuario, aprobación de Azure Face Limited Access, prueba viva de OpenAI sobre datos reales, configuración de coordenadas reales de la casa e integración física de la Raspberry Pi 4 en **Etapa 11**.

## Despliegue y pruebas vivas en Azure (Etapas 6–10) — 24 de noviembre de 2026

Se ejecutaron secuencialmente los despliegues y migraciones hacia los recursos existentes en `rg-integrador9nocuatri`, junto con las comprobaciones HTTP vivas (sin datos simulados ni envíos reales de correo):

- **Servicios publicados y verificados (`/ready` contra Azure SQL / configuración):**
  - `Identity` (`https://i9n-identity-karma26.azurewebsites.net`): migración `002_members_and_tokens.sql`, permiso `home:manage`, llaves públicas de servicios fijadas y `/ready` `200`.
  - `Home` (`https://i9n-home-karma26.azurewebsites.net`): migración `007_house_location.sql`, validación de `/hubs/home/negotiate`, `--verify-sql-isolation` aprobado y rutas protegidas de captura/video verificadas; `/ready` `200`.
  - `Security` (`https://i9n-security-karma26.azurewebsites.net`): migraciones `003_security_preferences.sql` y `004_persons_and_biometrics.sql`, permisos Service Bus/Blob/Vision/Key Vault y `/ready` `200`.
  - `Notifications` (`https://func-i9n-notify-karma26.azurewebsites.net`): migración SQL aplicada ejecutando la DLL compilada (`deploy-notifications.py`), `ConsumeNotificationEvents` indexada en Flex Consumption, detección de IP exacta observada por SQL (`40615`) en `NotificationFunctions.cs` + `deploy-notifications.py` agregada en `sql-i9n-karma26`, referencias Key Vault `Resolved` y `/ready` `200`.
  - `Assistant` (`https://i9n-assistant-karma26.azurewebsites.net`): desplegado con `Services__SecurityUrl`, `/health` `200`, `/ready` `200` y ajuste `--track-status false` en `scripts/deploy-assistant.py`.
- **Pruebas vivas y diagnósticos reales ejecutados después del despliegue:**
  - `python3 scripts/test-live-home.py`: aprobado (0 lecturas reales, aislamiento entre casas, dispositivo desconocido, expiración/tombstones de comandos y rechazo tras logout).
  - `python3 scripts/test-live-security.py`: aprobado (0 registros reales en actividad e incidentes, acceso `diagnostics/bus`, rechazo de casa ajena/evento desconocido y rechazo de sesión revocada).
  - `python3 scripts/test-live-notifications.py`: aprobado (lectura autorizada de preferencias, rechazo de casa ajena y entrega inexistente, `diagnostics/bus` `200`, `diagnostics/email-provider` `200`, sonda `recipient/verify` en `dryRun=True` `202` sin enviar correo real y rechazo tras logout).
  - `python3 scripts/test-live-assistant.py`: aprobado (respuesta autorizada sin reportes ficticios, rechazo `401`/`403` y sesión revocada).
  - Consultas de estado real: `GET .../location` en `Home` devolvió `404` (`House location is not configured.`), `GET .../diagnostics/face` en `Security` devolvió `200` con `available: false` (`faceNotConfigured`) y `GET .../diagnostics/model` en `Assistant` devolvió `200` (`ready`, `deployment: "casa-asistente-nano"`).
- **Configuración móvil local:** añadida la URL pública `EXPO_PUBLIC_NOTIFICATIONS_URL=https://func-i9n-notify-karma26.azurewebsites.net` en `.env.local` (fuera de Git).
- **Pendientes remanentes:** importar las APIs en `apim-i9n-karma26` (actualmente devuelve `[]` en `az apim api list`), volver a sincronizar hacia `KarMa00769/casa-domotica-app` los ajustes de despliegue de hoy (`NotificationFunctions.cs`, `deploy-notifications.py`, `deploy-assistant.py`, `ESTADO_BACKEND_AZURE.md`), compilar/probar el `.apk` en Android, cargar coordenadas reales de casa, aprobar Azure Face si se usa en nube e integrar la Raspberry Pi 4 en Etapa 11.

## Integración del paquete `device` y verificación local — 26 de noviembre de 2026

- **Pull:** `KarMa00769/casa-domotica-app` avanzó de `6841180` a `3a00468` (`Device: add ESP32 firmware, agent and Raspberry Pi package`). Se añadieron 25 archivos y 4,152 líneas.
- **Copia canónica:** el trabajo se centraliza en `/Users/karma007/github/casa-domotica-app`. Se migraron desde el árbol local la documentación histórica, el agente viejo, QEMU, contratos y material de entrega, excluyendo secretos, imágenes de VM, dependencias y bases.
- **Agentes:** `device/agent` se conserva como agente nuevo en evaluación; `documentacion/device/raspberry-agent` permanece intacto como referencia. Ninguno reemplaza al otro todavía.
- **Corrección:** la telemetría de movimiento ya no queda en `true` para siempre. El pulso del evento se reporta una vez y el estado vuelve al valor actual del PIR.
- **Documentación del agente:** se corrigieron los conteos a 42 comprobaciones locales, 13 de protocolo y 37 eventos validados.
- **Pruebas ejecutadas:**
  - Backend .NET: 130/130 (Home 60, Identity 35, Security 23, Assistant 6, Notifications 6), más build de Home.Functions sin warnings.
  - Contratos: 60/60 esquemas, 121/121 fixtures, 75/75 vínculos de matriz y 6/6 casos adversariales rechazados.
  - Móvil: 52/52 Jest, TypeScript y ESLint sin errores.
  - Agente nuevo: 42/42 locales; protocolo y hardware quedan bloqueados por falta de equipo.
  - Agente viejo: 78/78 unitarias.
- **App local:** Expo corre en `tmux` como `casa-expo` y `http://localhost:8089` responde `200`.
- **Conexión real:** login `200`, `/identity/me` `200` con una casa, `GET /houses/{id}/status` `404 noReport` y `GET /resources` `200` con cero recursos. Es el resultado esperado sin dispositivo físico.
- **Notifications:** se agregaron las reglas `notifications-fn-observed-2` (`138.91.144.67`) y `notifications-fn-flex-range` (`138.91.144.0`–`138.91.144.255`) en Azure SQL, y se reinició la Function. La salida de Flex Consumption rota dentro de ese rango; tras el ajuste, `/ready` respondió `200` en cinco comprobaciones consecutivas.
- **Estado de salud actual:** Identity, Home, Security, Assistant y Notifications responden `200` en `/health` y `/ready`.
- **Pendientes que no se simulan:** Raspberry Pi 4B, ESP32, cámara CSI, `CaptureImage` físico, `StartVideo`, device twin del agente nuevo, ruta Azure IoT del agente nuevo, APK instalado, APIM importado, correo real, Face aprobado, coordenadas reales y OpenAI con datos reales.
