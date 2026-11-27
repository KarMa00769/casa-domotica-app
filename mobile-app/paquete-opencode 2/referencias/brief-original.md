# Documento único para diseñar los mockups de la app móvil

**Proyecto:** Casa domótica con acceso facial  
**Fecha de contexto:** 23 de octubre de 2026  
**Propósito de este documento:** entregar a la persona responsable de los mockups todo el contexto funcional y las decisiones de diseño necesarias para completar el trabajo sin consultar otros archivos. Los mockups representan la experiencia esperada; no implican que las funciones ya estén implementadas.

> **Cómo usarlo:** las decisiones marcadas como *propuesta para mockups* se deben dibujar tal como aparecen aquí. No hace falta detener el diseño para pedir confirmación. Deben quedar señaladas como supuestos para la revisión previa a programación.

## 1. Resumen del proyecto

El equipo construirá una maqueta de casa inteligente controlada por una Raspberry Pi 4. La maqueta tendrá, como base, **una zona de iluminación, una habitación vigilada y una entrada**. La Pi leerá un sensor de luz, un sensor de movimiento PIR, una cámara y un lector de huellas; controlará una luz, un indicador de alarma y un mecanismo de apertura de puerta.

La app permitirá a una persona con cuenta consultar el estado de la casa, controlar luces y seguridad, administrar accesos, ver la cámara y revisar eventos. Un backend en .NET y servicios de Azure conectarán la app con la Raspberry. La primera entrega móvil se plantea para **Android**, con **React Native, Expo y TypeScript**.

El reconocimiento facial es parte central del proyecto integrador. El acceso por huella se añadió después como función complementaria. Una persona autorizada para entrar por rostro o huella **no necesariamente tiene una cuenta de la app**.

### Qué existe hoy y qué se está diseñando

Hay arquitectura y contratos documentados, una simulación Wokwi, una Raspberry virtual QEMU y recursos Azure creados. **Todavía no existe una app, backend y agente de Raspberry funcionando juntos de extremo a extremo.** QEMU emula una Pi 3 para probar Linux y procesos; no valida sensores, GPIO ni cámara de la Pi 4 física. El diseño debe mostrar el producto final esperado y también sus estados de desconexión o función no disponible. No usar capturas de software como si ya existiera.

### Hardware de la primera maqueta y su efecto en la app

| Componente | Dato o control que verá la persona | Límite que debe respetar el mockup |
|---|---|---|
| Sensor de luminosidad | Nivel de luz ambiental en Sala. | Valor y unidad exactos se calibrarán con el sensor final. |
| LED/luz de Sala | Encendida/apagada; modo automático/manual. | Una orden solicitada puede tardar o fallar. |
| Sensor PIR | Movimiento en Sala. | Solo se crea alarma si la seguridad efectiva estaba armada. |
| Cámara oficial Raspberry Pi | Video, captura y acceso facial. | La vista de video es obligatoria, aunque el transporte remoto siga pendiente. |
| Lector de huellas físico | Intentos de acceso por huella. | El teléfono no lee la huella; el módulo está en la casa. |
| Servo o mecanismo de puerta | Resultado de una apertura autorizada. | Sin contacto magnético no se conoce la posición física de la puerta. |
| Contacto magnético | Estado abierta/cerrada si se instala. | Es opcional; no mostrarlo como dato disponible por defecto. |

### Requisitos de las rúbricas, incorporados aquí

La sección **Casa Domótica con Acceso Facial** de la rúbrica del proyecto integrador exige: acceso mediante cámara y reconocimiento facial para personas autorizadas; luz interior ajustada según la luz ambiental; detección de movimiento cuando la casa está “con seguro”; y una app con login, control de sistemas, encendido y apagado manual de luces, desactivación de seguridad, concesión de accesos, **visualización de cámaras**, alertas por movimiento e información/estado de la casa. La galería de capturas no reemplaza la vista de cámara.

