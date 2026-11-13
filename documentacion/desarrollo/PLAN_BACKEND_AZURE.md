# Plataforma Casa Domótica: plan de implementación y aceptación

La ejecución vigente se rige por [PLAN_MAESTRO_ETAPAS.md](PLAN_MAESTRO_ETAPAS.md), que define etapas completas y separa la entrega sin hardware de la integración física. Este documento conserva la base técnica inicial.

Actualizado: 12 de noviembre de 2026. Objetivo: backend y frontend conectados a recursos reales de Azure, preparados para integrar el agente Python existente y posteriormente los controladores físicos. No afirmar funcionamiento del hardware sin comprobarlo.

## Decisiones y estado inicial comprobado

Este apartado registra el punto de partida del 12 de noviembre. El avance posterior y las comprobaciones actuales están en [ESTADO_BACKEND_AZURE.md](ESTADO_BACKEND_AZURE.md).

- Mantener Expo/React Native/TypeScript, .NET 10/C#, cinco microservicios y Clean Architecture. Sin Docker. No introducir usuarios, lecturas ni éxitos ficticios en la aplicación.
- Identidad y Casa tienen solo bases de código: rutas de negocio 501, repositorios en memoria y emisor de tokens provisional. Seguridad, Notificaciones y Asistente requieren sus proyectos.
- Cuatro Web Apps y tres Function Apps reportan Running pero sin identidad administrada. Eso no prueba código de negocio desplegado.
- Azure SQL contiene las cuatro bases previstas. El recurso Face está creado, pero sus capacidades declaradas no prueban autorización para identificar/verificar personas.
- Service Bus Standard `sb-i9n-karma26`, topic `house-events-v1` Active, detección de duplicados habilitada. Faltan suscripciones y conexiones.
- Una casa inicial. Roles `admin` y `resident`; sin registro público. El correo administrador puede ser personal; se suministra al alta protegida, junto con una contraseña exclusiva de la aplicación. No usar la contraseña del proveedor de correo.
- Video: preparar negociación de sesión y URL temporal HTTPS compatible con el reproductor HLS/progresivo ya incorporado; no declarar disponible una transmisión que la Raspberry aún no produce. WebRTC requeriría un adaptador y un despliegue adicional, fuera de lo que se puede dar por conectado hoy.

## 1. Base y contratos

1. Conservar cambios locales del frontend y registrar el estado inicial antes de sincronizar repositorios. Trabajar en la carpeta original; no sobreescribir copias distintas.
2. Inventariar configuración efectiva de App Service/Functions, runtime .NET, límites, identidades, SQL, Storage, IoT Hub, SignalR, Service Bus y endpoints; leer valores sensibles solamente dentro de procesos protegidos, sin volcarlos a registros.
3. Reconciliar OpenAPI con rutas actuales. Mantener rutas Identity/Home existentes; fijar contratos de los puertos `ServiceExtensions` antes de escribir adaptadores remotos. Respuestas Problem Details con código y correlación; fechas UTC y paginación por cursor estable.
4. Añadir versiones de migraciones por servicio y pruebas de contratos, sin un Domain compartido entre microservicios. Las APIs son raíces de composición; reglas y casos de uso quedan en Domain/Application.

Aceptación: compilación, pruebas de dominio y validación de contratos reproducibles; configuración de ejemplo sin secretos; ninguna función de producción depende de datos demo.

## 2. Identidad y membresías

1. Persistir usuarios, hash de contraseña, sesiones, familias y hashes de tokens de renovación, casas y membresías en IdentityDb. EF Core en Infrastructure; transacciones para rotación y revocación.
2. Sustituir login provisional: verificación real, mensajes que no revelen existencia del correo, limitación de intentos, access token ES256 de cinco minutos y refresh token opaco de siete días. Rotar en cada uso y revocar familia ante reutilización.
3. Claves privadas en configuración protegida/Key Vault; publicar solo claves públicas JWKS con `kid`. Validar emisor, audiencia explícita, firma, algoritmo y vencimiento. Ningún JWT ni header de rol escrito por el cliente concede autoridad por sí mismo.
4. Implementar login/refresh/logout/me y autorización interna autenticada. Mantener el contrato de aserción de servicio firmado con protección de repetición, o versionar explícitamente su sustitución por Entra antes de desplegar consumidores; no mezclar ambos silenciosamente.
5. Alta inicial por herramienta administrativa, no endpoint público. Invitaciones y altas de residentes solo por administrador, con destinatario real proporcionado por el operador; no enviar correos sin una acción explícita de invitación.

