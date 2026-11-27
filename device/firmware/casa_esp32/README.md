# Placa de E/S — ESP32 DevKit V1

Firmware de la placa de E/S del sistema Casa Domótica. **No habla con Azure**: conecta por USB-serie
al cerebro (laptop o Raspberry Pi), que es quien publica en IoT Hub.

## Hardware verificado

| Dato | Valor |
|---|---|
| Placa | ESP32 DevKit V1 (30 pines) |
| Chip | ESP32-D0WD-V3 rev 3.1, dual core 240 MHz |
| Flash | 4 MB |
| MAC | `b4:bf:e9:61:28:34` |
| Puerto | CP2102 → `/dev/ttyUSB0` |
| Core Arduino | `esp32:esp32@2.0.17` |

## Mapa de pines

| Función | GPIO | Nota |
|---|---|---|
| Luz (LED de maqueta) | 33 | LEDC, 0/255 (D25 dañado, no usar) |
| PIR HC-SR501 | 27 | interrupción, salida 3.3 V |
| LDR | 34 | ADC1, divisor alimentado a 3.3 V |
| DHT11 | 26 | pull-up 10 kΩ a 3.3 V |
| Servo de la puerta | 13 | señal 3.3 V; alimentación 5 V externa |
| R307 RX / TX | 16 / 17 | UART2; **divisor 1 kΩ + 1.8 kΩ** en la línea del sensor |
| Botón de enrolamiento | 32 | `INPUT_PULLUP`, 3 s para enrolar |
| LED de estado | 2 | integrado, refleja la luz |

**No usar** GPIO 6–11 (flash), 0/12/15 (strapping) ni 34–39 como salidas.

## Compilar y flashear

El core `esp32:esp32@3.x` descarga además el toolchain RISC-V (784 MB) que esta placa no usa.
Por eso se fija la versión 2.0.17:

```bash
arduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core update-index
arduino-cli core install esp32:esp32@2.0.17
arduino-cli lib install ArduinoJson "DHT sensor library" "Adafruit Unified Sensor" "Adafruit Fingerprint Sensor Library"
```

El build invoca `python3` para `esptool.py` y necesita `pyserial`. En Arch, `pip` está bloqueado
por PEP 668, así que se usa un venv con un *shim* de `python3`:

```bash
uv venv $HOME/.local/share/casa-domotica/venv --python 3.12
uv pip install --python $HOME/.local/share/casa-domotica/venv/bin/python pyserial
mkdir -p $HOME/.local/share/casa-domotica/pybin
printf '#!/bin/sh\nexec $HOME/.local/share/casa-domotica/venv/bin/python "$@"\n' > $HOME/.local/share/casa-domotica/pybin/python3
chmod +x $HOME/.local/share/casa-domotica/pybin/python3

PATH=$HOME/.local/share/casa-domotica/pybin:$PATH arduino-cli compile --fqbn esp32:esp32:esp32 device/firmware/casa_esp32
PATH=$HOME/.local/share/casa-domotica/pybin:$PATH arduino-cli upload --fqbn esp32:esp32:esp32 --port /dev/ttyUSB0 device/firmware/casa_esp32
```

## Autotest y calibración

Con la placa conectada:

```bash
# Revisa LED, LDR, PIR, servo, DHT11 y R307 y da PASS/FAIL por componente
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py

# Espera movimiento 20 s (pasa la mano frente al PIR)
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py --pir

# Enrola una huella (dos lecturas) y luego espera un reconocimiento
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py --enroll
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py --finger

# Calibra el servo y lo guarda en NVS (sobrevive reinicios)
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py --cal-open 1600 --cal-closed 450
```

El firmware también acepta los mensajes `{"t":"selftest"}` y
`{"t":"cmd","id":"...","a":"cal","open":1600,"closed":450}`.

Aviso de cableado: el divisor del LDR debe alimentarse de **3.3 V**, nunca de 5 V,
o se daña el ADC. El TX del R307 (5 V) necesita el divisor 1 kΩ + 1.8 kΩ antes del GPIO16.

## Protocolo serie (JSON por líneas, 115200)

Cerebro → placa:

```json
{"t":"ping"}
{"t":"cmd","id":"<uuid>","a":"light","v":true}
{"t":"cmd","id":"<uuid>","a":"door","ms":700}
{"t":"cmd","id":"<uuid>","a":"mode","v":"armed"}
{"t":"enroll"}
{"t":"status"}
```

Placa → cerebro:

```json
{"t":"ready","fw":"1.0.0","board":"esp32-devkit-v1","fp":0,"tpl":0}
{"t":"pong","ms":1234}
{"t":"ack","id":"<uuid>","ok":true,"light":1}
{"t":"ack","id":"<uuid>","ok":true,"dup":1,"light":1}
{"t":"err","id":"<uuid>","code":"duplicateChanged"}
{"t":"ev","k":"motion","v":1,"mode":"armed"}
{"t":"ev","k":"finger","ok":1,"tpl":3,"conf":87}
{"t":"st","light":0,"ldr":42,"motion":0,"mode":"disarmed","door":0,"up":12345,"t_c":23.4,"rh":51,"fp":1,"tpl":3}
```

Reglas:

- `id` es el `commandId`. Un reintento exacto responde `dup:1` **sin repetir el efecto**.
- El mismo `id` con otro payload responde `err duplicateChanged` y no aplica nada.
- `ack` se emite después de escribir y releer el estado del pin.
- El estado se emite cada 5 s; el cerebro lo agrega y lo publica cada 30 s como `DeviceStateReported` v2.
- Al abrir el puerto la placa se reinicia. El cerebro debe esperar `ready` antes de enviar.
- Si no llega ningún mensaje en 15 s, la placa emite `{"t":"ev","k":"link","v":0}`.

## Prueba local

```bash
python3 -m venv .venv && .venv/bin/pip install pyserial
.venv/bin/python device/tests/test_protocol_local.py
```

Cubre 13 comprobaciones: `ready`, `ping`, luz, duplicado exacto, payload cambiado, modo, puerta y estado.