La rúbrica de **Inteligencia de Negocio** distribuye 100 puntos así: app configurada, compilable y funcional **20**; backend .NET ordenado **10**; proyecto desplegado en Azure **15**; comunicación app ↔ backend ↔ sistema embebido **20**; evidencia GitHub por integrante **5**; **Blob Services, Azure Maps, Azure Vision y Azure Email Service**, con utilidad justificada y **activados por el usuario**, **20**; presentación del equipo **10**. Para el diseño esto obliga a mostrar controles claros para **tomar/guardar captura**, **analizar imagen**, **ver ubicación** y **enviar correo de prueba**, además de preferencias para activación automática.

El primer recorrido que el equipo quiere demostrar funcionando es: **cambiar una luz desde la app → confirmar en la Pi el estado aplicado → reflejar esa confirmación en la app**. Después se demostrará alarma por movimiento y acceso autorizado.

## 2. Qué experiencia debe comunicar el diseño

La app debe permitir responder rápidamente:

1. ¿La casa y la Raspberry están conectadas? ¿Cuándo se actualizó el estado por última vez?
2. ¿Las luces están encendidas y en modo automático o manual?
3. ¿La seguridad está armada? ¿Hubo movimiento o un incidente?
4. ¿Quién puede entrar y qué ocurrió en los últimos intentos de acceso?
5. ¿Se puede ver la cámara o consultar una captura?

**Regla de interfaz esencial:** tocar un control significa que se **solicitó** una acción; no significa que la Raspberry ya la ejecutó. Mostrar de forma distinta `solicitando`, `pendiente de confirmación`, `confirmado`, `rechazado`, `fallido` y `estado desconocido`. Indicar siempre la hora del último estado recibido. Una orden de puerta con resultado desconocido no debe ofrecer un reintento automático.

## 3. Personas y permisos

Se proponen dos roles para orientar los mockups; el detalle de permisos aún debe cerrarse con el equipo:

| Rol | Necesidad principal | Acciones que conviene representar |
|---|---|---|
| Administrador | Configurar la casa y los accesos. | Gestionar personas autorizadas, preferencias, avisos y miembros; consultar y controlar la casa. |
| Residente | Usar y vigilar la casa. | Consultar estado, controlar funciones permitidas, ver cámara e historial. |

No diseñar el registro facial como si fuera lo mismo que crear una cuenta de usuario. Las acciones sensibles, como desarmar seguridad, revocar un acceso o abrir manualmente la puerta, deben tener una confirmación clara y mostrar el resultado real.

## 4. Alcance recomendado de los mockups

### Primera ronda: recorrido principal

Estas pantallas permiten validar la navegación y el primer recorrido funcional de la app:

| Pantalla | Contenido mínimo | Acciones |
|---|---|---|
| Inicio de sesión | Identidad de la app, correo/contraseña, acceso y error de autenticación. | Iniciar sesión. |
| Inicio / tablero | Casa seleccionada, conexión de la Pi, hora de actualización, resumen de luz, seguridad, cámara y eventos recientes. | Entrar a cada función. |
| Iluminación | Zona, luz ambiental, estado aplicado de la luz, modo automático/manual. | Encender/apagar en manual; cambiar modo. |
| Seguridad | Estado armado/desarmado, habitación vigilada, último movimiento e incidentes recientes. | Solicitar armar/desarmar; ver incidentes. |
| Historial | Línea de tiempo con movimientos, accesos y órdenes; fecha, tipo y resultado. | Filtrar y abrir detalle. |

**Flujo prioritario para prototipar:** desde el tablero, cambiar la luz y mostrar `solicitado → pendiente → confirmado por la Pi`. Incluir también una variante de dispositivo desconectado o confirmación no recibida.

### Segunda ronda: acceso, cámara y servicios requeridos

