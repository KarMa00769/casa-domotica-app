# Agente del dispositivo

Proceso Python que conecta la placa de E/S (ESP32 por USB-serie) con Home.
En la entrega final corre en la Raspberry Pi 4B; durante el desarrollo corre en esta
máquina con el mismo código y el mismo `systemd`.

```
[App] → [Azure: Home] ⇄ [Agente] ⇄ USB serie ⇄ [ESP32]
                                   └─ cámara (CSI en la Pi, USB aquí)
```

## Archivos

| Archivo | Responsabilidad |
|---|---|
| `casa_agent.py` | Entrada, API local y conexión IoT |
| `agent.py` | Métodos directos, idempotencia, ejecución, reporte |
| `store.py` | SQLite: estado, órdenes, outbox, deduplicación |
| `events.py` | Envelopes v1/v2 conformes a `contracts/` |
| `serial_link.py` | Protocolo serie, ack, reintento, reconexión |
| `camera.py` | Captura JPEG por `v4l2` o por cámara CSI |
| `transports.py` | Entrega local (doble de Home) o Azure IoT Hub |
| `config.py` | Variables de entorno |

## Modo local (desarrollo y pruebas)

```bash
uv venv $HOME/.local/share/casa-domotica/venv --python 3.12
uv pip install --python $HOME/.local/share/casa-domotica/venv/bin/python pyserial jsonschema referencing

# Banco completo con placa simulada (42 comprobaciones)
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/test_agent_local.py

# Integración real con el ESP32 y la webcam
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/test_agent_hardware.py

# Puesta en marcha física (PASS/FAIL por componente)
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py

# Chequeo de día de demo (reloj, red, placa, cámara, Home)
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/pi_readiness.py

# Agente en vivo contra un doble de Home
CASA_TRANSPORT=local CASA_LOCAL_HOME_URL=http://127.0.0.1:9000/events \
  $HOME/.local/share/casa-domotica/venv/bin/python device/agent/casa_agent.py --transport local
```

En modo local el agente expone:

- `POST /local/method/{nombre}` → mismo código HTTP que devolvería IoT Hub (202/400).
- `GET /health` → estado del enlace serie, del dispositivo y sensores (LDR, DHT11, huella, puerta).
- `GET /state` → estado aplicado y revisión.

## Modo IoT

```bash
pip install -r device/agent/requirements.txt
CASA_IOT_CONNECTION_STRING='...' \
CASA_TRANSPORT=iot \
  python3 device/agent/casa_agent.py --transport iot
```

La cadena de conexión se entrega por un canal privado y vive solo en
`/etc/casa-pi/agent.env` (modo 600). Nunca se versiona.

## Semántica de las órdenes

| Situación | Respuesta | Efecto |
|---|---|---|
| Orden válida, placa confirma | `202` + `CommandResult executed` | Estado aplicado |
| `commandId` repetido con el mismo cuerpo | `202`, un solo resultado | Sin repetir efecto |
| `commandId` repetido con otro cuerpo | `400` | Nada se aplica |
| Orden vencida | `202` + `CommandResult expired` | Sin efecto |
| Secuencia no monotónica | `400` | Nada se aplica |
| Otro `deviceId` | `400` | Nada se aplica |
| Placa de E/S caída | `400` | Nada se aplica |
| Sin ack tras reintento | `202` + `CommandResult unknown` | No se afirma ejecución |

Detalles que exige Home y que el agente respeta:

- `DeviceStateReported` v2 al arrancar y cada 30 s; sin esto Home responde `409 deviceOffline`.
- `snapshot.source` siempre `"device"`.
- `stateRevision` solo avanza cuando cambia la luz o el modo de iluminación.
- Modo inicial `manual`, para que `SetLight` se admita sin pasos previos.
- Si el LDR no está instalado (`CASA_LDR_ENABLED=0`), publica `lightPercent: 0` en vez del ruido del pin flotante.
- `MotionDetected.roomId` = `lightId` (acoplamiento actual del backend).
- La huella emite `AccessRequested` con `roomId` y `attemptId`; no abre la puerta.

## Estado de verificación (25 nov 2026)

Verificado en esta máquina:

- Enlace serie con el ESP32 real, `ready`, `ack` y deduplicación.
- `SetLight`, `SetLightingMode`, `SetSecurityMode`, `OpenDoor` con confirmación de la placa.
- `CaptureImage` con webcam real (`/dev/video0`) → JPEG de 7.4 KB subido al doble.
- 37 eventos del banco local validados contra los esquemas de `contracts/`.
- Reinicio del agente: las órdenes en ejecución quedan `unknown`, no se repiten.

Revalidación local del **26 de noviembre de 2026**:

- 42/42 comprobaciones del banco local, sin hardware conectado.
- Corregida la telemetría de movimiento: el pulso ya no queda en `true` indefinidamente.
- Las pruebas de ESP32, cámara, R307, servo y Raspberry siguen pendientes de una nueva sesión con hardware.

Componentes físicos verificados en la placa real:

- LED de luz en **D33** (D25 quedó dañado en el montaje y no se usa).
- PIR con detección real de movimiento.
- DHT11 leyendo temperatura y humedad (23 °C / 54 %).
- LDR con lectura variable.
- Servo calibrado en 1600/450 µs y persistido en NVS.
- R307 enrolado en la plantilla 1 y reconocido con confianza 155.
- Integración completa del agente contra la placa y la webcam: 19 eventos válidos.

Pendiente:

- Cámara CSI y `rpicamera` (solo en la Pi).
- Ruta Azure IoT (identidad, cadena de conexión y binding los entrega el compañero de Azure).
- `StartVideo` no está implementado en este agente.
- Device twin y configuración deseada no se manejan; la configuración viene por variables de entorno.
