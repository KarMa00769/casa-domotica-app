# Estado del diseño y decisiones pendientes

## Acordado

Estilo claro marfil, azul oscuro y turquesa. Android con React Native, Expo y TypeScript. Una casa, una Sala, una entrada y una sesión de video. Navegación de cinco entradas inferiores con opciones secundarias por avatar. Datos ficticios y cuentas administrador/residente orientan el diseño.

## Qué entrega este paquete

Prototipo navegable de las pantallas principales y secundarias, ejemplos de éxito y fallos y especificación para implementación. Una escena geométrica representa la entrada; no se ha creado video. La ubicación contiene el espacio y la acción del mapa, sin cartografía real. Registro biométrico y consultas de asistente son simulaciones explícitas.

El prototipo conserva la altura natural del contenido para poder revisarlo en el chat. React Native debe usar desplazamiento y áreas seguras en teléfonos reales; no debe copiar la altura total de las capturas como altura fija de pantalla.

## Estados todavía especificados solo por escrito

Error de autenticación, sesión expirada, listas paginadas, filtros de fecha y resultado, rechazo/vencimiento de órdenes, sensor no disponible, detalle individual de cada intento, edición de miembros y validación real de biometría. Hay ejemplos visuales de lista vacía, falta de permisos, servicio fallido, desconexión y resultado desconocido. El prototipo no es una implementación exhaustiva de todos los formularios y estados del producto.

## Contratos a cerrar antes de integración

- Los contratos iniciales documentan rutas, no implementaciones verificadas. No se consultó Azure ni se probó ningún endpoint en esta tarea de diseño.
- Faltan contratos completos de cuerpos/respuestas, códigos de negocio, paginación, filtros y permisos concretos por rol.
- La documentación inicial no enumera de forma completa la lectura/listado de personas y capturas, detalle de incidentes, registro de huella, edición/listado de miembros, historial unificado y consulta de preferencias. Acordarlos con los servicios propietarios; no inventar rutas como hechos existentes.
- Confirmar transporte de video remoto y disponibilidad del servicio de reconocimiento facial.
- Confirmar hardware, unidad calibrada de luminosidad, sensor de puerta y reglas de vigencia/registro.
- La preferencia de correo usa una dirección ficticia verificada en la demo. La app debe verificar y manejar el destino real; la pantalla de cambio/verificación requiere diseño durante esa integración.
- La ubicación ficticia no define dirección ni coordenadas de producción.

## Revisión de la segunda ronda

La aprobación del usuario corresponde a la dirección visual y primera propuesta. Las pantallas añadidas mantienen ese estilo, pero no se atribuye una aprobación independiente del usuario a cada decisión nueva.
