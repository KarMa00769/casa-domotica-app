# Arquitectura de archivos de la Raspberry Pi

**Proyecto:** casa domótica del integrador  
**Equipo objetivo:** Raspberry Pi 4  
**Estado actualizado al 26 de octubre de 2026:** agente simulado implementado e instalado en QEMU. Hardware real e integraciones completas de nube pendientes. Ver [operacion](../device/raspberry-agent/OPERACION.md).

Este documento indica qué archivos se prepararán para la Raspberry Pi, qué función tendrá cada módulo y dónde se instalará en Linux. La primera maqueta contempla una zona de iluminación, una habitación vigilada y una entrada.

En `documentacion/device/raspberry-agent/` ya existen los modulos del agente simulado, la configuracion, las pruebas y la unidad systemd. La carpeta `rasberrypi4/` contiene una imagen y un script de QEMU; no es el paquete final que se copiará a la Raspberry física.

## 1. Estructura del agente

El código fuente se preparará en `documentacion/device/raspberry-agent/`. Un solo proceso Python 3, `casa-pi`, usará la misma lógica de control en modo `simulado` y `real`. Cambiarán únicamente los adaptadores de hardware.

```text
raspberry-agent/
├── README.md                       Diseño y operación
├── pyproject.toml                  Paquete Python y dependencias
├── .env.example                    Nombres de variables, sin credenciales reales
├── config/
│   ├── device.example.toml         Dispositivo, zonas, intervalos y modo
│   └── hardware.example.toml       GPIO BCM, buses y módulos físicos
├── src/casa_pi/
│   ├── __main__.py                  Entrada y apagado ordenado
│   ├── settings.py                  Carga y validación de configuración
│   ├── models.py                    Lecturas, eventos, órdenes y estado
│   ├── agent.py                     Coordinación de tareas
│   ├── health.py                    Estado y fallos del proceso
│   ├── sensors/
│   │   ├── light.py                 Lectura de luminosidad
│   │   ├── motion.py                Lectura y filtrado del PIR
│   │   └── fingerprint.py           Resultado del lector de huellas
│   ├── camera/
│   │   └── manager.py               Captura y uso exclusivo de la cámara
│   ├── control/
│   │   ├── lighting.py              Iluminación automática y manual
│   │   ├── security.py              Modo armado y eventos de movimiento
│   │   ├── access.py                Validación y pulso de apertura
│   │   └── commands.py              Despacho y resultado de órdenes
│   ├── hardware/
│   │   ├── ports.py                 Interfaces de sensores y actuadores
│   │   ├── simulated.py             Entradas y salidas para QEMU
│   │   └── real/                    Controladores del hardware elegido
│   ├── transport/
│   │   ├── iot.py                   Conexión con IoT Hub
│   │   └── images.py                Carga autorizada de capturas
│   └── persistence/
│       └── sqlite.py                Configuración, cola e IDs ejecutados
├── simulator/
│   ├── inputs.example.json         Valores de prueba
│   └── control.py                   Cambio de entradas simuladas
├── deploy/
│   └── casa-pi.service              Servicio systemd
└── tests/
    ├── test_lighting.py            Umbrales y modo manual
    ├── test_access.py              Vigencia y órdenes repetidas
    └── test_simulation.py          Lecturas y eventos simulados
```

El arbol conserva la organizacion objetivo. Ya existe una primera implementacion simulada; las pruebas se concentran en `tests/test_agent.py`. Las integraciones aun pendientes se detallan en OPERACION.md. Los controladores de `hardware/real/` se concretarán cuando se elijan el sensor de luz, el PIR, el lector de huellas, la cámara y el mecanismo de puerta.

## 2. Función de cada grupo

### Arranque y configuración

- `pyproject.toml` declara el paquete y sus dependencias.
- `__main__.py` inicia el proceso, atiende señales y cierra los recursos de forma ordenada.
- `settings.py` valida `device.toml`, `hardware.toml` y las variables de entorno.
- `models.py` define los datos que comparten los módulos; `agent.py` coordina sus ciclos; `health.py` registra el estado y los fallos.
- Los archivos `*.example.toml` son plantillas. La configuración activa estará fuera del código instalado.

### Sensores y control local

