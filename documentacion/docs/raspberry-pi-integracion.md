# Raspberry Pi 4: información de integración para la casa domótica

Estado al 23 de octubre de 2026. Esta guía reúne las decisiones del hardware, el agente de la Raspberry, el prototipo de Wokwi y los contratos con el integrador. Las conexiones GPIO físicas siguen pendientes de elegir los modelos concretos de sensor y actuador.

## 1. Qué equipo cumple cada función

| Entorno | Equipo | Qué valida | Qué queda fuera |
|---|---|---|---|
| Maqueta de Wokwi | Raspberry Pi Pico W con MicroPython | Reglas de luz, PIR/alarma, indicadores y secuencia temporal del servo | Linux, cámara CSI, biometría, IoT Hub y seguridad de acceso real. |
| Guía de Proteus | Arduino Uno simulado | Conexiones y comportamiento equivalente de entradas y salidas | No ejecuta el agente Python de la Pi 4 ni la cámara oficial. |
| QEMU local | Máquina `raspi3b` con una imagen preparada para Raspberry Pi | Linux, Python, archivos, proceso y SSH | El script actual emula **Pi 3**, aunque la carpeta e imagen se llamen `rasberrypi4`; no valida los GPIO ni cámara de la Pi 4 física. |
| Montaje final | Raspberry Pi 4 + cámara oficial | Integración de sensores, cámara CSI, red y actuadores reales | Depende de comprar/elegir módulos y comprobar alimentación y voltajes. |

No se migra `main.py` de Wokwi a la Pi 4 cambiando el nombre de la placa: Pico W es un microcontrolador con MicroPython; Pi 4 es una computadora Linux. Se conservan los **casos de uso y pruebas** y se implementan controladores nuevos en el agente Python 3.

## 2. Inventario para la primera maqueta

Base acordada: **una zona de iluminación, una habitación vigilada y una entrada**. Multiplicar el sensor de luz por zona y el PIR por habitación cuando se defina el tamaño de la casa.

| Elemento | Cantidad base | Papel en la Pi 4 | Estado del modelo |
|---|---:|---|---|
| Sensor de luminosidad digital | 1 | Medir la luz de la zona para modo automático. Interfaz según módulo, por ejemplo I²C. | Por elegir. Alternativa LDR analógica + ADC externo; la Pi 4 no lee voltaje analógico directamente por GPIO. |
| PIR | 1 | Señal digital de movimiento asociada a la habitación. | Por elegir; comprobar voltaje de salida y tiempo de retención. |
| Cámara oficial Raspberry Pi | 1 | Captura facial, evidencia y video; conexión CSI. | El usuario ya dispone de una cámara oficial; verificar modelo y detección en la Pi. |
| Lector de huellas | 1 | Entregar identificador de coincidencia para solicitar autorización. | Añadido al diseño por decisión del usuario; elegir modelo, protocolo y tensión. |
| Contacto magnético de puerta | 0 o 1 | Confirmar puerta abierta/cerrada. | Opcional. Sin él solo se conoce la orden al mecanismo, no la posición física. |
| LED de iluminación + resistencia/controlador | 1 por zona | Maqueta de luz; una lámpara real requiere controlador adecuado. | Según montaje. |
| LED de alarma | 1 | Indicador local de movimiento con seguridad armada. | Presente en prototipos; un buzzer sería una ampliación. |
| Servo o mecanismo de cerradura | 1 | Representar o accionar apertura por tiempo limitado. | Elegir modelo y fuente aparte antes de conectar. |
| Fuente y módulos auxiliares | Según selección | Alimentación, adaptación de nivel y ADC si se elige LDR. | Pendiente. |

### Reglas eléctricas

- Los GPIO de la Pi 4 trabajan a **3.3 V**. Comprobar alimentación y voltaje de salida de cada módulo; no conectar una salida de 5 V directamente al GPIO.
- La cámara oficial usa el conector **CSI**, no los pines GPIO.
- Una LDR analógica necesita un **convertidor analógico-digital**; un sensor de luz digital evita ese componente.
- Alimentar el servo/actuador según su ficha, con controlador si corresponde. Compartir referencia GND con la Pi cuando exista señal de control, sin alimentar motores desde un GPIO.
- Definir la numeración **BCM GPIO** y el cableado final solo después de elegir modelos, fuente y esquema físico. Los GP12-GP26 de Wokwi y D2-D11 de la guía de Proteus **no** son el mapa de Pi 4.

## 3. Qué demuestra hoy el prototipo Wokwi

Archivos incorporados al integrador: [diagrama](../simulacion/wokwi-pico-w/diagram.json), [programa](../simulacion/wokwi-pico-w/main.py) y [guía de uso](../simulacion/wokwi-pico-w/README.md).

