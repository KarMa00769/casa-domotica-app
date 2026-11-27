# Navegación, pantallas y aceptación

## Mapa de navegación

Inicio de sesión → Inicio.

Barra inferior: Inicio / Luces / Seguridad / Cámara / Actividad.

Avatar → Más opciones → Personas autorizadas / Accesos y puerta / Capturas / Ubicación / Avisos y preferencias / Asistente / Configuración.

Personas → Detalle de permiso o Registro (datos y método → registro → revisión).

Seguridad → Detalle de incidente → Capturas o Avisos.

Cámara → Iniciar/terminar sesión o Tomar y guardar captura → Capturas → Analizar imagen.

Configuración → Miembros o Cerrar sesión.

## Referencias por pantalla

| Pantalla | Contenido y acciones | Estados a implementar |
| --- | --- | --- |
| Inicio de sesión | Correo, contraseña, acceso | Carga, credenciales inválidas, error de red; sin registro público |
| Inicio | Casa, Pi, último reporte, luz, seguridad, cámara, eventos | Conectada, desconectada, datos antiguos, carga/error |
| Luces | Estado aplicado, lectura ambiental, automático/manual, encender/apagar | Pendiente, ejecutada, fallida, desconocida, rechazada, vencida; sensor no disponible |
| Seguridad | Modo efectivo, confirmar armar/desarmar, último incidente | Pendiente, confirmado, sin conexión, sin permiso |
| Incidente | Fecha/habitación, seguridad al ocurrir, evidencia y avisos | Captura/análisis/correo independientes del incidente |
| Actividad | Eventos con tipo y resultado | Filtros por tipo, fecha y resultado; vacío, carga, paginación, error |
| Más opciones | Entradas secundarias, rol y casa | Acciones sensibles según rol |
| Personas | Permisos biométricos, independientes de cuentas | Lista, vacío, alta, vigentes/revocados |
| Detalle de persona | Método, vigencia, acceso, revocación | Confirmación, pendiente, fallo, revocada |
| Registro | Nombre, método, vigencia, imágenes/lector físico, revisión | Servicio no disponible, pendiente, completado, error |
| Accesos y puerta | Intentos faciales/huella y apertura manual autorizada | Autorizado, denegado, vencido, desconocido; sin reintento de apertura ambiguo |
| Cámara | Sesión privada, video, terminar, captura | Conectando, en vivo, sin video, terminada; una sesión simultánea |
| Capturas | Galería privada, detalle, análisis manual | Vacío, captura pendiente/disponible/fallida; análisis pendiente/completado/fallido |
| Ubicación | Acción Ver ubicación, mapa y pin configurado | Carga/error; permiso del teléfono solo si se usa su posición |
| Avisos | Capturas/análisis automáticos, correo y prueba | Guardado pendiente/fallido, envío pendiente/enviado/fallido |
| Asistente | Consulta textual de estado e historial, fecha del dato | Sin información reciente, cargando, error; solo lectura |
| Configuración | Perfil, rol, casa, miembros, preferencias, salir | Residente restringido; cierre y sesión expirada |
| Miembros | Cuentas de la app y sus roles | Administración según permisos; no confundir con acceso biométrico |

## Criterios de aceptación por recorrido

1. **Luz:** entrar, ver fecha del estado, cambiar a manual si procede, solicitar encendido. Mientras espera, conservar estado anterior y bloquear duplicados. Solo mostrar encendida tras confirmación de Pi. Repetir con desconexión y resultado desconocido sin inventar ejecución.
2. **Seguridad:** confirmar armado, esperar aplicación efectiva, recibir movimiento y consultar incidente. Desarmar exige confirmación y no elimina eventos previos. Movimiento desarmado no se rotula como alarma.
3. **Acceso:** registrar persona independiente de cuentas, elegir rostro o lector físico, establecer vigencia y revisar. Si falla el registro, no conceder permiso. Revocar requiere confirmación. Un rostro detectado no equivale a identidad autorizada.
4. **Puerta:** administrador solicita y confirma apertura. Reportar «Mecanismo de apertura activado»; no «Puerta abierta». Si falta confirmación, no ofrecer reintento ni repetir automáticamente. Residente sin permiso no puede ejecutar la acción aunque manipule la interfaz.
5. **Cámara:** iniciar sesión autorizada, ver conexión y video, terminar. Un fallo de video no impide consultar capturas guardadas. Solicitar captura crea un trabajo separado.
6. **Evidencia:** guardar captura privada y solicitar análisis por decisión explícita. Un error de análisis deja la captura disponible. No usar el análisis de contenido como autorización facial.
7. **Avisos:** activar preferencias y verificar su persistencia. Enviar correo de prueba a destino verificado; indicar el resultado del proveedor sin afirmar recepción en bandeja si solo se aceptó el envío. Un fallo no borra incidentes.
8. **Mapa:** iniciar con Ver ubicación. Mostrar ubicación configurada de casa sin exigir ubicación del teléfono. No usar geolocalización para control automático de puerta/seguridad.
9. **Asistente:** respuestas basadas en información autorizada con fecha; advertir antigüedad. No ejecutar aperturas ni desarmado, aunque se soliciten en texto.
10. **Permisos:** probar administrador y residente. Ocultar/deshabilitar acciones no basta: el backend autoriza cada operación.

El prototipo permite explorar un subconjunto representativo de estos estados; la tabla define también los estados que OpenCode debe implementar al conectar datos reales.
