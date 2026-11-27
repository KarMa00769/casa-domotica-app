# Instrucciones de implementación

## Objetivo

Construir la app Android de la maqueta Casa Domótica siguiendo el prototipo y las referencias de este paquete. Usar React Native, Expo y TypeScript, sujeto a la base existente del repositorio. La entrega debe ser código nativo de React Native, con componentes reutilizables y navegación funcional. El HTML es una referencia de interacción y apariencia, no la base técnica que debe envolverse en una WebView.

## Antes de editar

Leer también `05-ARQUITECTURA-Y-DATOS.md` y `06-BASE-APROBADA-Y-ALCANCE-INICIAL.md`. Microservicios independientes, Clean Architecture dentro de cada servicio, Expo y backend .NET/C# son requisitos confirmados. Conservar Identidad, Casa, Seguridad, Notificaciones y Asistente. El documento 06 registra la aceptación de la propuesta inicial y qué decisiones quedan pospuestas; no volver a bloquear el inicio por lo ya acordado.

1. Leer las instrucciones del repositorio e identificar app, servicios y contratos existentes.
2. Comprobar qué endpoints existen realmente. Los contratos adjuntos son iniciales; no afirman disponibilidad ni fijan todos los cuerpos JSON.
3. Elegir versiones compatibles con el proyecto y verificar la documentación oficial al instalar dependencias. No aplicar versiones sugeridas por memoria.
4. Definir una capa de repositorios/servicios para identidad, casa, seguridad, capturas, notificaciones y asistente, con adaptadores simulado y remoto. Las pantallas no deben depender de temporizadores de éxito.
5. Mantener el modo de demostración explícito y separado de producción. Nunca presentar una simulación como control de hardware real.

## Etapas

### A. Base visual y navegación

Implementar tokens de tema, áreas seguras, tipografía del sistema, tarjetas, mensajes de estado, controles pendientes, confirmaciones y barra inferior. Crear todas las rutas del documento de pantallas. Probar 360 × 800 y 393 × 852 dp, texto escalado, teclado y botón Atrás de Android. Las pantallas largas deben desplazarse y conservar la navegación accesible.

### B. Primer flujo: luz

Implementar sesión, tablero, lectura de estado, modo manual/automático, encendido/apagado, identificación de orden, consulta de resultado y reconciliación. HTTP 202 no confirma ejecución. Mantener el estado aplicado hasta recibir `executed` con datos actualizados. Separar conexión del teléfono y de la casa. Después de reconectar, consultar el estado del servidor antes de habilitar nuevas acciones incompatibles.

### C. Seguridad e historial

Armar/desarmar con confirmación. Mostrar incidentes persistentes y su modo efectivo al ocurrir, historial paginado y filtros por tipo/fecha/resultado. Distinguir hora de ocurrencia y recepción tardía. Añadir rechazo, vencimiento, falta de permisos y datos antiguos además de los estados visibles en el prototipo.

### D. Accesos y evidencia

Personas autorizadas, registro por rostro/huella, revocación y apertura manual por rol. La huella se registra en el lector físico; no usar la biometría del teléfono como sustituto. Crear/cerrar sesión de cámara y captura independiente. Si el transporte de video o el registro facial no está disponible, conservar la interfaz y explicar la indisponibilidad; no fingir éxito.

### E. Servicios y cierre

Captura privada, análisis de imagen manual, mapa real de la ubicación configurada, preferencias, correo de prueba y asistente de solo lectura. Los botones deben producir operaciones verificables. El mapa no solicita ubicación del teléfono salvo función específica que la necesite y permiso explícito. No implementar aperturas o desarmado desde el asistente.

## Modelo mínimo de estado de interfaz

Separar: dato aplicado con `updatedAt`, intención solicitada, orden con `commandId` y estado de la orden. Representar `pending`, `executed`, `rejected`, `expired`, `failed`, `unknown`; traducir a texto legible. Una respuesta ambigua de apertura bloquea el reintento y exige reconciliación. No regenerar claves de idempotencia para repetir la misma solicitud sensible.

Los contratos deben definir además permisos, errores de negocio, paginación, estructura de captura, estado de envío y negociación de video. Documentar los acuerdos faltantes en lugar de inventarlos en cada pantalla.

## Criterio de entrega

- App compilable con instrucciones reproducibles y configuración sin secretos incluidos.
- Navegación completa, controles accesibles, estados y permisos coherentes.
- Pruebas útiles de transición de órdenes, apertura ambigua, reconexión y persistencia de incidentes ante fallos secundarios.
- Comprobación visual frente a las referencias y evidencia en ambos tamaños Android.
- Lista de funciones reales, simuladas y pendientes con la razón concreta de cada pendiente.
- Demostración del recorrido app → backend → Pi → confirmación cuando esos sistemas estén disponibles.

Los colores o textos «de ejemplo» del prototipo no constituyen confirmación de servicios operativos. No marcar una etapa integrada por completar solo sus pantallas.
