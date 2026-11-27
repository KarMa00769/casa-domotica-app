# Arquitectura de la casa domótica con acceso facial

Versión 2.0 · 21 de octubre de 2026 · Arquitectura propuesta para implementación.

## 1. Decisiones del proyecto

El proyecto integra una maqueta de casa, una aplicación **React Native + Expo + TypeScript**, un backend de **microservicios en .NET** y una **Raspberry Pi** conectada a Azure. El usuario confirmó React Native/Expo y .NET en esta conversación. Se incorporan Face API y el asistente de texto en Microsoft Foundry; Speech queda fuera.

La primera entrega móvil se propone para Android. La base de la maqueta es una zona de iluminación, una habitación vigilada y una cámara de acceso. El usuario ya dispone de una Raspberry Pi 4 y una cámara oficial; el número final de habitaciones y los modelos concretos de los demás módulos se fijarán antes de asignar conexiones.

La arquitectura separa cinco responsabilidades de negocio: identidad, control de la casa, seguridad, notificaciones y asistente. Cada servicio se despliega y administra sus datos por separado. Las decisiones de diseño no se atribuyen a la rúbrica: los documentos revisados no establecen explícitamente un requisito de microservicios.

Este documento describe el diseño del sistema. Los recursos Azure de [este inventario](azure-recursos.md) están creados, pero las APIs y Functions todavía no tienen código desplegado ni se ha validado el hardware.

## 2. Vista general

```mermaid
flowchart TB
    APP["App móvil\nReact Native + Expo"]
    GW["Azure API Management\nEntrada HTTPS de las APIs"]
    ID["Identidad\nAPI .NET"]
    HOME["Casa y dispositivos\nAPI .NET + Functions"]
    SEC["Seguridad y accesos\nAPI .NET + Functions"]
    NOTIF["Notificaciones\nFunctions .NET"]
    AI["Asistente\nAPI .NET"]
    BUS["Azure Service Bus\nEventos entre servicios"]
    DBS[("Azure SQL\nBases privadas por servicio")]
    HUB["Azure IoT Hub"]
    RT["Azure SignalR\nEstado y señalización"]
    FACE["Face API y Vision"]
    BLOB[("Blob Storage\nCapturas privadas")]
    MAIL["Communication Services\nEmail"]
    FOUNDRY["Azure OpenAI en Foundry"]
    MAPS["Azure Maps"]
    TURN["VM Azure con coturn\nVideo WebRTC"]
    PI["Raspberry Pi\nAgente Python"]
    HW["Luz, PIR, huella, cámara y actuadores"]

    APP --> GW
    GW --> ID
    GW --> HOME
    GW --> SEC
    GW --> AI
    GW --> NOTIF
    ID <--> BUS
    HOME <--> BUS
    SEC <--> BUS
    BUS --> NOTIF
    ID --> DBS
    HOME --> DBS
    SEC --> DBS
    NOTIF --> DBS
    SEC -->|"Orden inmediata autorizada"| HOME
    HOME <-->|"Control"| HUB
    PI <-->|"MQTT sobre TLS"| HUB
    HUB -->|"Telemetría"| HOME
    HOME --> RT
    SEC <--> RT
    RT <--> APP
    RT <-->|"Señalización"| PI
    PI <-->|"Control local"| HW
    PI -->|"Carga HTTPS autorizada"| BLOB
    SEC --> BLOB
    SEC --> FACE
    NOTIF --> MAIL
    HOME --> MAPS
    AI -->|"Consultas autorizadas"| HOME
    AI -->|"Consultas autorizadas"| SEC
    AI --> FOUNDRY
    PI <-->|"WebRTC cifrado"| TURN
    TURN <-->|"WebRTC cifrado"| APP
```

Las conexiones con SQL representan bases diferentes, no acceso común a tablas. Key Vault, identidades administradas, Azure Monitor y Application Insights son componentes transversales.