| Evento de prueba | Comportamiento actual | Equivalente buscado en Pi 4 |
|---|---|---|
| Disminuye la luz | Aumenta brillo de LED amarillo usando LDR/ADC de la Pico. | Sensor de luz por zona y control local automático/manual con dos umbrales para evitar parpadeo. |
| PIR detecta movimiento | LED rojo solo si el interruptor de seguridad está armado; mensaje serie. | Evento `MotionDetected` con habitación, hora y **modo aplicado**; incidente creado por Seguridad si procede. |
| Botón `Rostro autorizado` o `Huella autorizada` | Servo gira 90° durante 3 s y vuelve a 0°. | La Pi captura/recibe coincidencia, solicita autorización remota y **solo abre tras recibir una orden `OpenDoor` válida**. |
| Interruptor de puerta | Reporta abierta/cerrada manualmente. | Contacto magnético opcional que confirma posición física. |

El botón de Wokwi **finge que la autorización ya ocurrió**. No debe copiarse su apertura directa al sistema final. La duración de 3 s y los umbrales de luz son valores de demostración; en el montaje real se calibran y configuran.

## 4. Programa que debe vivir en la Raspberry Pi 4

Se diseñó un proceso Python 3 llamado `casa-pi`, supervisado por `systemd`, con dos adaptadores de hardware: `simulado` y `real`. El plano de carpetas está en [el agente de Raspberry](../device/raspberry-agent/README.md); desde el 26 de octubre ya existe la base ejecutable simulada, instalada como servicio en QEMU. El estado de cada funcion y las integraciones pendientes estan en [OPERACION.md](../device/raspberry-agent/OPERACION.md).

Responsabilidades del agente:

1. Leer y validar luminosidad, PIR y resultado de huella; asociar cada lectura a zona o habitación.
2. Aplicar iluminación automática o manual y reportar el estado **realmente aplicado**.
3. Mantener el modo efectivo de seguridad y emitir movimiento cuando corresponda.
4. Gestionar la cámara con un único propietario para capturas y, después, video. En simulación usar una imagen de prueba.
5. Enviar telemetría y eventos a Azure IoT Hub mediante MQTT/TLS; recibir métodos directos y configuración persistente del dispositivo.
6. Conservar en SQLite la configuración aplicada, una cola acotada de eventos pendientes y los `commandId` ejecutados.
7. Aceptar `OpenDoor` solo si la orden está dirigida al dispositivo correcto, no ha vencido, no fue ejecutada y viene por el canal autenticado. Registrar resultado antes de permitir repeticiones.
8. Reiniciar automáticamente con `systemd`, registrar fallos sin guardar secretos ni imágenes en el log y continuar operación local de iluminación con la última configuración aplicada si se pierde internet.

Rutas propuestas dentro de Linux: `/opt/casa-pi/` (código), `/etc/casa-pi/device.toml` (modo y zonas), `/etc/casa-pi/hardware.toml` (buses/GPIO), `/etc/casa-pi/secrets.env` (credenciales fuera del repo), `/var/lib/casa-pi/agent.db` (estado/cola) y `journalctl -u casa-pi` (logs). Muestreo inicial propuesto: luz y PIR cada 1 s, resumen cada 30 s; ajustar al medir la maqueta y las cuotas.

## 5. Flujos que conectan Pi, backend y aplicación

### Luz

La app solicita cambio a Home API; Home autoriza y crea `commandId`; IoT Hub entrega `SetLight` o configuración de modo/umbrales; la Pi aplica y responde `CommandResult`; Home actualiza estado y SignalR informa a la app. La app distingue **solicitado** de **ejecutado**.

### Movimiento y alarma

Seguridad envía el modo armado a través de Home e IoT Hub. El PIR produce `MotionDetected` con `roomId`, hora UTC, versión de configuración y modo efectivo al instante de detección. Home valida el dispositivo y registra el evento; Seguridad crea el incidente cuando procede. Captura, análisis y correo son pasos posteriores y no deben impedir que se registre el movimiento.

### Acceso por rostro o huella

La cámara detecta/captura un rostro o el lector produce un identificador de huella. La Pi crea `attemptId` y vencimiento; la captura facial se sube a Blob privado mediante autorización específica. Seguridad identifica y verifica el permiso vigente. Si autoriza, Home envía `OpenDoor` con `commandId`, `attemptId`, `expiresAtUtc` y `durationMs`. La Pi rechaza orden vencida o repetida, acciona una vez, cierra y reporta `CommandResult`. Sin internet o autorización confiable, **no abre por biometría**. La Pi no conserva imágenes de huellas.

Contrato propuesto de apertura (ver [contratos](contratos.md) para el resto):

