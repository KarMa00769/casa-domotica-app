# Validación del prototipo

Comprobado en Chrome el 31 de octubre de 2026.

- Luz: pendiente conserva estado, confirmación aplica cambio.
- Sin conexión bloquea órdenes; resultado desconocido conserva estado aplicado.
- Cámara inicia y termina; captura independiente, análisis fallido conserva imagen.
- Avisos: correo simulado correcto/fallido y preferencia guardada.
- Registro de huella en lector físico: datos, simulación, revisión y alta. Revocación confirmada.
- Apertura muestra activación del mecanismo; resultado ambiguo bloquea otra apertura.
- Residente: alta y apertura restringidas.
- Sin desbordamiento horizontal en 18 rutas a 320, 360 y 393 px.
- Sin errores JavaScript detectados. Capturas revisables generadas.

Estas comprobaciones corresponden al prototipo de interfaz. No validan una app nativa, autenticación, cartografía, video real, correos, biometría, Azure ni hardware. Las capturas tienen altura natural; validar desplazamiento, teclado y áreas seguras en Android durante la implementación.