Existen tres canales separados: **HTTPS** para operaciones de la app; **MQTT/TLS mediante IoT Hub** para el dispositivo; **WebRTC** para video. SignalR comunica cambios y establece las sesiones de video. Los archivos se cargan por HTTPS a Blob.

## 3. Microservicios y propiedad de los datos

| Servicio | Funciones y límites | Despliegue | Datos privados |
|---|---|---|---|
| **Identidad** | Usuarios de la app, inicio de sesión, renovación de sesión, pertenencia a una casa y roles. Publica cambios de membresía. | App Service: Identity API | IdentityDb: usuarios, membresías, sesiones y auditoría de identidad. |
| **Casa y dispositivos** | Casas, habitaciones, sensores, luces, configuración, estado reportado, mapa y órdenes físicas. Es el único servicio que invoca métodos del dispositivo por IoT Hub. | App Service: Home API + Function App Home para ingestión y outbox | HomeDb: casas, habitaciones, dispositivos, telemetría, configuración, órdenes e inbox/outbox. |
| **Seguridad y accesos** | Personas autorizadas, permisos faciales, intentos de acceso, políticas de alarma, incidentes, evidencias, Face API, Vision y sesiones de cámara. Solicita órdenes físicas a Home API. | App Service: Security API + Function App Security | SecurityDb: permisos, intentos, incidentes, referencias de capturas, preferencias de análisis y outbox. Contenedor Blob privado de evidencias. |
| **Notificaciones** | Preferencias de correo, procesamiento de avisos, estado de entrega y reintentos. Consume eventos; no participa en la decisión de abrir la puerta. | Function App Notifications: HTTP y Service Bus triggers | NotificationsDb: preferencias, contactos verificados, trabajos e intentos de envío. |
| **Asistente** | Preguntas de texto, lectura autorizada del estado e historial y respuestas con Azure OpenAI en Foundry. Primera versión de consulta. | App Service: Assistant API | Sin base propia inicialmente. Conversación reciente en memoria del cliente; no conserva imágenes ni consulta SQL ajeno. |

Un solo servidor lógico de Azure SQL puede alojar las cuatro bases privadas. Cada servicio tendrá identidad y permisos sobre su propia base. La app y la Pi no consultan SQL. El asistente consulta APIs de lectura; no ejecuta SQL generado por el modelo.

Se proponen roles **administrador** y **residente** para organizar permisos. Son decisiones de diseño. Una persona autorizada para entrar por reconocimiento facial no necesita una cuenta de la app.

