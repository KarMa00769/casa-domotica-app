# Documentación del proyecto integrador

Esta carpeta reúne los requisitos originales y las decisiones de diseño de la casa domótica. El programa y la imagen de la Raspberry virtual están en la carpeta hermana `rasberrypi4`.

## Empieza aquí

- [Cómo se conecta la casa con Azure](COMO_FUNCIONA.md): explicación sencilla de los recorridos y lo que falta.
- [Mapa de carpetas del proyecto](../README.md): encuentra rápidamente cada parte.
- [Índice de documentos](docs/indice-documentacion.md): enlaces agrupados para explorar el diseño.

## Agente instalado

El 26 de octubre se implemento e instalo en QEMU `casa-pi`; la version 0.2 ya esta conectada a Azure IoT Hub con telemetria, metodos directos y configuracion persistente validada. Consulta [operacion y alcance](device/raspberry-agent/OPERACION.md). El inventario de Azure y los documentos fechados anteriormente conservan su contexto historico; no prueban que la integracion de nube ya funcione.

## Diseño actual

- [Arquitectura general](docs/arquitectura.md): aplicación, dispositivo, servicios y flujos.
- [Brief de mockups de la app móvil](docs/brief-mockups-app-movil.md): contexto, pantallas, recorridos y estados para iniciar el diseño.
- [Arquitectura de la Raspberry Pi](device/raspberry-agent/README.md): lenguaje, módulos, carpetas, simulación y operación local.
- [Guía de integración de Raspberry Pi 4](docs/raspberry-pi-integracion.md): inventario, simuladores, hardware real, contratos y puesta en marcha.
- [Simulación Wokwi Pico W](simulacion/wokwi-pico-w/README.md): diagrama, MicroPython y pruebas del prototipo.
- [Contratos de integración](docs/contratos.md): eventos y órdenes que intercambia el dispositivo.
- [Diagrama de arquitectura](docs/arquitectura.mmd): fuente Mermaid.
- [Recursos Azure creados](docs/azure-recursos.md): inventario, niveles de costo y pendientes.

## Documentos originales

- [Rúbrica del proyecto integrador](fuentes/Rubrica Integrador Final.pdf).
- [Formato F-71-I](fuentes/F-71-I-RevC (2) (2) (1).pdf).
- [Rúbrica de Sistemas Embebidos](fuentes/Rubrica_Sistemas_Embebidos_ok.pdf).
- [Sensores por proyecto](fuentes/Sensores_por_proyecto_integrador.docx).

## PDF de propuestas previas

- [Servicios Azure para la casa](output/pdf/Servicios_Azure_Casa_Domotica.pdf).
- [Servicios Azure y sensores](output/pdf/Casa_domotica_servicios_Azure_y_sensores.pdf).

Los diseños en Markdown reflejan las decisiones más recientes; los PDF de propuestas se conservan como material de referencia anterior.
