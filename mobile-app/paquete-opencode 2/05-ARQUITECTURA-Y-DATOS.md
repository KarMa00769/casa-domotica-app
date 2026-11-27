# Arquitectura y almacenamiento — definición para revisión

> Actualización: el usuario aceptó la propuesta inicial. Ver `06-BASE-APROBADA-Y-ALCANCE-INICIAL.md` para el estado vigente de las decisiones y los pendientes pospuestos. Las etiquetas de propuesta de este documento conservan el contexto de la revisión original.

Fecha: 31 de octubre de 2026. Este documento complementa las instrucciones de implementación. Las decisiones expresamente confirmadas por el usuario son microservicios obligatorios, Clean Architecture, frontend Expo y backend .NET/C#. Las recomendaciones de almacenamiento y detalle del despliegue que siguen son propuestas para cerrar durante la planificación; no se atribuye su aprobación al usuario.

## Stack y límites

- Móvil: React Native + Expo + TypeScript. Expo Router para rutas, sujeto a compatibilidad de la base existente.
- Backend: ASP.NET Core en C#, EF Core para acceso a Azure SQL. Confirmar versión soportada por los planes antes de fijarla.
- Dispositivo: conservar el agente Python existente en Raspberry. Usar C# en el backend no implica reescribirlo.
- Clean Architecture en backend y separación equivalente en móvil; las reglas no dependen de EF, React ni SDKs de Azure.

## Dependencias de código

Backend por servicio: `Domain` sin dependencias de infraestructura; `Application` depende de Domain y define casos de uso/puertos; `Infrastructure` implementa repositorios y adaptadores; `Api` y `Functions` son entradas y raíces de composición. Las entradas llaman casos de uso; los controladores/triggers no contienen reglas de negocio. Las referencias a infraestructura para registrar dependencias quedan en la composición.

Ejemplo: EncenderLuz verifica autorización y vigencia, persiste una orden y solicita al puerto de dispositivo la acción. Un adaptador de Infrastructure usa IoT Hub. Otro caso de uso procesa la confirmación, reconcilia la orden y publica el estado. Una respuesta HTTP aceptada no se convierte en ejecución confirmada.

Móvil por funcionalidad: `presentation` (pantallas/hooks), `application` (casos de uso/coordinación), `domain` (modelos/reglas de interacción y contratos de repositorio), `data` (HTTP, SignalR, caché y almacenamiento seguro). Las rutas de Expo ensamblan la presentación. Los adaptadores simulado/remoto implementan los mismos puertos. No duplicar autorización sensible del servidor en el teléfono como autoridad final.

## Clean Architecture y microservicios

El usuario confirmó que los microservicios son necesarios. Se conserva la división existente en Identidad, Casa, Seguridad, Notificaciones y Asistente, con Clean Architecture dentro de cada servicio. Cada servicio tiene despliegue, configuración, permisos y migraciones propios cuando corresponda. No sustituir esta arquitectura por un backend monolítico ni presentar carpetas de una única API como microservicios independientes.

| Microservicio | Responsabilidad y límite | Persistencia propuesta |
| --- | --- | --- |
| Identidad | Cuentas de la app, sesiones, membresías y roles | IdentityDb |
| Casa | Casas, dispositivos, luces, telemetría y órdenes físicas; único propietario del adaptador de control IoT Hub | HomeDb |
| Seguridad | Personas autorizadas, permisos biométricos, incidentes, intentos, capturas y sesiones de cámara; pide a Casa las acciones físicas | SecurityDb y referencias a Blob privado |
| Notificaciones | Preferencias, trabajos, reintentos y resultados de correo; no autoriza accesos | NotificationsDb |
| Asistente | Consulta APIs autorizadas y usa Azure OpenAI; no ejecuta órdenes ni consulta bases ajenas | Sin base propia inicialmente |

Una API y las Functions del mismo dominio pueden compartir sus proyectos Application/Domain y su base: son entradas del mismo microservicio. No hace falta convertir cada trigger en otro microservicio.

Comunicación propuesta: HTTPS para solicitudes que necesitan respuesta inmediata; Service Bus para hechos de negocio y trabajos posteriores; IoT Hub para el dispositivo y SignalR para avisar a la app. Evitar cadenas síncronas innecesarias. Un fallo de Notificaciones no debe impedir registrar un incidente o resolver un acceso. Usar outbox para publicar cambios confirmados e inbox/identificadores únicos para deduplicar, sin transacciones repartidas entre bases.

Se puede usar un único repositorio con carpetas independientes para los cinco servicios y el móvil. Compartir repositorio no obliga a compartir despliegues, entidades EF ni tablas. Los contratos de API/eventos se versionan; no compartir un Domain global que acople los servicios.

## Almacenamiento recomendado

| Ubicación | Decisión propuesta | Datos |
| --- | --- | --- |
| Azure SQL | Persistencia principal del backend | Usuarios/membresías/sesiones; casas/dispositivos/órdenes/telemetría; permisos/incidentes/intentos/referencias de capturas; preferencias/envíos |
| Blob privado | Archivos | Capturas y evidencias; SQL conserva referencias y metadatos |
| Teléfono, SecureStore | Sesión protegida | Token de renovación según diseño de sesión; no guardar contraseñas ni claves maestras Azure |
| Teléfono, caché en memoria | Primera versión | Último estado consultado durante la sesión, fecha y errores |
| Teléfono, SQLite opcional | Solo si se requiere lectura tras reiniciar sin internet | Caché mínima de estado e historial reciente; no réplica completa ni fuente de permisos |
| Raspberry, SQLite | Conservar persistencia operativa existente | Configuración aplicada, modo efectivo, eventos pendientes y deduplicación de órdenes |

