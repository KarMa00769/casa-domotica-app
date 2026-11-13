# Plan maestro de ejecución por etapas — Casa Domótica

Fecha: 13 de noviembre de 2026. Este es el plan vigente. Sustituye la secuencia de PLAN_EJECUCION_FUNCIONALIDADES.md; PLAN_BACKEND_AZURE.md conserva antecedentes y ESTADO_BACKEND_AZURE.md conserva comprobaciones históricas.

## Objetivo

Entrega A: plataforma Android y Azure completa, preparada sin Raspberry. Las operaciones físicas muestran espera o indisponibilidad real cuando no hay equipo. Entrega B: integración física cuando el usuario tenga la Raspberry y solicite incorporarla. No modificar ni probar ahora el agente o el hardware como parte de la Entrega A.

Se mantienen React Native/Expo/TypeScript, .NET/C#, cinco servicios con Clean Architecture, SQL por servicio, Blob privado y SQLite operativo en Raspberry. Sin Docker ni SQLite móvil. Login por correo y contraseña; sin registro público ni login social. Administrador gestiona miembros y accesos; residente consulta y controla luces. Sin datos simulados ni eventos artificiales en producción. Los fixtures y dobles quedan aislados en pruebas.

## Regla de ejecución obligatoria

Al iniciar una etapa se continúa hasta completar su alcance y sus criterios de cierre: código, contratos, migraciones, conexión móvil, pruebas pertinentes, publicación, verificación del despliegue y documentación. No se cierra por compilar, crear recursos o terminar una pantalla. Se corrigen los fallos encontrados y se repiten las verificaciones afectadas. No se interrumpe para pedir autorizaciones ya concedidas ni se deja trabajo interno para otra etapa por comodidad.

Un bloqueo externo real —permisos del proveedor, servicio inaccesible, dato imprescindible o equipo ausente— debe tener evidencia, alcance y acción necesaria. La etapa permanece bloqueada, nunca completada. Se termina lo independiente que sea posible. La ausencia de Raspberry no justifica dejar sin implementar software de las etapas 0–10: únicamente excluye la comprobación física prevista en etapa 11.

Estados: pendiente, en ejecución, bloqueada por causa externa, completada con evidencia. Cada cierre registra en ESTADO_BACKEND_AZURE.md: commit/versión, entregables, contratos, migraciones, servicios publicados, pruebas/resultados, límites externos y reversión. Evidencia sin secretos, tokens, biometría ni imágenes privadas. Se informa al usuario del resultado y se mantiene el repositorio privado actualizado. El trabajo previo se reutiliza y verifica, no se rehace desde cero.

## Secuencia

| Etapa | Resultado | Dependencias | Estado de partida |
|---|---|---|---|
| 0 | Respaldo y diagnóstico reproducible | Ninguna | Pendiente de cierre |
| 1 | Login y autorización de todos los servicios | 0 | Parcial |
| 2 | Casa, sensores y órdenes sin equipo | 1 | Parcial |
| 3 | Seguridad, incidentes, accesos y actividad | 1–2 | Lectura parcial en Casa |
| 4 | Capturas privadas y análisis | 3 | Preparación parcial |
| 5 | Sesiones y transporte privado de cámara | 3–4 | Interfaz/reproductor |
| 6 | Notificaciones, preferencias y correo | 3–4 | Recursos/interfaz |
| 7 | Miembros, invitaciones y contraseña | 1, 6 | Login existente |
| 8 | Personas, vigencia y biometría | 3–4, 7 | Interfaz |
| 9 | Asistente completo y ubicación | 2–4 | Asistente básico publicado |
| 10 | SignalR, APIM, Android y entrega de plataforma | 1–9 | Parcial |
| 11 | Raspberry y aceptación física | 10, equipo disponible | Aplazada por el usuario |

## Etapa 0 — Respaldo y diagnóstico

Trabajo: comparar carpeta original y copia GitHub, preservar cambios propios/ajenos y sincronizar solo código y documentación de la app. Excluir secretos, generados, imágenes de VM y material ajeno. Registrar una versión recuperable. Reconciliar documentos contradictorios y revisar inventario/configuración real de Azure. Diagnosticar los timeouts observados en /health; Running no demuestra respuesta HTTP.

Cierre: cambios pertinentes respaldados en GitHub, exclusiones comprobadas, inventario reproducible y servicios existentes comprobados por HTTP o bloqueo externo sustentado. No ampliar servicios sin una base recuperable.

## Etapa 1 — Login y autorización

Trabajo: cerrar login, refresh, logout, perfil, restauración SecureStore y navegación autenticada; verificar revocación de sesión y membresía. Matriz de permisos admin/resident y audiencias explícitas por API. Identidades y claves separadas para los servicios nuevos, sin acceso a bases ajenas. Reconciliar OpenAPI, errores y contratos. Mantener el alta administradora protegida. Las invitaciones y recuperación se cierran en etapa 7.

