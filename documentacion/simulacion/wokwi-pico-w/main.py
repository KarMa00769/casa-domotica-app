"""Casa domotica en Wokwi con Raspberry Pi Pico W (MicroPython).

La camara y el lector de huellas se representan con botones que entregan
un resultado de autorizacion. Esta simulacion no reconoce rostros ni huellas.
"""

from machine import ADC, Pin, PWM
from time import sleep_ms, ticks_diff, ticks_ms


# Entradas: usar numeros GPIO, no numeros de patilla fisica.
ldr = ADC(Pin(26))
pir = Pin(16, Pin.IN)
face_ok = Pin(17, Pin.IN, Pin.PULL_UP)
finger_ok = Pin(18, Pin.IN, Pin.PULL_UP)
arm_switch = Pin(19, Pin.IN, Pin.PULL_UP)
door_switch = Pin(20, Pin.IN, Pin.PULL_UP)

# Salidas.
servo = PWM(Pin(15))
servo.freq(50)
light_led = PWM(Pin(14))
light_led.freq(1000)
alarm_led = Pin(13, Pin.OUT)
open_led = Pin(12, Pin.OUT)

ACCESS_TIME_MS = 3000
BUTTON_GUARD_MS = 250
REPORT_EVERY_MS = 2000


def set_servo(degrees):
    """Pulso de 1-2 ms a 50 Hz para un servo de 0-180 grados."""
    pulse_us = 1000 + (degrees * 1000 // 180)
    servo.duty_u16(pulse_us * 65535 // 20000)


def light_brightness(adc_value):
    """El AO de la LDR de Wokwi aumenta cuando hay oscuridad."""
    low = 12000
    high = 47000
    if adc_value <= low:
        return 0
    if adc_value >= high:
        return 65535
    return (adc_value - low) * 65535 // (high - low)


set_servo(0)
open_led.off()
alarm_led.off()
light_led.duty_u16(0)

opened_at = None
last_face = 1
last_finger = 1
last_access = ticks_ms()
last_report = ticks_ms()
last_alarm = False
last_door = door_switch.value()
last_armed = arm_switch.value()

print("Casa domotica: simulacion Pico W iniciada")
print("F=rostro autorizado; H=huella autorizada")


while True:
    now = ticks_ms()

    # Iluminacion automatica: mas oscuridad -> mas brillo.
    light_value = ldr.read_u16()
    light_led.duty_u16(light_brightness(light_value))

    # El interruptor en posicion izquierda une GP19 con GND: armado.
    armed = arm_switch.value() == 0
    motion = pir.value() == 1
    alarm = armed and motion
    alarm_led.value(1 if alarm else 0)
    if alarm and not last_alarm:
        print("ALERTA: movimiento con seguridad armada")
    if last_alarm and not alarm:
        print("Alarma apagada")
    last_alarm = alarm

    # Solo el flanco de pulsacion abre. El tiempo de guarda evita duplicados.
    face = face_ok.value()
    finger = finger_ok.value()
    face_pressed = last_face == 1 and face == 0
    finger_pressed = last_finger == 1 and finger == 0
    if (face_pressed or finger_pressed) and ticks_diff(now, last_access) >= BUTTON_GUARD_MS:
        method = "rostro" if face_pressed else "huella"
        set_servo(90)
        open_led.on()
        opened_at = now
        last_access = now
        print("Acceso autorizado por " + method + "; cerradura abierta 3 s")
    last_face = face
    last_finger = finger

    if opened_at is not None and ticks_diff(now, opened_at) >= ACCESS_TIME_MS:
        set_servo(0)
        open_led.off()
        opened_at = None
        print("Cerradura desactivada")

    if door_switch.value() != last_door:
        last_door = door_switch.value()
        print("Puerta " + ("cerrada" if last_door == 0 else "abierta"))
    if arm_switch.value() != last_armed:
        last_armed = arm_switch.value()
        print("Seguridad " + ("armada" if last_armed == 0 else "desarmada"))

    if ticks_diff(now, last_report) >= REPORT_EVERY_MS:
        last_report = now
        print("LDR={} brillo={} PIR={} armada={} puerta_cerrada={}".format(
            light_value,
            light_brightness(light_value),
            int(motion),
            int(armed),
            int(door_switch.value() == 0),
        ))

    sleep_ms(30)
