# Casa domótica en Wokwi - Raspberry Pi Pico W

Este proyecto permite avanzar con la **lógica del prototipo** mientras preparas Proteus y la Raspberry Pi 4. Usa una Pico W porque Wokwi no incluye un modelo de Raspberry Pi 4. **La Pico W no sustituye a la Pi 4:** el programa MicroPython y los números GP de esta maqueta no se copian directamente a la Pi 4. La cámara CSI, el reconocimiento facial, el lector de huellas y Azure se integrarán después.

## Archivos

- `diagram.json`: piezas y cables del simulador.
- `main.py`: control de luz, alarma, cerradura y mensajes del monitor serie.

## Cómo ponerlo a funcionar

1. Abre [Wokwi](https://wokwi.com/) y crea un proyecto **Raspberry Pi Pico W con MicroPython**. Si solo ves una plantilla de Pico, puedes usarla y reemplazar el tipo de placa del JSON por `board-pi-pico-w`; el código utiliza GPIO compatibles.
2. Sustituye todo el contenido de `diagram.json` del proyecto por el archivo de esta carpeta.
3. Sustituye todo el contenido de `main.py` por el archivo de esta carpeta.
4. Inicia la simulación con **Start Simulation**. Abre el monitor serie: debe aparecer `Casa domotica: simulacion Pico W iniciada`.
5. Guarda el proyecto en tu cuenta de Wokwi si deseas conservar un enlace compartible.

No necesitas instalar bibliotecas adicionales: `machine` y `time` forman parte de MicroPython.

## Sensores, sustitutos y resultados

| Elemento del proyecto final | En Wokwi | Cómo probarlo |
|---|---|---|
| Luminosidad, 1 por zona | LDR con salida analógica AO | Haz clic en la LDR y cambia `lux`: con menos luz, el LED amarillo brilla más. |
| PIR, 1 por habitación vigilada | PIR de Wokwi | Haz clic en el PIR y pulsa **Simulate Motion**. |
| Cámara oficial CSI, 1 en el acceso | Botón verde `Rostro autorizado` | Pulsar el botón (o tecla `F`) simula un resultado positivo del reconocimiento. |
| Lector de huellas, 1 en el acceso | Botón azul `Huella autorizada` | Pulsar el botón (o tecla `H`) simula una coincidencia positiva. |
| Sensor magnético de puerta (opcional) | Interruptor `door_switch` | Izquierda = puerta cerrada; derecha = abierta. Solo reporta estado. |
| Control de seguridad | Interruptor `arm_switch` | Izquierda = alarma armada; derecha = desarmada. |
| Cerradura | Servo + LED verde | Una autorización gira el servo a 90°, enciende el LED 3 s y luego vuelve a 0°. |
| Iluminación | LED amarillo | Su brillo cambia con la LDR. |
| Alarma | LED rojo | Enciende si el PIR detecta movimiento y la alarma está armada. |

Los botones `Rostro autorizado` y `Huella autorizada` **no leen datos biométricos**; inyectan al programa el resultado que más adelante deberá entregar el sistema real. Por eso la prueba de Wokwi valida el comportamiento posterior a una autorización, no la seguridad del reconocimiento.

## Mapa exacto de conexiones

| Señal | Pin Pico W | Conexión del otro extremo |
|---|---|---|
| Luz | GP26 / ADC0 | `ldr:AO`; LDR VCC a 3V3 y GND a GND. |
| Movimiento | GP16 | `pir:OUT`; PIR VCC a 3V3 y GND a GND. |
| Rostro autorizado | GP17 | Botón a GND; resistencia pull-up interna. |
| Huella autorizada | GP18 | Botón a GND; resistencia pull-up interna. |
| Armar alarma | GP19 | Común del interruptor; izquierda a GND, derecha a 3V3. |
| Contacto de puerta | GP20 | Común del interruptor; izquierda a GND, derecha a 3V3. |
| Servo | GP15 | Señal PWM; V+ a VBUS y GND común **solo en la simulación**. |
| LED de luz | GP14 | Resistencia 220 Ω → ánodo LED; cátodo a GND. |
| LED de alarma | GP13 | Resistencia 220 Ω → ánodo LED; cátodo a GND. |
| LED de apertura | GP12 | Resistencia 220 Ω → ánodo LED; cátodo a GND. |

La LDR se alimenta a 3.3 V para mantener la salida AO dentro del rango del ADC de la Pico W. En el montaje real, el servo suele necesitar una fuente independiente; comparte GND con la placa y nunca alimentes un motor directamente desde un GPIO.

## Pruebas en orden

1. **Inicio:** deja `arm_switch` a la derecha. Deben estar apagados el LED rojo y el verde de apertura; el servo está en 0°.
2. **Luz:** cambia `lux` de 500 a 10 y después a 1000. El LED amarillo debe subir de brillo en 10 y bajar en 1000. Revisa `LDR=` y `brillo=` en el monitor serie.
3. **PIR desarmado:** con `arm_switch` a la derecha, pulsa `Simulate Motion`; el monitor muestra `PIR=1` pero el LED rojo sigue apagado.
4. **PIR armado:** mueve `arm_switch` a la izquierda y vuelve a activar el PIR; el LED rojo se enciende y aparece `ALERTA: movimiento con seguridad armada`.
5. **Rostro:** pulsa el botón verde o `F`; el servo va a 90°, el LED verde enciende 3 s y se registra acceso por rostro.
6. **Huella:** pulsa el botón azul o `H`; ocurre el mismo ciclo, registrado como huella.
7. **Puerta:** mueve `door_switch`; el monitor debe alternar `Puerta abierta` y `Puerta cerrada`. El sensor no se mueve automáticamente con el servo: representa un contacto físico separado.

## Paso posterior a Proteus y Raspberry Pi 4

En Proteus puedes reutilizar **los casos de prueba, las señales y la lógica**. Si tu edición permite simular Raspberry Pi mediante Visual Designer, su soporte se centra en control embebido y no en un sistema Linux completo. Para el proyecto final de Pi 4, convierte cada entrada/salida de este prototipo en un adaptador del agente Python: GPIO/PIR, sensor de luz con ADC si es analógico, cámara oficial por CSI, lector de huellas según el modelo y salida de puerta con controlador apropiado. La Pi 4 usa GPIO de 3.3 V.

## Fuentes técnicas

- [Hardware soportado por Wokwi](https://docs.wokwi.com/getting-started/supported-hardware)
- [Formato de `diagram.json`](https://docs.wokwi.com/diagram-format)
- [MicroPython en Wokwi](https://docs.wokwi.com/guides/micropython)
- [LDR de Wokwi](https://docs.wokwi.com/parts/wokwi-photoresistor-sensor)
- [PIR de Wokwi](https://docs.wokwi.com/parts/wokwi-pir-motion-sensor)
- [Servo de Wokwi](https://docs.wokwi.com/parts/wokwi-servo)
- [Alcance de Raspberry Pi en Proteus](https://www.labcenter.com/visualdesigner/raspberry-pi/)