Cierre: credencial incorrecta, sesión revocada, refresh reutilizado, casa ajena y acción no autorizada se rechazan. Pruebas de renovación concurrente pasan. La app pierde acceso al expirar/revocar sesión. Publicación y pruebas reales registradas; sin tokens en registros.

## Etapa 2 — Casa, sensores y órdenes sin Raspberry

Trabajo: asociaciones casa/dispositivo/recurso, estado aplicado, frescura y telemetría. Preparar luces, modo de seguridad, puerta y captura a través de Casa con permisos y vencimientos. Persistir admisión, secuencia, despacho y resultado. Recuperación por clave de idempotencia; no reenviar acciones físicas ambiguas. Inbox/outbox transaccional, contratos versionados y cuarentena. Documentar primer reporte DeviceStateReported y cambios necesarios del agente, sin modificar ahora la Raspberry.

Cierre: APIs, móvil, SQL y consumidor IoT publicados; aislamiento entre casas, permisos e indisponibilidad sin equipo comprobados. Pruebas aisladas de duplicados, reordenamiento, expiración y pérdida de respuesta. Ausencia de dispositivo nunca confirma ejecución. Provisión y prueba física quedan en etapa 11.

## Etapa 3 — Seguridad y actividad

Trabajo: crear Domain/Application/Infrastructure/API y consumidor de Seguridad. Migrar SecurityDb para modo aplicado, incidentes, accesos, actividad e inbox/outbox. Consumir security-v1, deduplicar y preservar horas de origen/recepción. Evaluar movimiento según modo efectivo en el momento del evento. Listas/detalles con filtros y cursor estable. Armar/desarmar y abrir puerta requieren autorización administrativa y órdenes por Casa. Conectar pantallas y reconciliar la consulta provisional en Casa para no mantener estados contradictorios.

Cierre: servicio/consumidor publicados; SQL y API comprobados. Pruebas de eventos duplicados/tardíos, permisos y fallos secundarios pasan. Sin registros hay listas vacías reales. Controles conectados y explícitamente indisponibles sin equipo; ninguna función de esta etapa queda llamando puertos sin implementar. El fallo de correo o imágenes no borra incidentes.

## Etapa 4 — Capturas y análisis

Trabajo: trabajos de captura con dueño, casa, dispositivo, vencimiento e idempotencia. Subida acotada y validación de asociación, archivo, contenido y tamaño antes de disponibilidad. Metadatos en SecurityDb y archivos en Blob privado. Listado/detalle/descarga temporal autorizada; análisis Vision y seguimiento independiente. Política configurable de retención, eliminación autorizada y limpieza; no borrar evidencia existente sin política/acción autorizadas. Vision nunca autoriza una puerta.

Cierre: APIs, almacenamiento y pantallas conectados; permisos, archivo ajeno/ausente/inválido, enlace vencido y fallo del proveedor verificados. Sin cámara no hay captura exitosa. Usar imágenes reales autorizadas si existen; no inventar evidencia de la casa. Una comprobación que necesite imagen autorizada ausente se registra como dependencia externa.

## Etapa 5 — Cámara y video privado

Trabajo: sesiones persistentes con propietario, casa, vigencia, inicio/cierre idempotentes y exclusividad por casa. Preparar HLS privado compatible con Expo Video, contrato de subida de playlist/segmentos por el dispositivo y autorización de reproducción. Revocar acceso al cerrar, vencer o perder permisos; limpiar segmentos vencidos y limitar duración/almacenamiento. No introducir infraestructura WebRTC sin necesidad revisada.

Cierre: API, SQL, contratos de productor y reproductor móvil conectados; pruebas de exclusividad, expiración, revocación, cierre y archivo ajeno pasan. Sin productor físico hay espera/indisponibilidad correcta, nunca live ni URL inventada. Video real de la casa se acepta en etapa 11. El transporte backend sí debe quedar implementado en esta etapa.

## Etapa 6 — Notificaciones y preferencias

Trabajo: Notificaciones en Azure Functions con capas separadas, HTTP autorizado, NotificationsDb, consumidor notifications-v1, inbox/outbox y trabajos de envío. Guardar y aplicar preferencias de captura/análisis/correo en servicios propietarios. Verificar destinatarios; integrar Communication Services Email. Distinguir solicitado, aceptado, fallido, desconocido y entrega confirmada si se dispone de reporte. No duplicar envíos ambiguos; gestionar reintentos seguros y mensajes fallidos. Conectar preferencias y correo de prueba en app.

Cierre: API y consumidor desplegados; persistencia, permisos, deduplicación y configuración del proveedor comprobados. Envíos de verificación, invitación o prueba solo por acción explícita del usuario: implementar correo no autoriza al agente a enviarlo durante pruebas. Sin autorización de envío real, esa comprobación permanece pendiente externa y no se declara correo probado. Aceptación del proveedor no equivale a recepción en bandeja.

## Etapa 7 — Miembros, invitaciones y contraseña

