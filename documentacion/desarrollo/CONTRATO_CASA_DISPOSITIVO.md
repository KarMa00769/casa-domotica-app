# Contrato de Casa con el dispositivo

Este documento describe el contrato preparado para la integración física posterior. No configura ni modifica la Raspberry. Los esquemas están en `contracts/v1/schemas` y `contracts/v2/schemas`; los archivos de fixtures son únicamente pruebas, no lecturas de la vivienda.

## Asociación y confianza

Un operador autorizado registra la identidad real en IoT Hub y la asocia a una casa y a sus recursos antes de habilitarlos. La app usa identificadores de recursos de la casa; solo el servidor resuelve el dispositivo y su identificador físico. La identidad del emisor de eventos se toma de los metadatos autenticados de IoT Hub, nunca del JSON recibido. El operador puede usar las opciones administrativas `--bind-device` y `--bind-resource` de Home con configuración protegida; la asociación real se realiza en la etapa 11, con el hardware disponible.

## Estado y telemetría

El dispositivo debe emitir `DeviceStateReported` v2 para el primer estado completo y luego de forma periódica. Incluye la luz, estado aplicado, modo, revisión monotónica, hora aplicada, modo de seguridad y `source=device`. Home solo considera fresco un estado si un reporte autenticado confirma esa revisión; un evento de otro tipo no lo renueva. Se conserva la hora de origen y recepción y la frescura nunca se extiende más allá de la recepción del servidor.

El evento v1 `TelemetryReported` sigue reportando luz ambiental, movimiento, luz y modo de seguridad, pero no contiene revisión ni modo de iluminación completos, por lo que no habilita por sí mismo controles de luz. Los eventos se identifican con UUID, se deduplican y los inválidos se conservan en cuarentena privada. La UI no presenta un estado como actual cuando su confirmación no es reciente.

## Órdenes y resultados

Casa asigna `commandId`, secuencia monotónica por dispositivo, destino, hora de emisión y vencimiento. `SetLight` y `SetLightingMode` aplican a una luz asociada. `SetSecurityMode`, `OpenDoor` y `CaptureImage` usan recursos asociados por el operador; el permiso se comprueba en admisión y justo antes del despacho. La puerta usa una duración establecida por el servidor y `attemptId` igual al identificador de orden. Su ventana máxima preparada es de 10 segundos; el dispositivo debe rechazar órdenes vencidas, con reloj no confiable o destino incorrecto.

Una respuesta de método directo 202 solo confirma que el dispositivo aceptó la orden para procesarla. El estado cambia a ejecutado únicamente por un `CommandResult` autenticado que cumpla el contrato. Antes de enviar, el backend registra el despacho; después de una pérdida de conexión o resultado ambiguo no repite la acción y mantiene el recurso bloqueado hasta reconciliarlo. El cliente puede consultar por ID o clave de idempotencia.

Para `CaptureImage`, Casa asigna un `captureId` y registra una solicitud asociada. Un `CaptureUploaded` solo se acepta para una solicitud y despacho válidos dentro de su ventana, y tras comprobar el archivo privado asociado. El protocolo concreto de subida y el ciclo completo de evidencias se completan en etapa 4. El agente actual aún rechaza `CaptureImage`; será necesario implementar su controlador cuando se trabaje con la Raspberry.

## Límites de la comprobación

Las pruebas de esta etapa usan dobles y bases aisladas, y las verificaciones de Azure no insertan reportes inventados. El contrato no demuestra que la Raspberry, los sensores, la puerta ni la cámara funcionen; la validación física se reserva para la etapa 11.
