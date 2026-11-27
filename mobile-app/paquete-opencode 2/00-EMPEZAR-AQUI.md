# Casa Domótica — paquete para OpenCode

Fecha: 31 de octubre de 2026. El usuario aprobó el estilo marfil, azul oscuro y turquesa y la primera propuesta de interfaz. Las pantallas adicionales continúan esa dirección; están listas para revisión.

## Archivos

- `prototipo.html`: referencia interactiva de la experiencia; abrir en navegador. Usa datos ficticios, no hace solicitudes a servicios. Los recursos de presentación del visor pueden requerir conexión.
- `pantallas/`: referencias PNG por pantalla y estados importantes. No son capturas de una app implementada.
- `01-INSTRUCCIONES-OPENCODE.md`: tarea de implementación y etapas.
- `02-SISTEMA-VISUAL.md`: colores, medidas y reglas visuales.
- `03-PANTALLAS-Y-ACEPTACION.md`: navegación, comportamiento y comprobaciones funcionales.
- `04-ESTADO-Y-PENDIENTES.md`: supuestos y límites explícitos.
- `05-ARQUITECTURA-Y-DATOS.md`: arquitectura y almacenamiento.
- `06-BASE-APROBADA-Y-ALCANCE-INICIAL.md`: decisiones iniciales aprobadas y asuntos pospuestos. Prevalece sobre las etiquetas de propuesta anteriores; leer antes de implementar.
- `referencias/brief-original.md`: contexto funcional consolidado.
- `referencias/contratos-iniciales.md`: diseño de integración, no evidencia de endpoints desplegados.
- `VALIDACION.md`: alcance de la comprobación del prototipo.

## Cómo revisarlo

Empieza en Inicio. El avatar ST abre Más opciones. La barra inferior mantiene Inicio, Luces, Seguridad, Cámara y Actividad. Configuración permite ir al inicio de sesión.

En el selector externo cambia entre conexión normal, desconexión, resultado desconocido, servicio fallido y residente. Este selector, las leyendas de simulación y «Explorar con datos de prueba» son herramientas de diseño; no deben aparecer en producción.

El prototipo usa horas fijas, esperas simuladas y una ilustración de entrada. La ubicación muestra la composición pendiente del mapa; no contiene cartografía. No hay video, correos, biometría ni autenticación reales.

## Primer mensaje sugerido para OpenCode

Lee `00-EMPEZAR-AQUI.md`, `01-INSTRUCCIONES-OPENCODE.md`, `05-ARQUITECTURA-Y-DATOS.md` y el resto del paquete. Implementa la app Android de Casa Domótica en React Native, Expo y TypeScript, conservando las pantallas y el sistema visual. El backend será .NET/C# con microservicios independientes y Clean Architecture dentro de cada servicio; ambos son requisitos confirmados. Primero inspecciona el repositorio y sus instrucciones; reutiliza la base existente si es adecuada. Empieza con navegación y un adaptador de datos simulados separado del cliente real. No des por desplegadas las rutas documentadas. Entrega primero el recorrido de luz con confirmación real o con simulación explícita si no hay backend disponible, y comunica qué partes están conectadas. Continúa por las etapas indicadas y comprueba los criterios de aceptación.