Trabajo: listado, invitación, aceptación y revocación de residentes por administrador. Tokens opacos almacenados como hash, de uso único, con vencimiento/destino. Invitados nuevos definen contraseña; usuarios existentes se autentican sin reset por invitación. Cambio autenticado de contraseña y recuperación con correo verificado, protección contra enumeración y revocación de sesiones. Conectar pantallas y enlaces de la app; no hay registro público ni autoascenso.

Cierre: tokens usados/vencidos rechazados, residente no administra, retirar membresía quita acceso efectivo y recuperación no revela cuentas. SQL, APIs y app conectados. Envío/recepción real requiere acción y destinatario autorizados; cualquier intervención pendiente del usuario queda registrada como bloqueo de esa comprobación.

## Etapa 8 — Personas y biometría

Trabajo: separar cuentas móviles de personas con acceso físico. Alta, vigencia, método, consulta y revocación. Sesiones facial/huella con progreso/cancelación y capturas de etapa 4. Comprobar permisos reales de Face antes de habilitar Identify/Verify. Preparar contrato para lector físico de huella; no usar biometría del teléfono como sustituto. Proveedor fallido, confianza insuficiente o permiso revocado no conceden acceso. Definir minimización, retención y eliminación de datos biométricos.

Cierre: persistencia, APIs y pantallas conectadas; pruebas de expiración, cancelación, revocación y proveedor fallido pasan. Face sin aprobación es bloqueo externo de esa capacidad. Adquisición/reconocimiento físicos se verifican en etapa 11. No presentar una persona como autorizada antes de completar su registro válido.

## Etapa 9 — Asistente y ubicación

Trabajo: completar arquitectura del Asistente existente, lecturas autorizadas a Casa/Seguridad, historial acotado, fechas, límites y ausencia honesta de datos. Sin herramientas de control. Verificar llamada real a Azure OpenAI y fallos, además de autorización ya probada; probar instrucciones maliciosas y respuestas sin fundamento. Minimizar contexto. Configuración administrativa de ubicación real, consulta autorizada y mapa externo o Azure Maps según necesidad; no pedir geolocalización del teléfono ni prellenar coordenadas ficticias.

Cierre: modelo, APIs y pantallas conectados; casa ajena y sesión revocada rechazadas. Proveedor comprobado mediante consulta técnica autorizada que no simule vivienda si no hay reportes. No inventar datos/fechas. La ubicación sigue sin configurar hasta recibir la real; documentar esa dependencia. Validación semántica con datos de la casa queda para cuando existan.

## Etapa 10 — Integración y aceptación de Entrega A

Trabajo: adaptar todos los puertos móviles restantes, eliminar éxitos solo locales, conectar SignalR y reconexión mediante consulta REST. Limpiar cachés al cambiar cuenta/casa, actualizar permisos y bloquear controles ante estado antiguo. Configurar APIM con rutas públicas explícitas, límites y CORS; no exponer rutas internas. Versionar contratos/migraciones, normalizar errores/correlación y mantener permisos mínimos y Key Vault. Diagnóstico/alertas útiles, manejo de mensajes fallidos, revisión de capacidad/costos actuales y despliegue/reversión reproducibles.

Generar APK/build Android instalable con el método disponible. Verificar en emulador o teléfono navegación, sesión, teclado, Atrás, texto escalado, reproductor, desconexión y errores. Actualizar GitHub/documentación con la versión efectivamente publicada. Ejecutar pruebas de negocio, contratos e integración necesarias; no reemplazar datos reales de producción por fixtures.

Cierre: ninguna función de software prometida queda solo en pantalla o puerto sin adaptar. APIs necesarias responden, persistencia/permisos/integraciones tienen evidencia, artefacto móvil y scripts son reproducibles. Las operaciones físicas muestran ausencia de equipo correctamente. No declarar Entrega A completa con código, pruebas esenciales o permisos externos necesarios pendientes. Entregar matriz de comprobaciones y contrato Raspberry.

## Etapa 11 — Raspberry y aceptación física, aplazada

Entrada: equipo disponible y solicitud del usuario para incorporarlo. Hasta entonces no se trabaja sobre el hardware.

Trabajo: registrar/asociar identidad IoT real, credenciales protegidas, completar GPIO, sensores, lector, cámara/captura/video, primer estado completo, SQLite, secuencias y recuperación offline. Confirmar horarios y versiones de contratos.

Cierre de Entrega B: app → Azure → equipo → confirmación comprobado en luces manual/automático, seguridad, movimiento/incidente, puerta, biometría disponible, captura/análisis, video privado y aviso solicitado. Reinicio, desconexión, duplicados, vencimiento y revocación no repiten efectos ni mantienen acceso indebido. Solo aquí se afirma funcionamiento físico completo.

## Próximo inicio y evidencia de partida

La primera etapa por cerrar es la 0: la revisión detectó cambios recientes sin sincronizar a GitHub y timeouts HTTP por diagnosticar. Identidad, Casa, ingesta IoT y Asistente tienen código y publicaciones previas; Seguridad completa y Notificaciones no existen aún como servicios de negocio. La creación de este plan no marca ninguna etapa como ejecutada ni completa.
