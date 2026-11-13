# Estado verificable del backend

Plan vigente: [PLAN_MAESTRO_ETAPAS.md](PLAN_MAESTRO_ETAPAS.md). Este archivo conserva evidencia histórica; los apartados posteriores pueden actualizar estados anteriores. La preparación del plan maestro no cierra ninguna etapa.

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