| Pantalla | Contenido mínimo | Acciones |
|---|---|---|
| Personas autorizadas | Lista de personas, método de acceso, permiso vigente/revocado y fecha relevante. | Registrar, ver detalle y revocar. Representar el registro de rostro como flujo por definir. |
| Accesos | Intentos faciales o por huella con hora y resultado: autorizado, denegado, vencido o desconocido. | Ver detalle; apertura manual autorizada si el rol lo permite. |
| Cámara | Vista de video, estado de conexión, control para terminar sesión y acceso a capturas. | Iniciar/cerrar visualización; solicitar captura. |
| Capturas | Imagen privada, hora, origen y estado del análisis. | Guardar/solicitar captura; **Analizar imagen** con Azure Vision. |
| Mapa | Ubicación configurada de la casa y explicación del uso de ubicación del teléfono. | **Ver ubicación** mediante Azure Maps. |
| Avisos y preferencias | Preferencias de capturas, análisis y correos; destino de correo y estado del envío. | Activar funciones; **Enviar correo de prueba**. |
| Asistente | Consulta por texto sobre estado e historial, con fecha de los datos utilizados. | Hacer preguntas de lectura; mostrar falta de datos recientes. |

La rúbrica del proyecto pide que la app permita **visualizar cámaras**. Diseñar la vista de video aunque su implementación técnica siga pendiente. Las capturas no sustituyen esa pantalla. También pide evidenciar el uso de Blob, Maps, Vision y Email con acciones iniciadas o activadas por el usuario; por eso los controles respectivos deben ser fáciles de encontrar.

### Instrucciones completas por pantalla

**Inicio de sesión.** Usar correo, contraseña, botón “Iniciar sesión”, indicador de carga y error de credenciales. No agregar login social ni registro público porque no están decididos. Tras entrar, abrir directamente **Casa de prueba**; la maqueta inicial tiene una sola casa.

**Tablero.** En el primer vistazo deben verse casa actual, Pi conectada/desconectada, hora de último reporte, luz de Sala, seguridad armada/desarmada, cámara y evento reciente. Ofrecer accesos directos a Luces, Seguridad y Cámara. Que el teléfono tenga internet no implica que la Pi esté conectada: son estados distintos.

**Iluminación.** Mostrar lectura ambiental, estado **realmente aplicado** de la luz y modo Automático/Manual. En Automático explicar “La luz se ajusta según la iluminación ambiental”. En Manual permitir Encender/Apagar. Si el sensor falla, mostrar “Lectura de luz no disponible” sin borrar el último estado confirmado de la lámpara. Un cambio de modo también espera confirmación.

**Seguridad e incidentes.** Mostrar modo efectivo, última confirmación, habitación vigilada y último movimiento. Armar o desarmar requiere confirmación de la persona y luego de la Pi. En detalle de incidente incluir hora, habitación, modo efectivo en el momento de la detección, captura si existe, resultado de Vision si fue activado y estado del correo si correspondía. El incidente persiste aunque fallen captura, análisis o correo.

**Personas autorizadas.** Separar esta lista de los usuarios que inician sesión. Para el mockup, el alta tendrá tres pasos: datos de la persona → método y vigencia → revisión y confirmación. Rostro requiere imágenes de registro; huella se registra en el lector físico de la casa. Mostrar permiso vigente o revocado y una acción de revocación con confirmación. Nunca representar una huella capturada por el teléfono.

**Accesos y puerta.** Un intento debe mostrar puerta, fecha, método, persona identificada si aplica y resultado. Distinguir “rostro detectado” de “identidad identificada” y de “permiso vigente”: el primero no concede acceso. Si se dibuja apertura manual, colocarla en el detalle de Puerta principal, limitada por rol y con confirmación. Sin contacto magnético, el resultado correcto es “Mecanismo de apertura activado”, no “Puerta físicamente abierta”.

**Cámara.** Dibujar “Conectando”, “En vivo”, “Video no disponible” y “Sesión terminada”; incluir cerrar sesión. En el mockup se puede usar una imagen neutra para representar video, rotulada como ilustrativa. La propuesta inicial permite una sesión simultánea. Si falla el video, las capturas pueden seguir disponibles como flujo independiente.

**Capturas y Vision.** Botón visible “Tomar y guardar captura”, estados pendiente/disponible/fallida y galería privada. En el detalle, botón “Analizar imagen” con estados pendiente/completado/fallido. Vision analiza contenido de una captura; **no es el mismo flujo que Face API para autorizar una puerta**. Si el análisis falla, la captura continúa disponible. Una captura no debe quedar pública.

