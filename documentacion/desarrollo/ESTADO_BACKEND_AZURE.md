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

## Etapa 4 — en curso

El código local prepara la subida acotada y privada de capturas, validación completa de JPEG/PNG, consulta con autorización, análisis asincrónico, borrado solicitado y retención desactivada por defecto. Las pruebas usan imágenes creadas solamente en memoria. SecurityDb y HomeDb recibieron las migraciones; Seguridad está publicada, pero aún requiere publicar el estado de eliminación más reciente. La primera publicación de Casa recibió un error 502 del CLI mientras Azure seguía ejecutando el despliegue `629788c4-f94a-4bd7-b0c2-77229cf24407`; no se debe repetir mientras su estado no sea terminal. Se preparó un paquete Linux x64 más pequeño y `scripts/publish-home-code.py` para una recuperación posterior si se necesita. La clave de Vision está resuelta en Key Vault y una llamada sin imagen rechazó una clave inválida y aceptó la autenticación correcta. No hay prueba real con imagen autorizada ni se ha subido una imagen a producción. La etapa permanece abierta hasta verificar las APIs reales, los permisos y el respaldo de la versión efectivamente publicada.