- `sensors/light.py` muestrea y valida la luminosidad; `control/lighting.py` aplica el modo automático con dos umbrales para evitar parpadeo o conserva una orden manual.
- `sensors/motion.py` filtra cambios del PIR; `control/security.py` genera eventos de movimiento según el modo armado efectivo.
- `sensors/fingerprint.py` transforma el identificador de coincidencia en un intento de acceso. La Raspberry no guarda imágenes de huellas.
- `camera/manager.py` coordina las capturas para que una sola tarea use la cámara a la vez.
- `control/access.py` comprueba el destino, la vigencia y el `commandId` de `OpenDoor` antes de accionar la cerradura. `control/commands.py` despacha las órdenes y registra sus resultados.

### Hardware, nube y persistencia

- `hardware/ports.py` define las interfaces; `hardware/simulated.py` permite ensayar en QEMU; `hardware/real/` contendrá los controladores físicos.
- `transport/iot.py` mantiene la conexión saliente con IoT Hub, publica telemetría y recibe órdenes y configuración. `transport/images.py` sube capturas mediante autorización limitada.
- `persistence/sqlite.py` conserva la última configuración aplicada, una cola acotada de eventos pendientes y los identificadores de órdenes ejecutadas.
- `simulator/` contiene controles de prueba; `tests/` verifica las reglas principales; `deploy/casa-pi.service` inicia y reinicia el agente mediante `systemd`.

## 3. Distribución de archivos dentro de Linux

| Ruta en la Raspberry | Contenido y uso |
|---|---|
| `/opt/casa-pi/` | Código del agente y entorno virtual de Python. |
| `/etc/casa-pi/device.toml` | Identificador, modo `simulado` o `real`, zonas, habitaciones e intervalos. |
| `/etc/casa-pi/hardware.toml` | GPIO BCM, buses y modelos físicos seleccionados. |
| `/etc/casa-pi/secrets.env` | Credenciales del dispositivo, con permisos restringidos y fuera del repositorio. |
| `/var/lib/casa-pi/agent.db` | SQLite: configuración aplicada, eventos pendientes e IDs de órdenes ejecutadas. |
| `/var/lib/casa-pi/simulator.json` | Entradas de prueba, solo en modo simulado. |
| Unidad `systemd` | Arranque automático y reinicio si falla el proceso. |
| `journalctl -u casa-pi` | Registros del servicio, sin secretos ni imágenes. |

La separación entre `/opt`, `/etc` y `/var/lib` permite actualizar el código sin mezclarlo con credenciales o datos que deben persistir entre reinicios.

## 4. Flujo de ejecución

1. `systemd` carga las credenciales y ejecuta `casa-pi`.
2. `settings.py` valida la configuración; `agent.py` crea los adaptadores del modo elegido.
3. Los sensores entregan lecturas. `lighting.py` ajusta las luces y publica el estado realmente aplicado; `motion.py` y `security.py` producen eventos cuando corresponde.
4. Un resultado de huella o una captura facial inicia una solicitud de autorización remota. La coincidencia local **no abre** la puerta.
5. Solo una orden `OpenDoor` autenticada, vigente, dirigida a este dispositivo y no ejecutada permite a `access.py` accionar el mecanismo una vez. SQLite registra el `commandId` para impedir un segundo pulso si la orden se repite.
6. Si falla internet, la iluminación automática continúa con la última configuración aplicada y los eventos entran en una cola acotada. El acceso biométrico permanece cerrado hasta recibir autorización válida.

## 5. Despliegue y límites

El orden de construcción propuesto es: configuración y adaptadores simulados; luz, PIR y salidas; SQLite e IoT Hub; huella y cámara; controladores físicos; servicio `systemd` y pruebas completas.

QEMU valida Linux, Python, archivos, SSH y lógica simulada. El script actual ejecuta una máquina `raspi3b`, aunque la carpeta se llame `rasberrypi4`; por ello no valida los GPIO, la cámara CSI ni las conexiones eléctricas de una Pi 4 física.

Antes de implementar `hardware/real/` se deben elegir los modelos concretos, verificar alimentación y señales compatibles con GPIO de **3.3 V**, y definir el mapa BCM. Una LDR analógica requiere un convertidor ADC externo. La cámara oficial usa CSI; un motor o cerradura no debe alimentarse directamente desde un GPIO. Un contacto magnético de puerta es opcional: sin él se conoce la orden enviada al mecanismo, pero no la posición física de la puerta.

## Documentos relacionados

- `documentacion/device/raspberry-agent/README.md`: diseño original del agente.
- `documentacion/docs/raspberry-pi-integracion.md`: hardware, integración y límites de QEMU.
- `documentacion/docs/contratos.md`: contratos de eventos y órdenes.