**Actividad.** Línea de tiempo para luz, seguridad, movimientos, incidentes, intentos de acceso, aperturas y capturas. Filtros por tipo, fecha y resultado. Mostrar hora de ocurrencia y, si llegó retrasado por desconexión, indicar que se recibió después.

**Mapa.** Acción visible “Ver ubicación” y pin de Casa de prueba con ubicación ficticia. Mostrar ubicación del teléfono solo si el usuario concede permiso. No usar geolocalización para abrir puertas o desarmar seguridad automáticamente.

**Avisos y preferencias.** Interruptores para capturas automáticas, análisis automático y avisos por correo; explicar qué evento dispara cada función. Mostrar correo verificado y botón “Enviar correo de prueba” con resultado. Los avisos por correo son el canal externo planeado para la primera versión cuando la app está cerrada; las notificaciones push son una ampliación, no una función comprometida.

**Asistente.** Chat de texto para consultar estado e historial, con hora de los datos usados. Si están desactualizados, decirlo. El asistente nunca ofrece abrir puertas ni desarmar seguridad.

**Configuración.** Perfil, rol, nombre de casa, miembros para administrador, preferencias y cerrar sesión. No mostrar secretos, identificadores técnicos o ajustes GPIO.

## 5. Recorridos que deben verse en el prototipo

1. **Control de luz:** entrar → ver estado y hora → solicitar cambio → esperar → ver estado aplicado. Si falla, explicar que la luz puede conservar el estado anterior.
2. **Alarma:** armar seguridad → recibir confirmación → ver movimiento detectado e incidente → consultar detalle. Mostrar que un movimiento con seguridad desarmada no se presenta como alarma.
3. **Acceso de una persona:** consultar personas autorizadas → registrar o revocar permiso → ver intento facial o por huella y su resultado. El reconocimiento y la decisión de acceso suceden fuera de la app; la app los supervisa.
4. **Cámara y evidencia:** abrir video → solicitar captura → ver captura privada → pedir análisis con Vision → ver resultado o error del análisis. Un fallo de Vision no debe borrar la captura.
5. **Avisos:** activar correo → enviar correo de prueba → ver resultado del envío. Un fallo del correo no elimina el incidente.
6. **Mapa:** desde Inicio o Más → Ver ubicación → mapa con pin de Casa de prueba → volver. La acción debe ser explícita para evidenciar que el usuario activa Maps.

El prototipo clicable debe incluir, además del resultado exitoso, al menos una variante fallida o de desconexión para luz, cámara y correo.

## 6. Estados y casos que deben tener variante visual

Diseñar al menos variantes compactas para:

- Cargando, vacío y error recuperable.
- Raspberry conectada, desconectada y estado antiguo; mostrar la hora de la última actualización.
- Orden solicitada, pendiente, ejecutada, rechazada, fallida y resultado desconocido.
- Seguridad armada, desarmada y cambio pendiente.
- Cámara disponible, conectando, sin video y sesión terminada.
- Captura pendiente, disponible y análisis pendiente/fallido/completado.
- Acceso autorizado, denegado, vencido y persona revocada.
- Usuario sin permiso para una acción.

Usar texto además de color para comunicar estados. Para una orden desconocida, el texto puede decir: **“No pudimos confirmar si se ejecutó. Consulta el estado antes de intentar otra acción.”** Para apertura de puerta, evitar un botón de reintento directo.

| Situación | Texto sugerido para el mockup |
|---|---|
| Pi desconectada | “La casa no responde. Último estado recibido hoy a las 18:40.” |
| Luz pendiente | “Enviamos la orden. Esperando confirmación de la casa.” |
| Luz confirmada | “Luz de Sala encendida. Confirmado a las 18:42.” |
| Seguridad pendiente | “Estamos confirmando el cambio de seguridad.” |
| Movimiento con alarma | “Movimiento detectado en Sala mientras la seguridad estaba armada.” |
| Acceso denegado | “Acceso no concedido. No se activó la puerta.” |
| Cámara fallida | “No se pudo iniciar el video.” |
| Vision falló | “La captura se guardó, pero el análisis no terminó.” |
| Correo falló | “El incidente se registró, pero no se pudo enviar el correo.” |
| Sin permiso | “Tu cuenta no tiene permiso para esta acción.” |

