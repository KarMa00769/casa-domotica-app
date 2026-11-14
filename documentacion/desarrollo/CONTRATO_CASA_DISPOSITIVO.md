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

Para `CaptureImage`, Casa asigna un `captureId` y registra una solicitud asociada. Al despachar entrega al dispositivo, por el método directo autenticado de IoT Hub, `uploadUrl`, `uploadToken` y `uploadExpiresAtUtc`. La clave es de uso acotado y debe mantenerse fuera de los logs. El dispositivo envía un POST HTTPS al `uploadUrl`, con `X-Capture-Token`, `Content-Length` exacto y contenido binario `image/jpeg` o `image/png` de máximo 5 MiB. El servidor comprueba autorización vigente, plazo, formato, tamaño y decodificación completa; no permite sobrescribir un archivo y solo conserva la huella de la clave. La respuesta confirmada incluye `captureId` y `blobName`; si se pierde la respuesta, se puede repetir la subida del mismo contenido con la misma clave para consultar el resultado sin sobrescribir el archivo; si el contenido cambió se devuelve un conflicto. Después, el dispositivo envía `CaptureUploaded` con esos dos valores. Casa acepta el evento únicamente para la solicitud y despacho válidos, con archivo confirmado y versión intacta. Si la subida falla o queda ambigua, no se presenta como captura disponible. El agente actual todavía rechaza `CaptureImage`; su implementación y prueba quedan en la etapa 11.

## Video privado

`StartVideo` es una orden administrativa asociada a un recurso de cámara de la casa. Casa crea una sesión breve, exclusiva por casa, y entrega al dispositivo, por el método directo autenticado, `sessionId`, `uploadUrl`, `uploadToken` y `uploadExpiresAtUtc`. La sesión vence a los 180 segundos y solo puede existir una activa por casa. La clave de productor se guarda únicamente como huella SHA-256 y no debe aparecer en logs.

El dispositivo sube segmentos MPEG-TS de forma estrictamente secuencial:

- `POST {uploadUrl}/segments/{sequence}` con `X-Video-Token`, `Content-Type: video/mp2t`, `X-Segment-Duration-Ms` y `Content-Length` exacto.
- Cada segmento debe ser múltiplo de 188 bytes, iniciar con paquetes MPEG-TS válidos, durar entre 250 y 10000 ms y no superar 1 MiB.
- La primera secuencia es `0`; no se permiten saltos. El máximo es 120 segmentos y 96 MiB por sesión.
- Repetir el mismo contenido con la misma secuencia recupera el resultado sin sobrescribir. Cambiar el contenido produce conflicto.

Después, el dispositivo publica una ventana de playlist:

- `POST {uploadUrl}/playlist` con `Content-Type: application/json` y `{ "segments": [0, 1, 2] }`.
- La ventana debe ser ascendente, contigua, de 1 a 12 elementos, y solo puede referenciar segmentos ya confirmados.
- El servidor genera el manifiesto HLS. El dispositivo nunca proporciona URLs, rutas, hosts ni texto de manifiesto.

La reproducción usa `GET /api/v1/houses/{houseId}/video/sessions/{sessionId}/playlist.m3u8` y `GET .../segments/{sequence}.ts` con el Bearer del usuario. El manifiesto solo contiene rutas relativas generadas por el servidor, sin URLs externas, y las respuestas usan `Cache-Control: no-store`. Iniciar y cerrar la sesión requieren `home:control:capture` (administrador); la reproducción requiere `home:read` (miembro autorizado de la casa). La sesión está ligada al usuario y a su sesión: cerrar sesión, revocar permisos, cerrar la sesión de video o vencerla corta la reproducción y las escrituras del productor.

Estados visibles: `connecting` mientras no exista un manifiesto reciente con segmentos confirmados; `live` solo con manifiesto y segmentos reales de los últimos 20 segundos; `ended` o `failed` sin URL. No se presenta `live` ni una URL inventada sin cámara o productor reales. Los segmentos se eliminan de forma asíncrona tras el cierre o vencimiento. La captura y el video de la cámara física se comprueban en la etapa 11.

## Límites de la comprobación

Las pruebas de esta etapa usan dobles y bases aisladas, y las verificaciones de Azure no insertan reportes inventados. El contrato no demuestra que la Raspberry, los sensores, la puerta ni la cámara funcionen; la validación física se reserva para la etapa 11.
