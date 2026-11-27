# Checklist de la ventana con la Raspberry Pi 4B

Objetivo: el viernes no se programa. Se instala, se verifica y se demuestra.
Tiempo objetivo: **45 minutos** de instalación + 30 de cámara + 30 de evidencia.

## Antes del viernes (jueves)

- [ ] SD de 32 GB flasheada con **Raspberry Pi OS Lite 64-bit (Bookworm)**.
- [ ] En la imagen: hostname `casa-pi`, usuario `casa`, SSH activo, WiFi del hotspot.
- [ ] `device/deploy/env.example` copiado y rellenado en un borrador (sin la cadena aún).
- [ ] `device/deploy/install.sh --check` revisado (sintaxis y requisitos).
- [ ] Firmware del ESP32 flasheado y `bringup.py` en verde con todos los componentes.
- [ ] Banco local del agente en verde (42 comprobaciones).
- [ ] Cadena de conexión IoT recibida del compañero de Azure.

## Viernes — secuencia

### 0. Conectar (5 min)

- [ ] Fuente 5 V/3 A a la Pi.
- [ ] ESP32 por USB a la Pi.
- [ ] Cámara CSI con el cable flex (contactos hacia la placa).
- [ ] Servo y R307 con su fuente externa de 5 V y **tierra común**.
- [ ] Hotspot del teléfono encendido; laptop y Pi en la misma red.

### 1. Red y hora (5 min)

```bash
hostname -I
timedatectl status          # NTP sincronizado es obligatorio para los vencimientos
ping -c1 8.8.8.8
```

Si no hay hora correcta, las órdenes vencerán al instante.

### 2. Cámara (10 min)

```bash
rpicam-still -n --width 1280 --height 720 -o /tmp/prueba.jpg
ls -lh /tmp/prueba.jpg
```

- Si falla: revisar el cable flex y `dmesg | tail`.
- Si insiste: usar la webcam USB y `CASA_CAMERA_BACKEND=v4l2` (el contrato es el mismo).

### 3. Copiar el proyecto (5 min)

```bash
sudo mkdir -p /opt/casa-pi
sudo chown casa:casa /opt/casa-pi
# desde la laptop:
rsync -av --exclude .git --exclude secrets --exclude '*.db' \
  ./ casa@<ip-de-la-pi>:/opt/casa-pi/
```

### 4. Configuración (5 min)

```bash
sudo install -d -m 0700 /etc/casa-pi
sudo cp /opt/casa-pi/device/deploy/env.example /etc/casa-pi/agent.env
sudo nano /etc/casa-pi/agent.env      # pegar CASA_IOT_CONNECTION_STRING
sudo chmod 600 /etc/casa-pi/agent.env
```

Valores para la Pi:

```
CASA_TRANSPORT=iot
CASA_SERIAL_PORT=/dev/serial/by-id/usb-Silicon_Labs_CP2102_...
CASA_CAMERA_BACKEND=auto
CASA_DB_PATH=/var/lib/casa-pi/agent-state.db
```

### 5. Instalar (10 min)

```bash
cd /opt/casa-pi
./device/deploy/install.sh --check
sudo ./device/deploy/install.sh
```

Debe terminar con `active (running)`.

### 6. Verificar (10 min)

```bash
python3 device/tests/pi_readiness.py
ls -l /dev/serial/by-id/                     # placa detectada
journalctl -u casa-pi -n 50 --no-pager       # "Conectado a IoT Hub" y reportes
curl -s -o /dev/null -w '%{http_code}\n' https://i9n-home-karma26.azurewebsites.net/ready
```

En la app:

- [ ] La casa muestra estado fresco (no un valor por defecto).
- [ ] Encender/apagar la luz: cambio físico + confirmación.
- [ ] PIR: aparece movimiento.
- [ ] Huella: aparece `access / requested`.
- [ ] Puerta: el servo abre y cierra.
- [ ] Captura: foto visible, servida desde Blob privado.
- [ ] `GET /api/v1/commands/{commandId}` devuelve `executed`.

### 7. Evidencia (10 min)

- Foto de la app + la luz encendida en la misma toma.
- Captura de `journalctl` saneada.
- Captura de `GET /commands/{id}` con `executed`.
- Video corto de la puerta y de la huella.

## Si algo falla

| Síntoma | Causa probable | Acción |
|---|---|---|
| `deviceOffline` en la app | El agente no reporta v2 | `journalctl`; comprobar `CASA_TRANSPORT=iot` y la cadena |
| El serial no abre | Ruta `by-id` distinta | Usar `/dev/ttyUSB0` temporalmente |
| La cámara CSI no captura | Cable flex o `rpicam` ausente | `CASA_CAMERA_BACKEND=v4l2` + webcam |
| Órdenes vencidas | Reloj sin NTP | `sudo timedatectl set-ntp true` |
| Luz no conmuta | GPIO o LED mal cableado | `bringup.py` y repetir autotest |
| 503 de Home | App Service gratuito despertando | Esperar 60 s y repetir |

## Reversión

```bash
sudo systemctl disable --now casa-pi
```

No borrar `/var/lib/casa-pi/agent-state.db` sin revisar: conserva la revisión y el estado aplicado.