**Semántica de órdenes:** `solicitada/pendiente` significa que el servidor recibió la petición, no que actuó el dispositivo. `ejecutada` es confirmación de la Pi; `rechazada` indica que no se autorizó o no era válida; `vencida` ya no debe ejecutarse; `fallida` no se completó; `desconocida` carece de confirmación fiable. La app nunca debe presentar la intención como ejecución.

## 7. Contenido de ejemplo para los mockups

Usar datos ficticios y consistentes entre pantallas:

| Dato | Ejemplo ilustrativo |
|---|---|
| Casa | Casa de prueba |
| Zona de luz | Sala |
| Habitación vigilada | Sala |
| Acceso | Puerta principal |
| Cámara | Cámara de entrada |
| Estado de luz | Encendida · modo automático |
| Seguridad | Armada |
| Último evento | Movimiento en sala · 18:42 |
| Persona autorizada | Alex Rivera · acceso vigente |
| Usuario administrador | Sam Torres |
| Usuario residente | Dani Cruz |
| Luz ambiental | 38 %; dato ilustrativo, cambiar unidad si el sensor final lo exige |
| Correo de muestra | avisos@example.com; ficticio |

Mostrar fechas y horas en formato local entendible. Evitar fotografías reales de personas, credenciales, direcciones particulares y datos biométricos reales en los mockups.

## 8. Orientación y decisiones visuales para comenzar

**Propuesta para mockups:** nombre visible **Casa Domótica**; marco Android base **360 × 800 dp**, comprobado también en 393 × 852 dp; interfaz clara con fondo marfil muy suave, azul oscuro para estructura, turquesa para acciones normales, ámbar para pendientes y rojo para incidentes. Usar una tipografía sans serif del sistema, áreas táctiles cómodas y una escala aproximada de 24/20/16/14 dp para título, subtítulo, texto y ayudas. El color debe acompañarse siempre de texto o icono. Esta dirección visual puede revisarse después, pero permite terminar el trabajo sin esperar marca o paleta oficial.

**Propuesta de navegación:** barra inferior con **Inicio, Luces, Seguridad, Cámara y Actividad**. Mapa, Personas, Avisos, Asistente y Configuración entran por una sección secundaria “Más” o desde accesos contextuales. Todas las funciones exigidas deben encontrarse en dos o tres acciones como máximo desde Inicio.

- Usar componentes reutilizables para tarjetas de estado, eventos, controles, confirmaciones y mensajes de conexión.
- Diseñar primero para un teléfono Android común; contemplar tamaños de pantalla distintos, áreas táctiles cómodas, contraste suficiente y etiquetas legibles.
- Mantener visibles las consecuencias de cada control. Por ejemplo, distinguir “Modo automático” de “Encender ahora” y explicar cuándo el sensor controla la luz.
- La identidad visual anterior es provisional; entregar los colores y componentes como una propuesta revisable.
- Evitar mostrar servicios de Azure como detalles técnicos en la navegación principal. La persona usuaria debe ver acciones y resultados comprensibles.

## 9. Entregables esperados del diseño

1. Mapa de navegación y flujo del primer recorrido de luz.
2. Mockups de las pantallas de la primera ronda, con estados normales y de error importantes.
3. Mockups de la segunda ronda que cubran acceso, cámara, capturas, mapa, avisos y asistente.
4. Un prototipo clicable con los seis recorridos de la sección 5 y sus variantes de fallo indicadas.
5. Una página breve de componentes, colores, tipografía, espaciado y accesibilidad.
6. Una lista corta de supuestos del mockup para que el equipo los valide antes de programar; no detener el diseño por esos supuestos.

La herramienta de diseño puede ser Figma u otra que permita revisar pantallas y compartir el prototipo; todavía no hay una herramienta obligatoria acordada.

