# Cableado de la placa de E/S (ESP32 DevKit V1)

Guía para alguien de sistemas, no de electrónica. Sigue el orden y no energices hasta
terminar el checklist final.

## 1. Reglas de oro

1. **Desconecta el USB antes de cablear.** Todo se conecta en frío.
2. **El ESP32 es de 3.3 V.** Un GPIO que reciba 5 V se daña. Los únicos pines que llevan
   5 V son **VIN** (o `5V`) y el conector USB.
3. **GND es negro o marrón. VCC es rojo.** Si un cable no es rojo ni negro, es señal.
   Nunca confíes solo en el color: lee la etiqueta del módulo.
4. **Todas las tierras van juntas.** ESP32, servo, R307 y fuente externa comparten GND.
   Sin tierra común, todo se comporta de forma errática.
5. **Un componente a la vez.** Cablea, ejecuta `bringup.py`, y solo si pasa sigue con el
   siguiente. Así sabes exactamente qué falló.

## 2. Pines que vamos a usar

Están impresos en la placa. **No te guíes por la posición física**: dos clones de 30 pines
pueden tener el mismo pin en distinto lugar. Busca la etiqueta.

| Etiqueta en la placa | Nombre real | Uso |
|---|---|---|
| `3V3` | 3.3 V | LDR y DHT11 |
| `GND` | Tierra | Todo |
| `VIN` o `5V` | 5 V del USB | PIR y R307 |
| `D33` / `33` | GPIO33 | LED |
| `D27` / `27` | GPIO27 | PIR OUT |
| `D34` / `34` | GPIO34 | LDR (solo entrada) |
| `D26` / `26` | GPIO26 | DHT11 DATA |
| `D13` / `13` | GPIO13 | Servo señal |
| `D16` / `RX2` | GPIO16 | R307 TX (con divisor) |
| `D17` / `TX2` | GPIO17 | R307 RX |
| `D32` / `32` | GPIO32 | Botón de enrolamiento |

**Nunca uses** `D6`–`D11` (flash) ni metas 5 V en `3V3`.

## 3. Componente por componente

### LED (la "luz")

```
GPIO33 ──[ resistencia 220–330 Ω ]──▶|── GND
                                     LED
```

- Pata **larga** del LED (ánodo) hacia la resistencia y GPIO33.
- **D25 quedó dañado en el montaje: no lo uses.**
- Pata **corta** y lado plano (cátodo) a GND.
- La resistencia va en serie, no en paralelo.
- Si no enciende, dale la vuelta al LED; si aún no, revisa la resistencia.

**Nunca:** LED directo entre 5 V y GND sin resistencia (se quema), ni el otro extremo a VCC/VIN/3V3.

> Nota de montaje: durante el armado, un LED conectado por error a una línea de alimentación dañó el GPIO25. El firmware ya usa D33 y no vuelve a excitar D25.

### PIR HC-SR501 (movimiento)

| PIR | ESP32 |
|---|---|
| VCC | **VIN (5 V)** |
| OUT | GPIO27 |
| GND | GND |

- El jumper de la placa: ponlo en **L** (una sola detección, no repetitiva).
- Potenciómetro de tiempo al mínimo y sensibilidad a la mitad.
- Al energizar tarda **30–60 s** en estabilizarse; ignora los primeros movimientos.
- OUT entrega 3.3 V, así que es seguro para el GPIO.

### LDR (luz ambiental)

```
3V3 ──[ LDR ]──┬── GPIO34
               │
            [ 10 kΩ ]
               │
              GND
```

- El LDR no tiene polaridad: da igual qué pata va a 3V3.
- La unión LDR–resistencia es la que va a GPIO34.
- **Nunca** alimentes el divisor con 5 V: el ADC leería más de 3.3 V y se daña.
- Tapa el LDR con la mano y el valor debe bajar; ilumínalo y debe subir.

### DHT11 (temperatura/humedad, 4 patas)

Visto de frente, con la rejilla hacia ti y las patas hacia abajo:

| Pata | Señal | ESP32 |
|---|---|---|
| 1 | VCC | 3V3 |
| 2 | DATA | GPIO26 |
| 3 | NC | **sin conectar** |
| 4 | GND | GND |

- Añade **10 kΩ entre la pata 1 y la pata 2** (pull-up). El ESP32 activa su pull-up
  interno (~45 kΩ), así que en cables cortos funciona sin la resistencia externa; si la
  pones, debe ir entre VCC y DATA, nunca entre DATA y GND, y debe ser de 10 kΩ (no la de
  220–330 Ω del LED).
- **Si al energizar el DHT11 se calienta, desconecta de inmediato:** está invertido.
  Algunos fabricantes cambian el orden; si el tuyo trae otra serigrafía, avísame.

### Servo (puerta)

| Cable del servo | Va a |
|---|---|
| Marrón o negro | **GND** (común con el ESP32) |
| Rojo | **+5 V de la fuente externa** |
| Naranja, amarillo o blanco | GPIO13 (señal) |

