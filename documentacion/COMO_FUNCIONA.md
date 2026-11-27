# Cómo se conecta la casa con Azure

La Raspberry lee los sensores y controla los dispositivos de la casa. Azure IoT Hub es el servicio con el que se comunica: recibe sus mensajes y le entrega órdenes. Después, otros programas del proyecto tendrán que leer esos mensajes y trabajar con ellos.

## Cuando la casa envía información

Por ejemplo, si el sensor detecta movimiento:

```text
Sensor de movimiento → Raspberry → IoT Hub → Backend o Functions → App y alertas
```

1. La Raspberry detecta el movimiento y envía un evento a IoT Hub.
2. El backend o una Azure Function deberá recibirlo y decidir qué hacer.
3. Si corresponde, podrá guardar el evento y avisar a la aplicación o solicitar un correo.

**IoT Hub no reparte automáticamente los mensajes a todos los servicios.** Hay que programar y conectar esos pasos. Que el mensaje llegue al Hub tampoco significa que ya esté guardado en la base de datos o que la app lo haya recibido.

## Cuando una persona usa la app

```text
App → Backend → IoT Hub → Raspberry → Luz
                                  └→ Confirmación → Backend → App
```

Por ejemplo, una persona solicita encender la luz. El backend deberá comprobar sus permisos y enviar la orden por IoT Hub. La Raspberry aplica el cambio y comunica el resultado. La app debe distinguir una orden solicitada de una luz confirmada como encendida.

## Para qué sirve cada parte

| Parte | Función en el proyecto |
|---|---|
| Raspberry y `casa-pi` | Lee sensores, controla dispositivos y se comunica con Azure. |
| IoT Hub | Comunica la Raspberry con los servicios de Azure. |
| Backend .NET | Gestionará usuarios, permisos, consultas y órdenes de la app. |
| Azure Functions | Procesarán eventos y automatizaciones. |
| Azure SQL | Guardará información e historial cuando se implemente la integración. |
| Blob Storage | Guardará imágenes y capturas de forma privada. |
| Azure Vision y Face | Se planean para analizar imágenes y apoyar el acceso facial. |
| Azure Communication Services | Se planea para enviar avisos por correo. |
| App móvil | Permitirá consultar la casa y solicitar acciones. |

Las imágenes y capturas usan Blob privado con autorización. El video en vivo usa sesiones HLS privadas, no IoT Hub.

## Qué se ha probado y qué falta

El **26 de octubre de 2026** se confirmó que el agente histórico de la Raspberry virtual se conectó a IoT Hub, envió eventos y recibió órdenes para una luz simulada. Esa prueba corresponde al agente de `device/raspberry-agent` y no demuestra por sí sola la integración actual.

Al **26 de noviembre de 2026**:

- Identity, Home, Security, Notifications y Assistant están implementados y desplegados en Azure.
- La app Expo está conectada a las APIs reales y las pruebas locales pasan.
- Existe un agente nuevo en `device/agent` para ESP32 + Raspberry, en evaluación. Emite `DeviceStateReported` v2 y soporta captura, pero su ruta Azure IoT y el hardware físico siguen pendientes.
- La captura real, el video con cámara física, `StartVideo`, el APK instalado, APIM, el correo real, Face aprobado y las coordenadas reales siguen pendientes de sus pruebas específicas.
- No se presentan lecturas, imágenes ni transmisiones inventadas.

## Cómo comprobar la conexión

Dentro de la Raspberry virtual ejecuta:

```bash
probar-azure
```

Este comando consulta el estado reciente del agente. Si aparece «Conectado a Azure IoT Hub», la Raspberry informa que está conectada al Hub. Eso por sí solo no prueba los demás servicios. Para más detalles y ejemplos, consulta [operación del agente](device/raspberry-agent/OPERACION.md).

Para hacer una demostración con valores ficticios y verlos llegar al Hub, sigue [Simular sensores y ver los datos en Azure](device/raspberry-agent/SIMULACION_AZURE.md).
