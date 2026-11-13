# Plan de ejecución de funcionalidades

> Documento histórico, sustituido el 13 de noviembre de 2026 por [PLAN_MAESTRO_ETAPAS.md](PLAN_MAESTRO_ETAPAS.md). La secuencia, dependencias y reglas de cierre vigentes están en el plan maestro. Las descripciones de estado de este documento no representan el avance actual.

Actualizado: 13 de noviembre de 2026. La meta es que la aplicación use servicios reales de Azure y quede preparada para conectar el código y los periféricos de la Raspberry Pi. El estado verificado se mantiene en [ESTADO_BACKEND_AZURE.md](ESTADO_BACKEND_AZURE.md); cada punto de este plan requiere la comprobación indicada antes de declararlo terminado.

## 1. Acceso y miembros

**Estado:** Identidad está desplegada en App Service con Azure SQL; existe la cuenta administradora autorizada. Login, perfil, renovación y logout se probaron con SQL real. La app utiliza las URL reales, guarda el token de renovación en SecureStore y exige sesión para mostrar las pantallas.

**Falta:** publicar y comprobar la última distinción entre sesión revocada y permiso denegado; crear invitaciones de residentes, aceptación de una invitación de uso único, administración y revocación de membresías; ampliar audiencias y autorización interna con claves distintas para cada servicio. No habrá registro público ni envío de invitaciones sin una acción del administrador.

**Aceptación:** contraseñas inválidas no revelan si existe el correo; cerrar o revocar sesión impide las peticiones siguientes; un residente no administra miembros; una invitación no puede aceptarse dos veces; la app retorna al login al perder sesión.

## 2. Casa, luces y sensores

**Estado:** Casa e ingesta IoT están publicadas, con HomeDb, Key Vault, Service Bus, SignalR, Idempotencia e inbox/outbox. El consumidor de IoT Hub está indexado. Todavía no se ha verificado tráfico de la Raspberry física.

**Falta:** registrar una identidad real de Raspberry en IoT Hub, asociarla a la casa y los recursos, incorporar al agente el evento v2 `DeviceStateReported` del primer estado aplicado, probar reconexión y orden con confirmación real, exponer telemetría y actividad autenticadas en Casa y conectar sus puertos de la app. Los sensores no deben aparecer antes de recibir lecturas reales.

**Aceptación:** el primer reporte completo habilita la consulta; una orden solo figura ejecutada tras `CommandResult`; pérdida de respuesta HTTP se recupera por clave sin enviar otra orden; duplicados, eventos tardíos y Pi desconectada no crean una confirmación falsa.

## 3. Seguridad y acceso físico

Crear los proyectos Domain/Application/Infrastructure/API de Seguridad y su consumidor Service Bus; migrar SecurityDb con incidentes, accesos, personas, permisos, enrolamientos, capturas y sesiones de cámara. Extender Casa para comandos físicos de seguridad y puerta con autorización administrativa y vencimientos cortos. Una apertura ambigua permanece bloqueada hasta reconciliar el resultado. Capturas privadas se asocian al trabajo solicitado y se verifican en Blob antes de declararlas disponibles.

La verificación facial solo se habilita después de comprobar los permisos efectivos de Face. Una detección de Vision no concede acceso. La huella requiere confirmación del lector físico. Mientras esos proveedores o periféricos no estén disponibles, la API devolverá indisponibilidad explícita.

**Aceptación:** un movimiento real persiste el incidente; revocar una persona impide autorizaciones posteriores; el fallo de Face, Blob o un consumidor no concede entrada ni borra el evento original.

## 4. Cámara y video

Definir una sesión de video por casa con propietario, vencimiento, cierre idempotente y autorización en cada consulta. El agente producirá HLS o video progresivo privado; la API entregará una URL temporal y cerrará su acceso al terminar la sesión. La app ya tiene reproductor para esas dos formas de video. La captura de imagen y la transmisión son operaciones separadas.

**Aceptación:** una sesión creada no aparece como video en vivo hasta recibir segmentos reales; perder permiso detiene el acceso; el cierre bloquea reproducciones nuevas. El código de cámara de la Raspberry y el transporte de video siguen siendo requisitos físicos de esta etapa.

## 5. Avisos, asistente y ubicación

Crear Notificaciones con Azure Functions, NotificationsDb, preferencias persistidas y consumidor Service Bus. Verificar destino antes de habilitar correo; el envío de prueba requiere acción explícita del usuario y el estado «aceptado por proveedor» no se presenta como «entregado». Crear Asistente en su App Service con Azure OpenAI y herramientas de lectura limitadas por casa, sin herramientas de control físico. Guardar ubicación configurada de la vivienda y consultarla con permiso; la app no necesita geolocalización del teléfono.

**Aceptación:** los avisos no se duplican al reintentar eventos; el asistente solo describe datos reales con fecha y responde que no hay datos cuando falten; la ubicación nunca usa coordenadas ficticias.

## 6. Integración móvil y despliegue

Conectar todos los puertos `ServiceExtensions` a contratos HTTP reales, agregar suscripción SignalR autorizada y reconexión mediante nueva consulta REST. Configurar APIM con lista explícita de rutas públicas, sin exponer los endpoints internos. Mantener los secretos en Key Vault, HTTPS en la app y permisos mínimos por identidad administrada. Probar autorización, migraciones, eventos duplicados, respuestas perdidas, Android físico y recuperación de conexión. Sin datos simulados en la aplicación.

**Criterio de entrega:** documentar cada flujo con su petición, evento y confirmación real; adjuntar el contrato versionado para el agente Raspberry; distinguir con precisión lo probado en Azure de lo pendiente por hardware y permisos externos.