## 10. Supuestos ya resueltos para el mockup

| Punto aún abierto en la implementación | Qué debe hacer el diseñador ahora |
|---|---|
| Marca y logotipo | Usar “Casa Domótica” y un icono simple de casa. Identificarlo como provisional en la entrega. |
| Permisos exactos | Diseñar la vista completa para administrador y una variante residente con controles de configuración y revocación restringidos. |
| Número final de dispositivos | Usar una casa, Sala como zona y habitación, Puerta principal y Cámara de entrada. Los componentes deben poder repetirse para más zonas. |
| Alta facial | Dibujar datos → imágenes de registro → vigencia y revisión. Indicar que el registro depende de la habilitación de Face API. |
| Alta por huella | Dibujar indicación de registro en el lector físico y estado pendiente/completado. No usar el sensor del teléfono. |
| Video remoto | Diseñar la pantalla completa y los estados de conexión. El transporte técnico no cambia la estructura de la interfaz. |
| Activación de servicios de Azure | Mostrar botones manuales y preferencias de automatización. Así se ve una acción iniciada por el usuario. |
| Sensor físico de puerta | No mostrar abierta/cerrada como medición física; mostrar resultado del mecanismo. Agregar ese dato solo si el equipo instala contacto magnético. |

## 11. Contexto técnico ya integrado: por qué aparecen estos estados

Esta sección da el conocimiento de arquitectura que afecta el diseño. **No convertir sus nombres técnicos en etiquetas principales de la app.**

### Responsabilidades del sistema

- **App móvil:** inicia sesión, presenta datos autorizados, solicita acciones y muestra resultados. Consulta HTTPS; recibe cambios en tiempo real; al reconectar vuelve a consultar para recuperar lo que pudo perder.
- **Identidad:** cuentas, sesiones, pertenencia a la casa y roles. Una persona autorizada para acceso facial no necesita cuenta de app.
- **Casa/Home:** telemetría, zonas, luces, comandos, estado aplicado y ubicación de la casa.
- **Seguridad:** armado, incidentes, personas autorizadas, intentos de acceso, capturas, análisis, cámara y apertura autorizada.
- **Notificaciones:** preferencias, correo de prueba y avisos por incidente.
- **Asistente:** responde preguntas sobre información autorizada y fechada; solo lectura.
- **Raspberry Pi:** un agente Python 3 lee luminosidad, PIR y huella, usa la cámara y controla luz/puerta. Debe continuar la luz automática localmente con la última configuración si se cae internet.
- **Azure:** IoT Hub lleva mensajes entre Pi y backend; Blob conserva capturas privadas; Face API se planea para identificar/verificar rostro; Vision analiza capturas a petición; Maps muestra ubicación; Email envía avisos. SQL guarda datos de servicios y SignalR entrega actualizaciones a la app.

Las APIs .NET y Functions están diseñadas como servicios separados. Los recursos cloud creados **no equivalen a funciones implementadas**. Service Bus Standard para eventos y la infraestructura de retransmisión de video aún están pendientes. La autorización de **Face Identify/Verify** debe comprobarse. Estos hechos no eliminan funciones del mockup; explican las variantes “no disponible” y las decisiones provisionales.

### Flujo de luz

La app solicita cambiar modo o luz → Home autoriza y crea una orden → IoT Hub la entrega → la Pi aplica el cambio → la Pi devuelve resultado → Home registra y comunica la confirmación → la app muestra el estado aplicado. **Aceptar una petición no confirma que la luz cambió.** En modo automático, la Pi usa la lectura ambiental y dos umbrales para evitar parpadeo. En modo manual conserva el valor ordenado.

### Flujo de alarma

La app solicita armar/desarmar → la Pi aplica y confirma modo → el PIR detecta movimiento → se registra habitación, hora y modo efectivo en ese instante → Seguridad crea incidente si estaba armado. Captura, Vision y correo pueden ocurrir después; un fallo suyo no borra el incidente. Con la app cerrada, el canal externo inicial planeado es correo.

### Flujo de rostro y huella