- **Nunca** alimentes el servo desde `3V3` ni desde el USB del ESP32: los picos de
  corriente reinician o dañan la placa. Un mini servo (MOT-100/SG90) puede moverse desde
  VIN, pero en cuanto conectes el R307 pasa el servo a la fuente externa: los dos juntos
  superan lo que el puerto USB entrega con margen.
- La fuente externa de 5 V y el ESP32 deben compartir GND.
- Si tiembla o se reinicia la placa, pon un capacitor de 470–1000 µF entre +5 V y GND
  cerca del servo.

### R307 (huella, conector de 6 pines)

El lector de este proyecto trae **6 cables**: rojo, negro, amarillo, blanco, azul y verde.
Solo se usan cuatro.

| Cable | Función | Va a |
|---|---|---|
| Rojo | VCC | **3V3** (verificado en este módulo) |
| Negro | GND | GND |
| Amarillo | TX del lector | **RX2 / GPIO16** |
| Blanco | RX del lector | **TX2 / GPIO17** |
| Azul | Touch | **sin conectar** |
| Verde | 3.3 V (bypass del regulador) | **sin conectar** |

- **TX y RX se cruzan**: el TX del lector entra al RX del ESP32 (GPIO16), y el RX del
  lector sale del TX del ESP32 (GPIO17). En la placa los verás rotulados como `RX2` y `TX2`.
- Este módulo concreto funciona alimentado desde **3V3** y su TX ya es de 3.3 V, así que el
  amarillo va **directo** al GPIO16. **No lo pases a 5 V sin confirmar el modelo**: si fuera
  un AS608, 5 V lo daña.
- Si en otro módulo el TX entrega 5 V, mide primero y usa el divisor:

```
TX (5 V) ──[ 1 kΩ ]──┬── GPIO16
                     │
                  [ 1.8 kΩ ]
                     │
                    GND
```

- El verde es la **entrada** de 3.3 V para saltarse el regulador, no una salida. Conectarlo
  a 5 V daña el lector.
- Consume hasta ~120 mA; el regulador de 3.3 V del ESP32 lo soporta, pero si la placa se
  reinicia al capturar, alimenta el lector desde una fuente externa de 3.3 V.
- Verificado: enrolamiento en plantilla 1 y reconocimiento con confianza 155.

### Botón de enrolamiento (opcional)

```
GPIO32 ──[ botón ]── GND
```

- Sin resistencia: el ESP32 usa su pull-up interno.
- Mantener 3 s entra en modo enrolamiento.

## 4. Orden de montaje (con prueba después de cada paso)

```bash
# 1. LED
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py
# 2. LDR
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py
# 3. PIR
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py --pir
# 4. DHT11
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py
# 5. Servo (con fuente externa)
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py
# 6. R307 (con divisor)
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py --enroll
$HOME/.local/share/casa-domotica/venv/bin/python device/tests/bringup.py --finger
```

Cada ejecución imprime `PASS` o `FAIL` por componente y una pista de cableado.

## 5. Checklist antes de conectar el USB

- [ ] Ningún cable de 5 V toca un GPIO (solo `VIN`).
- [ ] `3V3` solo alimenta LDR y DHT11.
- [ ] Todas las tierras están unidas (ESP32, servo, R307, fuente externa).
- [ ] El LED tiene su resistencia.
- [ ] El divisor del R307 está entre el TX del lector y GPIO16, con la pata media a GPIO16.
- [ ] El LDR se alimenta de `3V3`, no de 5 V.
- [ ] El servo va a la fuente externa, no al ESP32.
- [ ] No hay cables sueltos tocando `3V3` y `GND` a la vez.
- [ ] Nada conectado a `D6`–`D11`.

## 6. Cómo comprobar con multímetro (si tienes)

1. **Continuidad** (placa desconectada): punta en cada cable y en la pata del módulo.
   Debe pitar solo donde corresponde.
2. **Voltaje** (USB conectado, sin módulos): `3V3`–`GND` ≈ 3.3 V y `VIN`–`GND` ≈ 5 V.
3. **Divisor del R307**: con el lector alimentado, mide entre GPIO16 y GND; debe estar
   alrededor de 3.2 V, nunca 5 V.
4. **Cortocircuito**: con la placa desconectada, continuidad entre `3V3` y `GND` no debe
   pitar.

## 7. Errores típicos y qué pasa

| Error | Consecuencia | Cómo detectarlo |
|---|---|---|
| 5 V en un GPIO | GPIO dañado o placa muerta | No arranca o ese pin no responde |
| `3V3` y `GND` invertidos en un módulo | Módulo quemado | Se calienta al instante |
| Servo desde `3V3` | Reinicios y brownouts | La placa se reinicia al mover el servo |
| Falta de tierra común | Lecturas erráticas, servo loco | Todo falla a la vez |
| TX/RX sin cruzar | El R307 no responde | `fp: 0` en el autotest |
| Divisor al revés | GPIO16 recibe 5 V | Riesgo de daño |
| LDR a 5 V | ADC fuera de rango | Lecturas siempre al máximo |
| DHT11 invertido | Se calienta | Desconectar de inmediato |

Ante cualquier duda: **desconecta el USB y pregunta antes de energizar**. Es más barato
preguntar que reponer la placa.