```json
{
  "commandId": "uuid-orden",
  "type": "OpenDoor",
  "attemptId": "uuid-intento",
  "issuedAtUtc": "2026-10-23T18:00:00Z",
  "expiresAtUtc": "2026-10-23T18:00:08Z",
  "payload": {"doorId": "principal", "durationMs": 1500}
}
```

Las fechas y 1500 ms del ejemplo son ilustrativos. Una respuesta perdida deja la orden en estado `unknown` hasta reconciliarla; no se repite la apertura automáticamente.

## 6. Azure: estado relevante para la Pi

El inventario del 22 de octubre de 2026 está en [recursos Azure](azure-recursos.md). IoT Hub F1 `i9n-karma-iothub` y el dispositivo de prueba `raspberry-sim` están creados. Storage privado `sti9nkarma26` y su contenedor `captures` también existen. Las APIs y Functions están creadas, **sin código desplegado ni conexión operativa del agente**. Service Bus Standard, la VM de video/TURN y el acceso limitado a Face Identify/Verify siguen pendientes. No incluir claves ni cadenas de conexión en documentos o repositorios.

## 7. Arranque y comprobaciones de la Raspberry

### En la Pi 4 física

1. Instalar Raspberry Pi OS adecuado, configurar usuario/red y habilitar SSH con Raspberry Pi Imager o `raspi-config`.
2. Conectarse desde la Mac con `ssh usuario@IP_DE_LA_PI`. Comprobar `cat /etc/os-release`, `uname -m` y acceso a red.
3. Conectar la cámara oficial al CSI con el equipo apagado; comprobar el modelo/cable y detectar cámaras con `rpicam-hello --list-cameras`. Capturar una imagen de prueba con `rpicam-still -o prueba.jpg` si esas herramientas están disponibles en la versión instalada.
4. Probar **un módulo a la vez** con el voltaje verificado: primero PIR y luz, después salida LED/servo, luego huella y contacto de puerta.
5. Instalar el agente Python cuando exista, configurar identificador de dispositivo/secretos fuera del repo y comprobar el servicio con `systemctl status casa-pi` y `journalctl -u casa-pi`.

### QEMU local de este proyecto

El script existente está en `~/integrador9nocuatri/rasberrypi4/iniciar-raspberry.sh`. Arranca `qemu-system-aarch64 -M raspi3b` y reenvía SSH del puerto local `50022` al 22 de la VM. Para iniciarlo: `~/integrador9nocuatri/rasberrypi4/iniciar-raspberry.sh`; para entrar: `ssh -p 50022 domotica@127.0.0.1`. No asumir que esa VM prueba Raspberry Pi 4, sus periféricos físicos ni la cámara CSI. La imagen es grande; no agregarla al repositorio.

## 8. Orden práctico de implementación

1. Cerrar cantidades de zonas/habitaciones y seleccionar modelos: luz, PIR, huella, cámara exacta, servo/cerradura, fuente y contacto opcional.
2. Dibujar esquema eléctrico de Pi 4 con pines BCM definitivos, niveles de tensión, alimentación y GND común; medir salidas de módulos antes de conectarlas.
3. Crear configuración y puertos del agente Python; implementar primero adaptadores simulados. Reutilizar como pruebas los escenarios de Wokwi.
4. Implementar luz/PIR y salidas; calibrar umbrales, antirrebote y modo manual/automático en hardware.
5. Añadir persistencia SQLite y IoT Hub; validar reconexión, telemetría, método `SetLight` y estado aplicado.
6. Incorporar cámara oficial y lector de huellas; validar captura, intentos, permisos remotos y `OpenDoor` con caducidad e idempotencia.
7. Empaquetar como servicio `systemd`; ensayar reinicio, desconexión, caída de backend, orden duplicada y fallo de cámara.
8. Integrar app y backend. Face Identify/Verify requiere comprobar autorización del servicio antes de prometer acceso facial completo; el video en vivo se implementa después de las capturas.

**Criterio de terminación del primer recorrido:** cambiar una luz desde la app, confirmar en la Pi el estado aplicado y verlo reflejado en la app. Después: armar seguridad, disparar PIR, registrar incidente; finalmente, autorizar un intento de acceso y demostrar que órdenes vencidas o repetidas no abren.

## Fuentes oficiales de hardware y herramientas

- [GPIO y hardware Raspberry Pi](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html)
- [Software de cámara Raspberry Pi](https://www.raspberrypi.com/documentation/computers/camera_software.html)
- [SSH en Raspberry Pi OS](https://www.raspberrypi.com/documentation/computers/remote-access.html)
- [Hardware soportado por Wokwi](https://docs.wokwi.com/getting-started/supported-hardware)
- [Alcance de Raspberry Pi en Proteus](https://www.labcenter.com/visualdesigner/raspberry-pi/)
