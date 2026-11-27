# Base aprobada y alcance inicial

El usuario acepta la propuesta inicial y pide dejar las decisiones restantes para después. Este documento actualiza el estado de las propuestas de los documentos anteriores; no implica autorización para crear recursos o servicios de pago.

## Aprobado para empezar

- Frontend Android: React Native, Expo y TypeScript, con el estilo visual aprobado.
- Backend: .NET/C#, microservicios independientes y Clean Architecture dentro de cada servicio.
- Mantener Identidad, Casa, Seguridad, Notificaciones y Asistente como límites de negocio.
- Azure SQL: IdentityDb, HomeDb, SecurityDb y NotificationsDb, cada una propiedad de su servicio. Asistente sin base propia inicialmente.
- Blob privado para capturas; SQL conserva referencias y metadatos.
- SQLite en Raspberry para persistencia operativa. No incorporar SQLite al teléfono en la primera versión.
- Teléfono con sesión protegida y caché en memoria. Sin red: datos anteriores fechados y controles remotos bloqueados. Sin cola de aperturas ni desarmado.
- Inicio de sesión por correo y contraseña, sin registro público ni login social inicial.
- Administrador invita residentes y gestiona accesos; residente consulta y controla luces. No atribuir apertura manual o desarmado al residente hasta definir ese permiso.
- Primer recorrido a implementar: luz solicitada desde app → backend → Raspberry → confirmación → estado actualizado en app. Mientras no esté conectado, usar simulación explícita mediante adaptador independiente.

## Pendiente para etapas posteriores

Permisos finos de apertura/desarmado; recuperación de contraseña e invitaciones completas; retención y eliminación; fecha de entrega y presupuesto; contratos de las funciones posteriores; prueba de reconocimiento facial y video remoto; versiones y compatibilidad de despliegue.

No bloquear la estructura del proyecto, la navegación ni el primer flujo de luz por estas decisiones. Resolver cada pendiente antes de implementar o desplegar la función que lo necesita. Mantener autenticación y autorización necesarias para el primer flujo; postergar formularios auxiliares no elimina la protección del backend.

No solicitar de nuevo decisiones ya confirmadas. Las funciones posteriores aún pueden requerir revisión funcional, técnica o de acceso; el diseño visual no demuestra que estén operativas.
