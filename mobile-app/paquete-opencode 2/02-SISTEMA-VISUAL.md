# Casa Domótica — sistema visual aprobado

Fecha: 31 de octubre de 2026.

## Base acordada

Interfaz Android clara con fondo marfil, estructura azul oscuro y acciones turquesa. Se conserva el alcance del documento original `/Users/karma007/integrador9nocuatri/documentacion/docs/brief-mockups-app-movil.md`.

El usuario aprobó la primera propuesta con estos colores. El prototipo usa datos ficticios. La apariencia se conserva al ampliar las pantallas; las reglas de implementación y los límites se detallan en el resto del paquete.

## Primera ronda

- Inicio de sesión: correo y contraseña, sin registro público ni acceso social.
- Inicio: conexión de la casa, último reporte, seguridad, accesos a luces y cámara y actividad reciente.
- Luces: Sala, estado confirmado, lectura ambiental ilustrativa, modo manual/automático y orden pendiente.
- Seguridad: estado efectivo, confirmación antes de armar/desarmar y conservación de incidentes.
- Actividad: eventos de ejemplo y filtros de luces/seguridad.

La segunda ronda amplía Cámara, Personas, Accesos, Capturas, Ubicación, Avisos, Asistente y Configuración. Véase `04-ESTADO-Y-PENDIENTES.md` para distinguir la cobertura del prototipo de los estados especificados por escrito.

## Tokens propuestos

| Elemento | Valor |
| --- | --- |
| Fondo marfil | `#F8F6EF` |
| Azul oscuro / texto principal | `#142E40` |
| Acción turquesa | `#087F78` |
| Superficie de tarjeta | `#FFFDF8` |
| Fondo de confirmación | `#E2F1EB` |
| Texto secundario | `#586971` |
| Borde | `#DEDFD7` |
| Pendiente: fondo / texto | `#FFF0D0` / `#805008` |
| Error: fondo / texto | `#FCE9E4` / `#A23427` |
| Tipografía | Sans serif del sistema |
| Título principal | 28 px en prototipo; adaptar a unidades de React Native |
| Texto y controles | 13–16 px; entradas 16 px |
| Texto de apoyo mínimo | 11 px |
| Espacio lateral | 24 px; reducir a 18 px en pantalla pequeña |
| Radio de tarjetas | 20 px |
| Radio de botones | 13 px |
| Altura de acción principal | 48 px |

El prototipo tiene un marco de 390 px adaptable. La implementación deberá comprobarse en 360 × 800 y 393 × 852 dp, con áreas seguras de Android, texto escalable y objetivos táctiles de al menos 44–48 dp.

## Reglas de comportamiento para conservar

1. La intención de cambiar un control no sustituye el estado confirmado por la casa.
2. Durante una orden, conservar el valor aplicado y bloquear controles incompatibles.
3. Una orden desconocida no cambia el último valor confirmado. Advertir que no se conoce el resultado.
4. Sin conexión, mostrar el último reporte y bloquear nuevas órdenes.
5. Cambio de modo manual/automático también requiere confirmación.
6. Desarmar seguridad requiere confirmación explícita y luego resultado de la casa. Los incidentes anteriores permanecen.
7. No afirmar que una puerta está físicamente abierta sin sensor de posición.
8. Todos los horarios y lecturas del prototipo son ficticios; la implementación usará fechas reales localizadas.

## Recorrido revisable

Inicio → Luces → Encender luz → Esperando confirmación → Encendida.

El selector externo permite revisar casa desconectada u orden sin confirmación. Estos controles son exclusivos de la revisión del prototipo y no forman parte de la app. La simulación confirma después de 1.8 segundos; la app real debe basarse en la respuesta del dispositivo, sin ese temporizador como criterio de éxito.

El avatar ST abre Más opciones. Configuración → Cerrar sesión permite ver el diseño de inicio de sesión. «Explorar con datos de prueba» regresa al tablero sin credenciales.

## Siguiente entrega para OpenCode

Tras revisar la apariencia y completar las pantallas restantes: entregar referencias visuales, navegación completa, componentes, tokens, estados, contratos verificados y criterios de aceptación por flujo. No inferir rutas de API ni dar por implementados servicios por aparecer en un mockup.