Azure SQL basta como base central; no hace falta otro servidor de base de datos en la casa. No hace falta SQLite en el móvil para controlar la casa por internet. Si el requisito es consultar el último estado después de cerrar/abrir la app sin red, entonces añadir `expo-sqlite` con retención acotada, partición por usuario/casa y eliminación al salir o cambiar cuenta. No cachear biometría, capturas privadas ni permisos como autoridad offline en la primera versión.

El agente existente ya documenta `/var/lib/casa-pi/agent.db`; comprobar instalación real antes de modificarlo. La base local permite continuar lógica local y remitir eventos después. No habilita reconocimiento facial offline ni control remoto del teléfono sin internet. Un modo de control por red local sería otro alcance con protocolo y autorización propios.

No construir sincronización bidireccional de bases. El móvil lee una proyección fechada; el dispositivo envía eventos con identificador y confirma órdenes. El backend deduplica. Nunca guardar apertura o desarmado como acción diferida para ejecutar al volver la red.

## Bases por servicio

El inventario existente describe un servidor lógico Azure SQL con IdentityDb, HomeDb, SecurityDb y NotificationsDb. Proponemos conservar esas cuatro bases. Cada servicio administra su base, identidad y migraciones. Sin joins entre bases ni acceso directo de Expo o Raspberry a SQL. Asistente sin base propia inicialmente, consultando APIs autorizadas de lectura. No hace falta un servidor lógico diferente por microservicio para conservar la propiedad de los datos.

## Servicios Azure previstos y su ubicación en el diseño

| Servicio | Responsabilidad |
| --- | --- |
| App Service | Hospedar las APIs ASP.NET Core |
| Functions | Ingestión de eventos y trabajos de captura/análisis/avisos, reutilizando Application |
| API Management | Entrada HTTP pública y rutas; cada servicio sigue autorizando sus recursos |
| IoT Hub | Comunicación del backend con el dispositivo; no acceso directo desde Expo |
| SignalR | Actualizaciones a la app; reconciliar por REST al reconectar |
| Service Bus | Eventos entre servicios con outbox/inbox; no sustituye IoT Hub |
| Azure SQL | Datos estructurados de negocio |
| Blob Storage | Evidencias privadas |
| Face | Identificación/verificación facial, sujeta a acceso habilitado |
| Vision | Análisis de capturas; no concede acceso a puerta |
| Maps | Mapa/ubicación de la casa activado por el usuario |
| Communication Services + Email | Correos de prueba y avisos activados por el usuario |
| Azure OpenAI | Asistente de consulta a través del backend |
| Key Vault + identidades administradas | Secretos y acceso de servicios |
| Application Insights / Monitor | Diagnóstico y trazabilidad sin secretos ni imágenes en logs |

Esta tabla conserva el diseño/inventario local, verificado originalmente el 22 de octubre y actualizado el 26; no es una auditoría actual de la suscripción. Según ese inventario, Service Bus y retransmisión TURN no estaban creados y el acceso facial seguía pendiente de comprobar. Validar disponibilidad y costos antes de desplegar. Video WebRTC requiere resolver transporte y build nativo de Expo; IoT Hub, SignalR y Blob no sustituyen el flujo multimedia.

## Criterios que OpenCode debe respetar

- Domain/Application no importan EF Core ni SDKs de Azure; Domain tampoco conoce HTTP o DTOs de transporte.
- Las vistas móviles no abren conexiones SQL ni contienen credenciales de servicios.
- Sin internet: lectura de datos antiguos explícitamente fechados; controles remotos deshabilitados.
- La Pi conserva automatización local y eventos limitados; autorización biométrica no se presupone disponible sin backend.
- Al reconectar: consultar estado y órdenes pendientes, deduplicar y reconciliar; no reproducir acciones sensibles.
- Pruebas de reglas con adaptadores falsos, de persistencia/integración con el proveedor real y del flujo completo cuando existan todos sus componentes.

## Fuentes consultadas

- Clean Architecture en .NET: https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures
- Azure SQL: https://learn.microsoft.com/en-us/azure/azure-sql/database/sql-database-paas-overview
- Expo SQLite: https://docs.expo.dev/versions/latest/sdk/sqlite/
- Expo SecureStore: https://docs.expo.dev/versions/latest/sdk/securestore/
- Builds de desarrollo: https://docs.expo.dev/develop/development-builds/introduction/
- Módulo WebRTC: https://github.com/react-native-webrtc/react-native-webrtc
- Acceso a Face: https://learn.microsoft.com/en-us/azure/ai-services/face/overview-identity

También se leyeron `arquitectura.md`, `azure-recursos.md` y `device/raspberry-agent/OPERACION.md` del proyecto local. No se modificaron esos originales ni se crearon recursos Azure.