La Pi captura un rostro o recibe una coincidencia del lector físico → crea un intento con vencimiento → para rostro sube una captura a Blob privado → Seguridad identifica y comprueba que el permiso siga vigente → si autoriza, Home envía una orden de apertura con caducidad → la Pi rechaza órdenes vencidas o repetidas, acciona una vez y reporta. Sin conexión o autorización confiable, **no abre por biometría**. La Pi no guarda imágenes de huellas. El botón de “rostro autorizado” del prototipo Wokwi solo simula la autorización; no representa el proceso real.

### Video y capturas

El video planeado usa una sesión autorizada y WebRTC; la solución de retransmisión entre redes todavía debe validarse. La app debe poder iniciar y cerrar la sesión, y mostrar un fallo claro si el video no está disponible. La captura es un flujo aparte: se solicita a la Pi, se almacena privadamente y puede analizarse con Vision por decisión del usuario. La app solo muestra imágenes a quien tenga permiso.

### Contratos y términos de estado que afectan la UX

Cada orden tiene un identificador y estados internos `pending`, `executed`, `rejected`, `expired`, `failed` y `unknown`. Para la persona usuaria se traducen a pendiente, ejecutada, rechazada, vencida, fallida y resultado desconocido. Una respuesta inicial de la API puede significar **solicitud aceptada**, todavía sin ejecución. Si una respuesta de apertura se pierde, el sistema no envía otra apertura automáticamente. Los datos de eventos incluyen fecha de ocurrencia; pueden recibirse después de una desconexión. La app muestra la hora local y la antigüedad de cada estado relevante.

### Alcance funcional previsto de las APIs

| Área | Operaciones planeadas que respaldan pantallas |
|---|---|
| Identidad | Login, renovación/cierre de sesión, perfil, casas y miembros. |
| Casa | Estado, lecturas, habitaciones, orden de luz, modo/umbrales, resultado de orden y ubicación. |
| Seguridad | Armar/desarmar, personas autorizadas, registro/revocación facial, apertura manual, intentos, incidentes, capturas, análisis, descarga privada y sesión de cámara. |
| Notificaciones | Preferencias, correo de prueba y estado de envío. |
| Asistente | Preguntas por texto sobre datos permitidos. |

No hace falta diseñar formularios para los detalles técnicos de rutas, IDs de órdenes o configuración de Azure. Las pantallas deben reflejar **acciones, permisos, estados y resultados**.

## 12. Verificación antes de entregar los mockups

- [ ] Hay login, estado de la casa, hora de actualización y navegación clara.
- [ ] La luz puede ponerse en manual, encenderse/apagarse y mostrar confirmación de la Pi.
- [ ] Se entiende la diferencia entre luz automática y manual.
- [ ] Seguridad puede armarse/desarmarse y un movimiento armado produce incidente visible.
- [ ] Personas autorizadas no se confunden con cuentas de la app.
- [ ] Hay intentos faciales y por huella con resultados, revocación y apertura manual condicionada por rol.
- [ ] Hay video en vivo con estados de conexión y cierre de sesión.
- [ ] Hay controles visibles para guardar captura en Blob, analizar con Vision, ver ubicación con Maps y enviar correo de prueba.
- [ ] Hay historial con fechas, filtros y detalle.
- [ ] Las acciones pendientes, fallidas, desconocidas y sin permiso tienen variantes.
- [ ] El asistente solo consulta datos y muestra cuándo se actualizaron.
- [ ] Los cinco recorridos principales y Mapa pueden navegarse en el prototipo.

## 13. Procedencia incorporada en este archivo

La información de este documento reúne el contexto consolidado del proyecto, la arquitectura general y de la app, los contratos iniciales de integración, la guía de integración de Raspberry Pi, la sección **“Casa Domótica con Acceso Facial”** de la rúbrica del proyecto integrador y la rúbrica **F-71-I Rev. C de Inteligencia de Negocio**. Los requisitos, decisiones y límites relevantes para diseño ya están escritos aquí. No es necesario consultar esos archivos para terminar el trabajo de mockups.