Aceptación: contraseña inválida rechazada, sesión revocada rechazada, refresh reutilizado revoca familia, residente no administra miembros y membresía eliminada deja de autorizar. Probar con SQL real además de dobles aislados de pruebas.

## 3. Casa y primer recorrido real

1. HomeDb: asociaciones casa/dispositivo/luz, proyección aplicada y fechada, telemetría, órdenes, secuencia monotónica, claves de idempotencia y outbox.
2. Resolver dispositivo en servidor desde la casa autorizada. La app no elige una identidad IoT arbitraria. Autorizar usuario/sesión/membresía antes de cada operación.
3. Persistir solicitud y despacho antes del envío; misma clave/mismo cuerpo devuelve la misma orden, misma clave/otro cuerpo responde conflicto. Bloquear acciones incompatibles mientras el resultado sea pendiente o desconocido.
4. Enviar método directo de IoT Hub con el sobre ya validado por el agente: `commandId`, `deviceId`, `commandSequence`, tipo, emisión, vencimiento y payload. No colocar aperturas en el twin ni reintentarlas tras un resultado ambiguo.
5. HTTP 202 solo significa aceptación. Reconciliar respuesta directa y `CommandResult` autenticado; exigir snapshot/revisión cuando el contrato lo requiera, sin retroceder por confirmaciones antiguas.
6. Implementar consultas por orden y por clave de idempotencia para recuperar respuestas perdidas. El reinicio de app/API no debe habilitar otra apertura sobre una orden sin resolver.

Aceptación: la app conserva el estado anterior hasta la confirmación; Pi desconectada no produce ejecución ficticia; duplicados, vencimientos y reordenamiento no repiten efectos ni retroceden estado.

## 4. Ingesta, eventos y tiempo real

1. Home Functions con consumer group exclusivo del endpoint compatible con Event Hubs de IoT Hub y checkpoints durables. Tomar identidad de dispositivo de metadatos autenticados, no del JSON.
2. Validar `TelemetryReported`, `MotionDetected`, `CaptureUploaded`, `AccessRequested` y `CommandResult` contra los esquemas; conservar identificadores y hora de origen/recepción, deduplicar y separar mensajes inválidos para diagnóstico.
3. Transacción de proyección + inbox + outbox en la base propietaria. Publicación reintentable a `house-events-v1` con MessageId del evento y propiedad `type`.
4. Suscripciones durables por consumidor, con filtros: Seguridad para movimiento/capturas/accesos/cambios relevantes; Notificaciones para incidentes/accesos y cambios de preferencias/membresías que necesite. Sin regla predeterminada que invalide filtros.
5. Azure SignalR para invalidaciones autorizadas por usuario/casa. Endpoint de negociación autenticado; pertenencia al grupo calculada en servidor. Al reconectar, consultar REST antes de habilitar controles; no reproducir acciones pendientes.

Aceptación: publicar dos veces no duplica incidentes; un consumidor caído no borra mensajes; fallar correo/análisis no borra el evento original; telemetría real aparece con fechas y unidad en la app.

## 5. Seguridad y evidencias

1. SecurityDb: incidentes, modo efectivo, intentos de acceso, personas/permiso/vigencia, sesiones de registro/cámara y metadatos de capturas. Mantener cuentas de app separadas de permisos biométricos.
2. Comandos físicos solo a través de Casa, con identidad del servicio y contexto autorizado del usuario. Administrador para apertura/desarmado; residente queda restringido hasta definir permisos adicionales.
3. Rostro detectado no equivale a identidad autorizada. Comprobar acceso real a Face antes de habilitar enrolamiento/verificación; si Microsoft no lo concede, devolver indisponibilidad explícita sin conceder permisos ni fingir éxito.
4. Registro facial: sesión, captura autorizada en casa, progreso, resultado y cancelación. Huella: mismo seguimiento con adquisición en lector físico. La habilitación del permiso exige confirmación completa del proveedor/dispositivo.
5. Capturas privadas en Blob: autorización temporal de subida/descarga, validar asociación, tipo y tamaño, nunca URLs permanentes públicas. Captura, análisis y correo son trabajos separados.
6. Cámara: una sesión simultánea autorizada, vencimiento y cierre idempotente. Sesión creada y video reproducible son estados distintos. Revocar acceso al terminar sesión o perder permiso.