Fuentes: [microservicios en Azure](https://learn.microsoft.com/en-us/azure/architecture/microservices/), [propiedad de datos por servicio](https://learn.microsoft.com/en-us/azure/architecture/microservices/design/data-considerations).

### 3.1 Comunicación entre servicios

- **HTTPS síncrono** cuando el resultado se necesita en ese momento: iniciar sesión, consultar el tablero o pedir una apertura. Las llamadas internas tienen autenticación de servicio y un tiempo límite.
- **Service Bus** para hechos ya ocurridos: movimiento detectado, acceso registrado, evidencia disponible o preferencia modificada. Una caída del correo no debe detener el registro del acceso.
- **IoT Hub** es el canal del hardware. **Service Bus** es el canal de eventos de negocio entre microservicios.
- Cada servicio guarda su cambio y su registro outbox en una transacción local. Un worker publica los pendientes. Los consumidores tienen inbox o claves únicas para deduplicar. No se usan transacciones repartidas entre bases.
- No enviar lecturas crudas a todos los servicios. Home conserva telemetría y publica cambios relevantes. Los mensajes llevan referencias de archivos, no imágenes binarias.
- La membresía de la casa pertenece a Identidad. Las consultas pueden usar proyecciones actualizadas por eventos; aperturas, desarmados y cambios de permisos verifican la autorización vigente con su propietario. Si no se puede comprobar, la operación no se ejecuta.

Se propone Service Bus **Standard** para topics y suscripciones. Basic solo ofrece colas. [Documentación de niveles](https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-premium-messaging).

## 4. Arquitectura de la aplicación móvil

La app usa una organización por funcionalidades. Cada funcionalidad contiene su pantalla, componentes, hooks de estado y llamadas tipadas a la API. Las pantallas no conocen credenciales de Azure ni implementan reglas de acceso facial.

| Pantalla | Contenido y acciones | Servicio principal |
|---|---|---|
| Inicio de sesión | Acceder, renovar sesión y cerrar sesión. | Identidad |
| Inicio de la casa | Resumen de conectividad, luces, seguridad y últimos eventos. Mostrar hora del último estado reportado. | Casa + Seguridad |
| Iluminación | Ver zonas, encender/apagar y elegir automático/manual. | Casa |
| Seguridad | Armar/desarmar, consultar incidentes y confirmar acciones sensibles. | Seguridad |
| Personas autorizadas | Registrar personas, imágenes necesarias, permisos y revocación. | Seguridad |
| Cámaras | Ver video autenticado, solicitar captura y consultar evidencias. | Seguridad |
| Historial | Filtrar accesos, movimiento y órdenes por fecha y resultado. | Casa + Seguridad |
| Mapa | Ver la ubicación configurada de la casa. Ubicación del teléfono solo con permiso. | Casa / Maps |
| Asistente | Preguntar por estado e historial, con fecha de los datos usados. | Asistente |
| Configuración y avisos | Activar capturas/análisis, configurar correo y solicitar un envío de prueba. | Seguridad + Notificaciones |

### 4.1 Capas del cliente

1. **Presentación:** rutas Expo Router, pantallas y componentes compartidos.
2. **Estado de cada funcionalidad:** hooks que coordinan carga, errores, permisos y órdenes pendientes.
3. **Acceso a servicios:** cliente HTTPS con contratos TypeScript y clientes SignalR.
4. **Sesión y caché local:** tokens en almacenamiento seguro; datos cacheados con antigüedad visible. No guardar una cola de aperturas pendientes.

El cliente consulta REST al iniciar y luego aplica notificaciones SignalR. Después de reconectarse, vuelve a consultar las APIs para recuperar cambios perdidos. El tablero distingue **solicitado**, **confirmado por el dispositivo** y **sin información reciente**.

Video requiere un módulo nativo WebRTC: se propone una development build de Expo con `expo-dev-client` y `react-native-webrtc`, validando su plugin y la versión elegida. Expo Go no incluye este módulo. [Development builds](https://docs.expo.dev/develop/development-builds/introduction/), [React Native WebRTC](https://github.com/react-native-webrtc/react-native-webrtc).

## 5. Arquitectura .NET

Base propuesta: **.NET 10 LTS**, ASP.NET Core, Entity Framework Core y Functions 4 en modelo **isolated worker**. La selección del plan debe soportar el runtime: .NET 10 en Functions sobre Linux requiere Flex Consumption u otro plan compatible, no Linux Consumption clásico. [Soporte .NET](https://dotnet.microsoft.com/en-us/platform/support/policy/dotnet-core), [Functions y versiones](https://learn.microsoft.com/en-us/azure/azure-functions/dotnet-isolated-process-guide).

Cada microservicio organiza su código en:

- **Api / Functions:** entradas HTTP, validación del transporte, autenticación y triggers.
- **Application:** casos de uso y puertos a servicios externos.
- **Domain:** entidades y reglas propias del servicio.
- **Infrastructure:** EF Core, Azure y adaptadores concretos.

No compartir entidades EF ni un Domain global entre servicios. Se pueden versionar esquemas de eventos y utilidades pequeñas; la evolución de una API no debe obligar a desplegar todas las demás. OpenAPI documenta cada API y API Management ofrece las rutas públicas bajo `/api/v1`.

**API Management** recibe las solicitudes HTTPS, aplica políticas y enruta. Cada microservicio valida autenticación y autorización sobre sus recursos. Las llamadas internas usan identidades de servicio, con permisos acotados al endpoint. Los grupos de SignalR comprueban usuario y casa o dispositivo y sesión.

SignalR se configura en modo **Default**, con hubs separados por responsabilidad en Home API y Security API. La app negocia por HTTPS y se conecta al endpoint de Azure SignalR devuelto. El video y los WebSockets de SignalR no pasan por el gateway REST. Esto evita depender de soporte WebSocket en API Management Consumption, donde no está disponible. [Modos de SignalR](https://learn.microsoft.com/en-us/azure/azure-signalr/concept-service-mode), [límites WebSocket en APIM](https://learn.microsoft.com/en-us/azure/api-management/websocket-api).

## 6. Arquitectura de Raspberry Pi

Programa propuesto: **agente en Python 3**, ejecutado como servicio de Linux. La misma lógica usará adaptadores simulados en QEMU y controladores físicos en la Raspberry real. El diseño de carpetas, archivos y operación local se detalla en [el agente de la Raspberry](../device/raspberry-agent/README.md). Los controladores y conexiones se fijarán tras elegir los módulos concretos.

| Módulo local | Responsabilidad |
|---|---|
| Sensores | Leer luminosidad, movimiento PIR y resultado del lector de huellas; validar lecturas y tiempos. |
| Iluminación | Aplicar modo automático/manual, histéresis y salida de iluminación. |
| Seguridad local | Conservar el modo efectivo, detectar movimiento y generar eventos. |
| Acceso | Accionar el mecanismo por tiempo limitado al recibir una orden vigente y no ejecutada. |
| Cámara | Un único propietario de la cámara distribuye video y capturas para evitar conflictos de acceso al dispositivo. |
| Conexión Azure | IoT Hub mediante MQTT/TLS, métodos directos, configuración y reportes de estado. |
| Persistencia local | SQLite para configuración aplicada, eventos pendientes e identificadores de órdenes ejecutadas. No contiene las bases de negocio de Azure. |
| Supervisión | Reinicio del servicio, estado de salud, control de errores y reconexión. |

La lectura de sensores y el control del actuador permanecen locales. La Pi puede utilizar herramientas nativas de cámara/video desde adaptadores del agente. La biblioteca WebRTC y la canalización de captura deben comprobarse con la cámara real. En QEMU, los sensores y la cámara se representan con entradas de prueba; la emulación no valida GPIO ni periféricos físicos.

### 6.1 Hardware base

| Elemento | Cantidad propuesta | Función |
|---|---|---|
| Sensor digital de luminosidad | 1 por zona | Medir luz para ajustar iluminación. |
| PIR | 1 por habitación vigilada | Generar detección de movimiento. |
| Lector de huellas | 1 en el acceso, añadido por el usuario | Producir un identificador de coincidencia para solicitar autorización. Su modelo e interfaz están pendientes. |
| Cámara compatible | 1 en el acceso | Captura facial, evidencias y video. Añadir cámaras por cobertura. |
| LED y resistencias | Según zonas | Representar iluminación regulable. |
| Servomotor o mecanismo de apertura | 1 por acceso controlado | Simular apertura/cierre. |
| Fuente y módulos auxiliares | Según montaje | Alimentar y controlar componentes con niveles compatibles. |

Sensor magnético de puerta: ampliación opcional. Sin él, la aplicación puede informar que se accionó el mecanismo, pero no confirmar que la puerta física quedó cerrada. No asignar números GPIO hasta elegir los módulos; verificar niveles de 3.3 V y alimentación de actuadores.

## 7. Flujos del sistema

### 7.1 Iluminación

El usuario pide un cambio en la app. API Management lo dirige a Home API, que comprueba permisos, registra `commandId` y solicita la acción por IoT Hub. La Pi aplica el cambio y responde. Home registra y publica la confirmación; la app la recibe por SignalR. El modo automático y sus umbrales se conservan en el device twin y en la configuración local aplicada.

Usar métodos directos para acciones inmediatas y device twins para configuración persistente. La apertura nunca se guarda como propiedad deseada. [Guía de comunicación](https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-devguide-c2d-guidance).

### 7.2 Movimiento y alarma

1. La solicitud de armar/desarmar llega a Seguridad, que verifica permiso y pide el cambio a Home API. La app muestra el resultado efectivo confirmado por la Pi.
2. El PIR genera `MotionDetected` con hora, habitación y modo de seguridad efectivo en ese instante.
3. Home Functions valida el origen de IoT Hub, guarda la detección y la publica mediante su outbox a Service Bus.
4. Security Functions crea el incidente si corresponde. Puede solicitar una captura mediante Home API y analizarla con Vision si el usuario lo habilitó.
5. Seguridad publica `SecurityIncidentCreated`. Notificaciones lo consume y envía correo si está habilitado; el incidente existe aunque el envío o el análisis fallen.

SignalR actualiza la app conectada. El correo es el canal externo de la primera versión cuando la app está cerrada; las notificaciones push del sistema operativo serían una ampliación.

### 7.3 Acceso facial

**Registro:** Seguridad administra las personas autorizadas, imágenes necesarias y su referencia en Face API. Los permisos y revocaciones viven en SecurityDb; la persona puede no ser usuaria de la app. Permitir eliminar el registro facial y las imágenes conservadas.

**Intento:**

1. Con acceso facial habilitado, la Pi detecta localmente la presencia de un rostro y obtiene la captura. Esa detección no identifica a la persona.
2. Sube la imagen a Blob con una autorización específica y publica el intento con `attemptId`, referencia de archivo y vencimiento.
3. Home valida la identidad real del dispositivo y la relación con la captura; emite `AccessRequested` a Service Bus. Security Functions consume los intentos en una suscripción exclusiva, separada del análisis general de imágenes.
4. Seguridad comprueba que el intento siga vigente, consulta Face API y verifica el permiso actual de la persona identificada.
5. Si autoriza, llama inmediatamente al endpoint interno de apertura de Home API. Incluye `commandId`, `attemptId`, `expiresAtUtc` y duración. Home solo acepta este tipo de orden desde Seguridad.
6. Home invoca el método directo `OpenDoor` en IoT Hub. La Pi rechaza órdenes vencidas o repetidas y acciona una única vez.
7. El resultado se registra y llega a la app. Un timeout significa ejecución desconocida hasta reconciliarla, sin repetir automáticamente la apertura.

Un mensaje retrasado puede incorporarse al historial, pero no abre la puerta. La ruta manual también pasa por Seguridad. El asistente no tiene permiso de apertura. La identificación facial no implica detección de vida; esa capacidad se evalúa por separado antes de ampliar el prototipo a una cerradura real.

### 7.3.1 Acceso por huella

El lector de huellas se añade por decisión del usuario; no figura entre los sensores exigidos para la casa en la lista original. La Pi recibe un identificador de coincidencia del módulo, genera un intento con vencimiento y espera una autorización remota antes de abrir. El agente no guarda imágenes de huellas. Sin conexión o sin autorización vigente, no acciona la puerta. El registro y la revocación de plantillas deben ajustarse al módulo físico elegido.

### 7.4 Capturas y Azure Vision

La app solicita una captura o habilita evidencias automáticas. Seguridad crea la solicitud y Home pide la captura a la Pi. El mecanismo de carga de IoT Hub autoriza un archivo en Blob por tiempo limitado. Al terminar se publica la referencia verificada; Seguridad guarda los metadatos en su base.

El usuario puede pulsar **Analizar imagen**. Security Functions ejecuta el trabajo con Vision y asocia el resultado a la captura. Las imágenes se descargan después de validar permisos. No se publica el contenedor ni se entregan claves maestras a la app o la Pi. [Carga de archivos de IoT Hub](https://learn.microsoft.com/en-us/azure/iot-hub/iot-hub-devguide-file-upload).

### 7.5 Video en vivo

La solución requiere un componente adicional a la lista inicial: **una VM Linux de Azure con coturn**, para retransmitir video WebRTC entre redes.

1. La app solicita a Security API una sesión para una cámara autorizada.
2. Seguridad emite sesión y credenciales temporales y solicita el inicio mediante Home API. La Pi obtiene un token limitado a la señalización de esa sesión después de autenticar su identidad de dispositivo.
3. App y Pi intercambian ofertas/respuestas y candidatos WebRTC a través del hub de Seguridad. Cada mensaje verifica la pertenencia a esa sesión.
4. Con política de retransmisión TURN, el video pasa cifrado por la VM de Azure. IoT Hub y Service Bus no transportan el video.
5. Al salir, revocar o vencer la sesión, se ordena detenerla. La Pi aplica además un tiempo máximo local: el vencimiento de un token por sí solo no corta una conexión WebRTC ya establecida.

La VM necesita IP pública, autenticación temporal, puertos TURN y rango de retransmisión configurados. Se propone comenzar con una sesión de visualización simultánea para limitar consumo. Validar emisor en la Pi, receptor en Expo y red externa antes de cerrar esta decisión. [TURN en WebRTC](https://webrtc.org/getting-started/turn-server).

### 7.6 Asistente y mapa

**Asistente:** la API de Asistente valida el usuario, solicita a Casa y Seguridad datos autorizados y fechados, y llama al modelo de Foundry. El contexto es acotado y usa endpoints de lectura. Los textos de usuario y los eventos se tratan como datos; no autorizan operaciones ni SQL libre. Sin datos recientes se informa su antigüedad.

**Mapa:** Home conserva las coordenadas de la casa. Se propone una página HTTPS con Azure Maps Web SDK en WebView, con autorización temporal y sin clave maestra en el móvil. La ubicación del celular es voluntaria y no abre puertas ni desactiva la seguridad automáticamente.

**Activación de servicios:** la app incluirá Guardar captura, Analizar imagen, Ver ubicación y Enviar correo de prueba; además de preferencias para automatizar capturas, análisis y avisos. Se registra quién habilitó cada opción. Confirmar con el profesor si habilitar automatizaciones satisface la activación por usuario indicada en la rúbrica.

## 8. Datos, mensajes y consistencia

| Propietario | Entidades principales |
|---|---|
| Identidad | User, HouseMembership, Session, IdentityAudit. |
| Casa | House, Room, Device, Sensor, Telemetry, AppliedConfiguration, DeviceCommand, Inbox, Outbox. |
| Seguridad | AuthorizedPerson, AccessPermission, AccessAttempt, SecurityPolicy, SecurityIncident, Capture, VideoSession, Inbox, Outbox. |
| Notificaciones | NotificationPreference, VerifiedRecipient, NotificationJob, DeliveryAttempt, Inbox, Outbox. |

IDs compartidos por contrato no son claves foráneas entre bases. Referencias a datos ajenos se verifican por API o se mantienen como proyecciones mediante eventos. No hacer joins entre bases de microservicios. Cada uno ejecuta sus migraciones y aplica retención a su información.

`commandId` evita repetir órdenes; `eventId` deduplica eventos; `correlationId` une la solicitud móvil, el intento facial y sus resultados. Toda hora de intercambio va en UTC; la app muestra la hora local. Los mensajes y endpoints se detallan en [Contratos iniciales](contratos.md).

Reglas de entrega:

- Tratar mensajes como entrega al menos una vez: guardar deduplicación y efecto de negocio en la misma transacción local.
- Publicar desde outbox con reintentos. Usar DLQ de Service Bus y registrar motivo al agotar intentos.
- Registrar el orden o versión aplicada para no reemplazar el estado reciente con uno viejo.
- Los avisos por correo pueden duplicarse ante una respuesta ambigua del proveedor; no se promete exactamente una vez.
- La apertura viaja como invocación inmediata con vencimiento y validación local, no como un trabajo que se reintenta indefinidamente en una cola.

## 9. Seguridad y desconexiones

Identidad usa ASP.NET Core Identity para contraseñas con hash y expide tokens breves y renovación rotativa. Cada API valida emisor, audiencia, expiración y permiso sobre la casa. Las operaciones sensibles comprueban autorización vigente. Se publica la clave pública de firma y la clave privada permanece protegida.

La Pi tiene identidad propia en IoT Hub. Para HTTP de dispositivo y señalización se propone certificado registrado y un token de sesión específico, emitido tras validarlo; no reutilizar un token con audiencia IoT Hub como token de una API. Las llamadas entre servicios usan identidades administradas y validación del destinatario y del permiso concedido. Estos esquemas se configuran explícitamente por endpoint.

Key Vault conserva los secretos restantes. Los permisos de SQL, Blob y mensajería se asignan a la identidad del servicio propietario. Los contenedores son privados. Las trazas tienen correlación, pero no fotos, credenciales ni tokens.

| Fallo | Comportamiento esperado |
|---|---|
| Pi sin internet | Iluminación automática y detección según la última configuración aplicada; cola local acotada. |
| Intento facial sin conectividad o Face API caído | No se concede acceso automático. El intento no abre al reconectarse. |
| Servicio de correo caído | El incidente queda registrado; trabajo pendiente con reintentos limitados. |
| Vision caído | Se conserva captura y evento; análisis fallido o pendiente. |
| SignalR desconectado | Recuperación por REST al reconectar, sin asumir que se recibieron todas las notificaciones. |
| Service Bus retrasado | Historial y proyecciones pueden retrasarse; los intentos faciales vencen antes de producir una orden. |
| Gateway/Identidad no disponible | No se aceptan nuevas operaciones remotas que requieran validación; las reglas locales siguen funcionando. |
| Video no disponible | Pantalla con error claro; capturas independientes si su flujo funciona. |

La cola local conserva hora de ocurrencia y hora de recepción. Eventos antiguos se registran como históricos. La capacidad local es limitada: se define retención y prioridad de incidentes sobre resúmenes periódicos.

## 10. Servicios de Azure y despliegue

| Recurso | Uso definido |
|---|---|
| App Service | Cuatro aplicaciones independientes: Identity, Home, Security y Assistant. Pueden compartir un plan inicialmente sin compartir despliegue ni base. |
| Azure Functions | Tres Function Apps: Home, Security y Notifications, con configuración y permisos propios. |
| API Management | Entrada común y rutas de las APIs. **Nuevo respecto al PDF inicial.** |
| Service Bus Standard | Topics y suscripciones por consumidor para eventos de negocio. **Nuevo respecto al PDF inicial.** |
| IoT Hub | Identidad de Pi, telemetría, métodos directos y device twins. Elegir modalidad compatible con esas funciones y cuotas reales. |
| SignalR Service | Hubs de estado y señalización, modo Default. |
| Azure SQL | Un servidor lógico y bases privadas IdentityDb, HomeDb, SecurityDb y NotificationsDb. |
| Blob Storage | Evidencias privadas. Functions requiere además almacenamiento para su ejecución y checkpoints, con accesos separados. |
| Face API | Registro facial e identificación/verificación para el acceso. |
| Computer Vision | Análisis de capturas habilitado por usuario. |
| Microsoft Foundry / Azure OpenAI | Despliegue del modelo para el asistente de texto. |
| Communication Services + Email Communication Services | Correo y dominio de envío conectado. |
| Azure Maps | Ubicación configurada de la casa y vista de mapa. |
| Key Vault | Claves y secretos del sistema. |
| Azure Monitor / Application Insights | Diagnóstico de APIs, Functions y dependencias. |
| VM Linux con coturn | Retransmisión de video remoto. **Adición para resolver el video en vivo.** Incluye red, IP, disco y reglas de acceso. |

Se propone Bicep y pipelines de GitHub Actions por servicio. Los contratos OpenAPI y eventos tienen versiones. La app se compila para el teléfono; la Pi se instala como servicio del SO. Los parámetros de entorno, credenciales y certificados quedan fuera del repositorio.

No se fijan precios ni tamaños sin revisar región, cuotas y consumo de la suscripción. Los microservicios multiplican despliegues y bases: medir el conjunto antes de aprovisionarlo. App Service compartido puede reducir infraestructura inicial, manteniendo aplicaciones independientes. Las sesiones de video deben limitarse porque consumen tráfico de la VM.

Vision anuncia retiro de Image Analysis 4.0 el 25 de septiembre de 2028; para este proyecto académico se conserva el adaptador `IImageAnalysisService`, sujeto a disponibilidad. Face API se incluye conforme al acceso que reporta el usuario. Se validarán Identify/Verify y el modelo elegido en Foundry durante la prueba inicial. [Vision](https://learn.microsoft.com/en-us/azure/ai-services/computer-vision/overview-image-analysis), [Face API](https://learn.microsoft.com/en-us/azure/foundry/responsible-ai/computer-vision/limited-access-identity).

## 11. Organización del repositorio

```text
integrador/
  apps/mobile/                         React Native + Expo + TypeScript
    app/                               rutas y pantallas
    src/features/                      funcionalidades
    src/components/                    componentes compartidos
    src/services/                      clientes API, sesión y SignalR
  services/
    identity/{Api,Application,Domain,Infrastructure}/
    home/{Api,Functions,Application,Domain,Infrastructure}/
    security/{Api,Functions,Application,Domain,Infrastructure}/
    notifications/{Functions,Application,Domain,Infrastructure}/
    assistant/{Api,Application,Infrastructure}/
  device/raspberry-agent/               agente Python y adaptadores simulados/físicos
  contracts/                           OpenAPI y esquemas de eventos
  infra/                               Bicep, parámetros y configuración TURN
  docs/                                arquitectura, conexiones y evidencias
```

Esta es la estructura objetivo. Cada servicio tiene su proyecto, base, configuración y pipeline. Las dependencias de hardware quedan dentro de `device`, no en las APIs.

## 12. Orden de implementación y criterios de cierre

1. **Viabilidad:** Face Identify/Verify, cámara con capturas y WebRTC Pi/Expo entre dos redes, y cuotas de Azure. Fijar modelo de Pi y versiones compatibles.
2. **Base:** contratos, Identidad, API Management y app con sesión y tablero simulado.
3. **Primer recorrido real:** app → Home API → IoT Hub → luz de la maqueta → confirmación en la app.
4. **Eventos:** Home Functions, Service Bus, bases privadas, reconexión y deduplicación.
5. **Seguridad:** armar/desarmar, movimiento, historial, Blob y permisos de acceso.
6. **Acceso facial:** registro, identificación, autorización y apertura con vencimiento y deduplicación.
7. **Integración:** correo, Vision, Maps, SignalR y video autenticado. Validar los botones de activación exigidos.
8. **Asistente y entrega:** consultas de texto, registros de contribuciones, diagramas de conexión, resultados y reporte IEEE.

Criterios para comprobar durante la implementación: rostro permitido/desconocido/revocado; orden repetida o vencida; movimiento con seguridad activada/desactivada; fallo de internet y recuperación; acceso de un usuario a otra casa; desconexión y cierre de video; fallo de IA sin pérdida del incidente; eventos duplicados; correo sin bloqueo de la apertura; y evidencia de aportación de cada integrante.

Estas verificaciones son criterios futuros; no se han ejecutado contra un sistema construido. No hay aprovisionamiento de Azure ni instalación de dependencias en esta fase de arquitectura.
