# Raspberry virtual

Esta carpeta contiene los archivos para iniciar una Raspberry virtual en la Mac. El programa de la casa se llama `casa-pi` y está instalado **dentro de la máquina virtual**, en `/opt/casa-pi/`. En tu Mac, su código fuente está en [documentacion/device/raspberry-agent](../documentacion/device/raspberry-agent/README.md).

## Iniciar y entrar

En la terminal de la Mac:

```bash
~/integrador9nocuatri/rasberrypi4/iniciar-raspberry.sh
```

En otra terminal de la Mac, con la máquina encendida:

```bash
ssh -p 50022 domotica@127.0.0.1
```

Dentro de la Raspberry puedes consultar el programa y comprobar la conexión:

```bash
cd /opt/casa-pi
ls
probar-azure
casa-pi-sim status
```

Para apagar la máquina de forma ordenada, ejecuta `sudo poweroff` dentro de la Raspberry.

## Archivos principales

| Archivo | Para qué sirve |
|---|---|
| `iniciar-raspberry.sh` | Inicia la máquina virtual con QEMU. |
| `raspi4.img` | Disco de la máquina virtual, con Linux y los datos guardados. |
| `raspi4.img.xz` | Imagen comprimida de referencia; no se asume que incluya cambios posteriores del disco virtual. |
| `kernel8.img` y `bcm2710-rpi-3-b-plus.dtb` | Archivos de arranque que usa el script actual. |
| `bcm2711-rpi-4-b.dtb` | Archivo para Pi 4 que el script actual no utiliza. |
| `ssh` y `userconf.txt` | Archivos de aprovisionamiento; el script de QEMU no los incorpora automáticamente al disco. |

Aunque la carpeta se llama `rasberrypi4`, el script emula una **Pi 3**. Sirve para probar Linux y la lógica simulada; no reproduce la cámara CSI, los sensores ni los pines de una Pi 4 física. No compartas `userconf.txt`: contiene información de autenticación.