Aceptación: incidente permanece ante fallo secundario; revocación impide accesos futuros; apertura ambigua no ofrece reintento; acceso expirado rechazado; captura privada no accesible sin permiso.

## 6. Notificaciones, Asistente y ubicación

- Notificaciones en `func-i9n-notify-karma26`: API HTTP autenticada + consumidor de eventos, Domain/Application/Infrastructure independientes y NotificationsDb. Guardar preferencias por casa y permiso, destino verificado, trabajos y estado del proveedor. Enviar correo de prueba solo por acción explícita del usuario y a su destino verificado; aceptado por proveedor no implica recibido en bandeja.
- Asistente en su Web App: Azure OpenAI con consultas de lectura a APIs autorizadas, fecha de los datos y sin herramientas para apertura/desarmado. No acceso directo a bases de otros servicios.
- Ubicación configurada de la vivienda; consulta autorizada y mapa solicitado por el usuario. No pedir ubicación del teléfono ni basar acceso físico en ella.
- Vision analiza capturas por trabajo explícito o preferencia confirmada; su resultado nunca autoriza una puerta.

Aceptación: las preferencias sobreviven reinicios; no hay envío ni compra de servicios por recorrer pantallas; el asistente no puede eludir permisos ni controlar actuadores.

## 7. Despliegue y cierre de integración móvil

1. Scripts repetibles que verifican suscripción/grupo/nombres antes de mutar y reutilizan recursos existentes. No exponer APIs internas como rutas públicas de control.
2. Identidades administradas y permisos mínimos por recurso. Secretos en Key Vault y referencias protegidas en la configuración; nunca en el paquete móvil ni repositorio. No abrir SQL a todas las IP.
3. Migraciones por servicio con operador de despliegue; identidad de ejecución con permisos de datos, no DDL administrativo. No borrar bases ni datos para reintentar despliegues.
4. Desplegar artefactos versionados de API/Functions, comprobar runtime y readiness; luego configurar APIM, JWT/CORS/límites y conectar URLs públicas al frontend.
5. Implementar adaptadores de todos los puertos móviles y conectar invalidación SignalR. Mostrar errores verificables; no dejar botones que afirmen éxito localmente.
6. Pruebas automatizadas de negocio, autorización y contratos; pruebas integradas con recursos reales; Android físico para teclado, Atrás, escalado, sesión y reconexión. Registros correlacionados sin credenciales, biometría ni imágenes.

Aceptación: todas las funciones implementadas tienen una comprobación registrada; rollback usa el artefacto anterior compatible con migraciones aditivas; los pendientes externos se muestran como pendientes, no como funcionalidad terminada.

## 8. Entrega para Raspberry

Entregar contrato versionado y ejemplos sintácticos separados de datos operativos, asociación casa/dispositivo, permisos del dispositivo, comandos/eventos, expiración/deduplicación, secuencias, horarios y recuperación offline. Conservar agente Python existente; no reescribirlo en C#.

Pendientes comprobados en agente: controladores físicos, captura real y transmisión de video; el gestor actual acepta imágenes de prueba y `CaptureImage` aún se rechaza. Completar esos controladores después, no presentar sus resultados como hardware real ahora.

La plataforma queda preparada cuando login/SQL/APIs/APIM/Functions/SignalR/Service Bus/Storage funcionan de forma verificada y las operaciones sin dispositivo declaran espera o indisponibilidad. El 100 % de funcionamiento físico solo se acepta después de conectar Raspberry, sensores y actuadores y probar los recorridos completos.
