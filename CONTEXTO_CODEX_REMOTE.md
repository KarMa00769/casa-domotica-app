# Contexto de continuidad: Casa Domótica

Actualizado el 12 de noviembre de 2026. Este documento resume el chat de voz actual y los chats disponibles del proyecto de Codex «ProyectoIntegrador». Es una guía de continuidad, no una transcripción completa ni una garantía del estado actual de los servicios.

## Objetivo inmediato

Completar el frontend móvil y prepararlo para conectarse al backend existente, respetando el prototipo aprobado. El usuario quiere trabajar desde su teléfono con Codex Remote conectado a su Mac. La aparición de «ProyectoIntegrador» en Remote no quedó resuelta; «proyectoCasa» apareció en Projects, pero eso no confirmó su aparición en Remote. Tener esta guía en la carpeta del código permite consultarla cuando se trabaje con esa carpeta; no vincula por sí mismo los proyectos o chats.

La aplicación actual se describió como una pantalla base; existe un prototipo más completo. Antes de implementar, inspeccionar el código actual, los contratos y las instrucciones del repositorio: la documentación y las conversaciones pueden estar desactualizadas.

## Proyecto y rutas

- Carpeta local original: `/Users/karma007/integrador9nocuatri`.
- Repositorio privado: https://github.com/KarMa00769/integrador9nocuatri, rama `main`.
- La subida incluyó el historial y una instantánea de los cambios locales en una copia separada. La carpeta original no se actualizó ni se vinculó al remoto durante esa operación; no suponer que ambas copias seguirán sincronizadas. Comparar el estado antes de integrar cambios.
- La imagen `rasberrypi4/raspi4.img.xz` quedó en la Mac y se excluyó del repositorio por su tamaño. También se excluyen archivos ignorados, incluidos secretos y dependencias locales.
- App: `mobile-app/casa-domotica/`. Referencia visual y funcional: `mobile-app/paquete-opencode 2/`, especialmente `00-EMPEZAR-AQUI.md`, `06-BASE-APROBADA-Y-ALCANCE-INICIAL.md`, `05-ARQUITECTURA-Y-DATOS.md`, `prototipo.html` y `pantallas/`. El documento 06 recoge decisiones posteriores a las primeras propuestas.
- Backend: `backend/`; contratos: `contracts/`; agente Python: `documentacion/device/raspberry-agent/`; documentación: `documentacion/`; máquina virtual: `rasberrypi4/`.
- Leer también `README.md`, `documentacion/COMO_FUNCIONA.md`, `documentacion/docs/arquitectura.md`, `documentacion/docs/contratos.md` y `documentacion/docs/raspberry-pi-integracion.md`.

## Decisiones y comportamiento deseado

- Android con React Native, Expo y TypeScript. Mantener estilo y recorridos del prototipo; las 30 imágenes y el HTML son referencias, no prueba de integración real.
- Backend en .NET/C#, con microservicios y Clean Architecture: Identidad, Casa, Seguridad, Notificaciones y Asistente. El diseño propone Azure SQL por servicio propietario, Blob privado para imágenes y SQLite en la Raspberry; inicialmente no se requiere SQLite en el teléfono. Verificar qué partes ya están implementadas.
- El acuerdo más reciente del chat móvil indica no usar Docker ni Docker Compose para este trabajo. Conservar el agente Python existente.
- Prioridad de integración: app solicita encender una luz → backend → Raspberry → confirmación → app muestra el estado aplicado. Una orden aceptada no significa que el dispositivo la ejecutó. Modelar espera, confirmación, error, desconexión y resultado desconocido; identificar claramente cualquier adaptador simulado.
- La Raspberry envía telemetría/eventos por IoT Hub; el backend debe consumirlos y procesarlos antes de mostrarlos. Las órdenes viajan en sentido inverso. El video y las imágenes requieren flujos propios. No inferir que Azure, las APIs, cámara o el backend estén operativos por aparecer en los diagramas.
- No incluir contraseñas, cadenas de conexión, claves de dispositivo ni archivos de credenciales en este documento o Git. Usar configuración local protegida.

## Evidencia y pendientes de Raspberry

En conversaciones anteriores se reportó recepción de telemetría simulada en Azure IoT Hub y control/confirmación de una luz simulada. Es evidencia histórica, no una comprobación de disponibilidad actual. También se describieron pruebas de software y simulación del agente, pero la integración completa app → backend → dispositivo sigue pendiente de verificarse.

La carpeta `rasberrypi4` contiene una Raspberry virtual con QEMU que emula una Pi 3, pese al nombre de la carpeta. La guía `rasberrypi4/README.md` explica cómo iniciarla; la imagen no está en GitHub. `documentacion/device/raspberry-agent/SIMULACION_AZURE.md` y `OPERACION.md` describen las pruebas anteriores, sujetas a revisión antes de ejecutarlas.

Más adelante, cuando el usuario tenga la Raspberry y sensores, probar el dispositivo físico, conexiones y envío a IoT Hub. La fecha comentada fue probablemente el día siguiente al chat, no un compromiso. Hay también un prototipo físico independiente en el repositorio universitario, rama `casa/raspberry-iot`, bajo `Casa/RaspberryPi/prototipo-fisico/` (commit reportado `9e6127d`); verificar su estado y compatibilidad antes de mezclarlo con este agente. Las pruebas anteriores de ese prototipo fueron en simulación; la integración con sensores reales quedó pendiente. No asumir que esté incluido en este repositorio privado.

El diseño de maqueta contempla iluminación, PIR, puerta/servo, cámara y eventualmente huella; se mencionaron DHT11 y buzzer en el prototipo físico. Modelos, cableado y calibración deben confirmarse antes de conectar. La posición de una puerta sin sensor no está confirmada físicamente.

## Siguiente trabajo sugerido

1. Comprobar qué carpeta está abierta en Remote, su rama y cambios locales; no sobrescribir ni descartar trabajo.
2. Leer el paquete de diseño y ejecutar/inspeccionar la app actual para comparar pantallas, navegación y estados con el prototipo.
3. Implementar progresivamente el frontend y separar datos simulados de las interfaces de acceso al backend. Reutilizar los contratos reales existentes y señalar vacíos.
4. Probar el recorrido de la luz con los componentes disponibles y registrar claramente qué se simuló. La prueba de punta a punta con hardware queda para cuando esté disponible.

## Fuentes y límites

Se consultaron los chats de Codex asociados a «ProyectoIntegrador», entre ellos «New voice chat», «Planear la aplicación móvil», «Revisa todas las carpetas», «Revisar código de casa.py», «Identifica materiales para la maqueta», «Explica cómo levantar la Raspberry» y «Documenta la arquitectura para la Pi». Otros chats asociados trataban tareas académicas o no aportaron información específica al producto. Los chats se conservaron; este archivo sintetiza información útil y no los copia íntegramente. El estado de servicios, ramas externas y dispositivos no se verificó de nuevo para este documento.
