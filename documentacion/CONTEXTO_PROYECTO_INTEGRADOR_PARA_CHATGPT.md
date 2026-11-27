# Contexto del proyecto integrador: casa domótica con acceso facial

> Actualizacion del 26 de octubre de 2026: ya existe la primera version del agente Python simulado y esta instalada como servicio `casa-pi` en QEMU. Ver [operacion](device/raspberry-agent/OPERACION.md) y [verificacion](device/raspberry-agent/VERIFICACION.json). El contenido fechado al 23 de octubre que sigue es un registro historico; sus afirmaciones de que el agente no existe ya fueron superadas. La version 0.2 del agente ya se conecta a Azure IoT Hub: telemetria, metodos directos y device twin fueron comprobados. La app, las APIs .NET, Blob, camara y hardware fisico siguen pendientes.

**Fecha de corte:** 23 de octubre de 2026. **Propósito:** trasladar a otro chat el contexto confirmado del proyecto, sus requisitos, decisiones técnicas, recursos de Azure y pendientes. Este archivo describe el estado conocido; no supone que los recursos creados ya tengan software desplegado.

## 1. Resumen del proyecto

El equipo desarrollará una **maqueta de casa inteligente** con una Raspberry Pi, sensores, cámara y actuadores. Una aplicación móvil permitirá iniciar sesión, consultar el estado de la casa, controlar luces y seguridad, administrar accesos y ver las cámaras. Azure alojará el backend y los servicios de comunicación, datos, análisis y avisos. El acceso facial debe permitir la entrada a una persona autorizada. El usuario añadió también un **lector de huellas**, que no aparece en la lista original de sensores.

Se trata de un proyecto conjunto de **tres materias**. Los documentos originales identifican explícitamente **Sistemas Embebidos** e **Inteligencia de Negocio**; el nombre de la tercera materia sigue sin confirmarse. El usuario eligió **React Native con Expo y TypeScript** para la app, **.NET** para el backend basado en microservicios y **Python 3** para el programa de la Raspberry Pi. El equipo quiere usar Azure para la mayor parte posible de la nube, pero se acordó aprovisionar primero recursos gratuitos o de bajo costo en reposo porque la suscripción es **Azure for Students**.

### Estado resumido

- La **arquitectura y los contratos iniciales están documentados**, pero son un diseño, no un sistema terminado.
- En Azure se crearon recursos para una primera etapa: IoT Hub, Storage, App Service, Functions, API Management, SignalR, SQL, Key Vault, Vision, Face, Azure OpenAI, Maps, Communication Services y monitoreo. **Las APIs y Functions no tienen código del proyecto desplegado** y la Raspberry todavía no está conectada operativamente al sistema completo.
- Hay una **Raspberry virtual en QEMU** para desarrollo. El script actual emula `raspi3b` aunque la carpeta se llama `rasberrypi4`; no valida GPIO, cámara ni sensores físicos de una Pi 4.
- **Service Bus Standard** y una **VM Linux con coturn para video** se pospusieron por costo continuo. El acceso limitado de **Face Identify/Verify** sigue pendiente de comprobar o solicitar.
- Existe una **práctica aparte de Azure Machine Learning** en `~/github/uni/practicamachinel`. Se creó un workspace `ml-demo` en `canadacentral`. Esa práctica **no integra todavía Azure Machine Learning en la arquitectura de la casa**, y Azure ML no figura como requisito de las rúbricas revisadas.

## 2. Qué exigen los documentos de evaluación

### Proyecto integrador: función de la casa

La sección **Casa Domótica con Acceso Facial** de `Rubrica Integrador Final.pdf` pide:

1. Maqueta de casa con cámara y reconocimiento facial; conceder acceso cuando la persona esté autorizada.
2. Medir luz ambiental y ajustar la iluminación interior; permitir encender y apagar luces desde la app.
3. Detectar movimiento en una habitación cuando la casa esté «con seguro» y gestionar alertas.
4. Aplicación móvil con inicio de sesión, control de los sistemas de la casa, desactivación de seguridad, concesión de accesos, visualización de cámaras y consulta de información y estado.

La rúbrica exige **visualizar cámaras**. El diseño actual propone video WebRTC, pero la infraestructura TURN está pendiente. Las capturas estáticas no sustituyen por sí solas la función de ver cámaras que se debe demostrar.

### Sistemas Embebidos: evaluación de 100 puntos

Fuente: `Rubrica_Sistemas_Embebidos_ok.pdf`.

| Criterio | Puntos | Evidencia requerida |
|---|---:|---|
| Selección de plataforma | 10 | Justificar microprocesador o microcontrolador e incluir arquitectura. |
| Hardware y sensores | 15 | Diagrama de conexiones, montaje ordenado, lecturas válidas y actuadores funcionales. |
| Programación | 15 | Funciones pedidas, adquisición y procesamiento de datos, muestreo, código organizado y comentado. |
| Comunicación IoT | 15 | Transmisión de datos, gestión de eventos remotos, protocolo justificado y demostración con el servicio de datos. |
| Almacenamiento y consulta | 10 | Registrar y recuperar datos; mostrar lecturas, históricos o eventos en una interfaz. |
| Integración, pruebas y seguridad | 10 | Pruebas esperadas y obtenidas, corrección de fallas, credenciales protegidas y acciones remotas restringidas. |
| Reporte técnico IEEE | 20 | Plantilla a dos columnas, resumen, palabras clave, introducción, metodología, resultados, conclusiones, referencias, figuras y tablas numeradas, citas numéricas, código y evidencias. |
| Presentación y participación | 5 | Demostrar el prototipo, explicar decisiones y acreditar la aportación individual. |

### Inteligencia de Negocio: evaluación de 100 puntos

Fuente: `F-71-I-RevC (2) (2) (1).pdf`.

| Criterio | Puntos | Implicación para el proyecto |
|---|---:|---|
| App móvil configurada, compilada y funcional | 20 | Entregar y demostrar la aplicación. |
| Backend completamente en .NET, limpio y ordenado | 10 | Implementar APIs y arquitectura .NET. |
| Proyecto desplegado con Azure como servidor principal | 15 | Desplegar el software, no solo crear recursos vacíos. |
| Comunicación app ↔ backend y sistema embebido ↔ servicios/API | 20 | Probar recorridos completos. |
| Evidencia en GitHub por participante | 5 | Conservar contribuciones individuales. |
| **Blob Services, Azure Maps, Azure Vision y Azure Email Service**, con utilidad justificada y **activados por el usuario** | 20 | Diseñar controles visibles en la app para activar estas funciones; confirmar con el profesor si las preferencias de automatización cuentan como activación. |
| Presentación con participación de todos | 10 | Demostración y explicación de cada integrante. |

La rúbrica nombra **funciones y servicios concretos**. No exige explícitamente API Management, Service Bus, SignalR, Azure SQL, Key Vault, microservicios, Azure OpenAI ni Azure Machine Learning: esas son elecciones de diseño o ampliaciones.

## 3. Sensores, cámara y actuadores

La fuente `Sensores_por_proyecto_integrador.docx` propone para la casa:

| Elemento | Cantidad base | Estado del requisito |
|---|---|---|
| Sensor digital de luminosidad o LDR | Uno por zona de iluminación | Necesario para ajustar luz. Si se elige LDR analógica, la Pi necesita convertidor ADC. |
| Sensor PIR | Uno por habitación vigilada | Necesario para detectar movimiento con seguridad activada. |
| Cámara compatible con Raspberry Pi | Una en el acceso | Necesaria para acceso facial y visualización; añadir más si se requiere cobertura. |
| Lector de huellas | Uno en el acceso | Añadido por decisión del usuario; no exigido por la lista original. Modelo pendiente. |
| Sensor magnético de puerta | Según montaje | Opcional; permite confirmar físicamente cierre/apertura. |
| LED/luces, resistencias y servomotor o cerradura de maqueta | Según zonas y puerta | Actuadores, no sensores; necesarios para demostrar iluminación y acceso. |

El modelo definitivo de Pi, cámara, sensores, alimentación y pines GPIO sigue pendiente. Se deben revisar niveles de **3.3 V** en GPIO y alimentar actuadores de forma compatible.

## 4. Decisiones técnicas confirmadas

### Aplicación móvil

- **React Native + Expo + TypeScript**, con primera entrega propuesta para Android.
- Pantallas planeadas: login, tablero, iluminación, seguridad, personas autorizadas, cámaras y capturas, historial, mapa, asistente y configuración de avisos.
- La app habla con APIs HTTPS; recibe cambios por SignalR y vuelve a consultar REST al reconectarse. Debe diferenciar una orden **solicitada** de una acción **confirmada por la Pi**.
- El video WebRTC requiere una **development build** de Expo y un módulo nativo compatible; Expo Go por sí solo no cubre esa propuesta.

### Backend

- **.NET 10 / ASP.NET Core** y Entity Framework Core; Azure Functions en modelo **isolated worker**.
- Cinco responsabilidades de negocio: **Identidad**, **Casa y dispositivos**, **Seguridad y accesos**, **Notificaciones** y **Asistente**.
- Cuatro Web Apps para Identity, Home, Security y Assistant; tres Function Apps para Home, Security y Notifications. La separación de microservicios es una decisión del proyecto, no una obligación textual de la rúbrica.
- Cada servicio es dueño de sus datos. Un servidor lógico Azure SQL alberga cuatro bases separadas: `IdentityDb`, `HomeDb`, `SecurityDb`, `NotificationsDb`. El asistente no tiene base propia al inicio.
- API pública versionada bajo `/api/v1`, prevista detrás de API Management. Contratos OpenAPI y eventos versionados.

### Raspberry Pi

- Un agente **Python 3** llamado `casa-pi`, previsto como proceso de `systemd` en Linux.
- Lee luz, PIR y resultado del lector de huellas; captura imágenes; controla luces y mecanismo de puerta; publica lecturas y eventos; recibe órdenes y configuración.
- Misma lógica en modo `simulado` para QEMU y modo `real` con adaptadores físicos. Los módulos diseñados incluyen sensores, cámara, iluminación, seguridad, acceso, transporte IoT, SQLite local y supervisión.
- **SQLite local** guarda configuración aplicada, eventos pendientes e IDs de órdenes ejecutadas. No guarda imágenes de huellas. Sin conexión, la iluminación automática puede continuar con la última configuración; el acceso biométrico **no abre** sin autorización válida.
- IoT Hub usa telemetría, métodos directos y device twins. Se propone **MQTT sobre TLS**; imágenes se cargan por HTTPS a Blob con autorización limitada.

### Seguridad y reglas de negocio importantes

- Una apertura de puerta pasa por Seguridad → Home API → IoT Hub → Pi. La Pi comprueba `commandId`, vigencia y duplicados antes de accionar el mecanismo. Una respuesta ambigua **no provoca un segundo pulso automático**.
- Face API debe identificar/verificar y después el backend comprueba que la persona siga autorizada. **Detectar un rostro no equivale a identificarlo.** El recurso Face S0 creado no demuestra permiso para Identify/Verify.
- El asistente de IA solo consulta datos autorizados y fechados; no puede abrir puertas ni desactivar la seguridad.
- Usuarios de la app y personas autorizadas para acceso facial son conceptos distintos. Se proponen roles administrador y residente, sujetos a definición final.
- Los servicios usan secretos protegidos, identidades y permisos propios; Blob es privado. No colocar claves en la app, documentación ni repositorio.

## 5. Azure: obligatorio, elegido y opcional

**«Obligatorio»** aquí significa que la rúbrica pide la capacidad o menciona el servicio. **«Elegido»** indica una decisión técnica del equipo para cumplirla. Un recurso creado no significa que la función ya opere.

| Servicio o tecnología | Relación con requisitos | Uso previsto | Estado conocido |
|---|---|---|---|
| **Azure como servidor principal** | Obligatorio en Inteligencia de Negocio | Hospedar backend y servicios. | Recursos creados; falta software desplegado. |
| **Azure Blob Storage** | Nombrado explícitamente en la rúbrica | Capturas y evidencias privadas de cámara. | Storage creado y contenedor `captures`; IoT Hub enlazado para carga. |
| **Azure Maps** | Nombrado explícitamente en la rúbrica | Mostrar ubicación configurada de casa/alerta, activada desde la app. | Recurso creado; integración de app pendiente. |
| **Azure AI Vision / Computer Vision** | Nombrado explícitamente como Azure Vision | Analizar capturas cuando el usuario lo active. | Recurso F0 creado; flujo pendiente. |
| **Azure Communication Services Email** | Implementación elegida para «Azure Email Service» exigido | Avisos y correo de prueba activado por usuario. | Communication Services, Email y dominio administrado creados; envío real pendiente. |
| **Azure IoT Hub** | Tecnología elegida para comunicación IoT obligatoria | Conexión de Pi, telemetría, órdenes y configuración. | F1 creado; dispositivo `raspberry-sim` registrado. |
| **App Service** | Hospedaje elegido para backend .NET obligatorio | APIs de Identidad, Casa, Seguridad y Asistente. | Cuatro Web Apps creadas en plan F1; sin código. |
| **Face API** | Implementación elegida del acceso facial obligatorio; el usuario confirmó que quiere usarla | Identificar/verificar rostros y apoyar autorización. | Face S0 creado; Identify/Verify pendientes de validar/acceso limitado. |
| **Azure SQL Database** | Elección para almacenamiento e históricos exigidos | Cuatro bases privadas de servicios. | Servidor y bases creadas con oferta gratuita y pausa al agotar límite. |
| **Azure Functions** | Elección arquitectónica | Ingesta, procesamiento de eventos, seguridad y avisos. | Tres Function Apps creadas, sin funciones publicadas. |
| **SignalR Service** | Elección arquitectónica | Estado y alertas en tiempo real en app; señalización prevista de video. | Nivel Free creado; sin integración. |
| **API Management** | Elección arquitectónica | Entrada común HTTPS y políticas para APIs. | Consumption creado; sin rutas configuradas. |
| **Key Vault** | Elección de seguridad | Secretos y claves de servicios. | Creado; contiene secreto de administrador SQL. |
| **Azure OpenAI / Microsoft Foundry** | Ampliación elegida, no exigida por la rúbrica | Asistente de texto que resume estado e historial autorizados. | Recurso y despliegue `casa-asistente-nano` de `gpt-5.4-nano` creados; API del asistente pendiente. |
| **Application Insights + Log Analytics** | Observabilidad elegida | Diagnóstico, trazas y errores. | Componentes creados; workspace con cuota de ingesta 0.1 GB/día. |
| **Service Bus Standard** | Elección de arquitectura futura | Topics y suscripciones para eventos entre microservicios. | **No creado** por costo fijo; diseño de eventos existe. |
| **VM Linux + coturn** | Una propuesta técnica para cumplir video remoto | Retransmisión TURN de WebRTC entre Pi y móvil. | **No creada** por costo continuo; viabilidad pendiente. La función de ver cámaras sigue requerida. |
| **Azure Machine Learning** | No requerido ni parte confirmada de la casa | Práctica separada de CLI y workspace. | Workspace `ml-demo` creado aparte; sin trabajo de ML de la casa. |

En un chat se resumieron **cinco servicios básicos** para explicarlos al profesor: IoT Hub, Storage, App Service, Azure SQL y SignalR. Después el usuario aclaró que **Face API es necesario** para el proyecto y se formuló un conjunto intermedio que añadía Face API, Functions, Azure OpenAI y Key Vault. Esa lista corta era una forma de presentar la primera etapa; **no reemplaza las capacidades de Blob, Maps, Vision y Email que pide la rúbrica**.

**Fuera del alcance decidido:** Speech. **Opcionales de ampliación:** AI Search, agente más avanzado en Foundry, notificaciones push, sensor magnético y geocercas. Ninguno se necesita para el primer recorrido funcional. La función de video sí está en la rúbrica; lo opcional es el mecanismo técnico específico de coturn.

## 6. Recursos de Azure ya creados para la casa

Inventario documentado el **22 de octubre de 2026** en `docs/azure-recursos.md`. Suscripción **Azure for Students**, grupo **`rg-integrador9nocuatri`**, recursos regionales en **`westus`**. La política de la suscripción permite `canadacentral`, `northcentralus`, `westus`, `chilecentral` y `brazilsouth`. El usuario autorizó solo recursos gratuitos o de bajo costo en reposo para esta etapa. Crear recursos y mantenerlos sin tráfico **no garantiza costo cero**: almacenamiento, registros, solicitudes y tokens pueden consumir crédito.

| Área | Nombres y configuración registrada |
|---|---|
| IoT | `i9n-karma-iothub` (F1), dispositivo `raspberry-sim`. |
| Archivos | `sti9nkarma26` (StorageV2 Standard_LRS), contenedor privado `captures`. |
| Backend | Plan `asp-i9n-free` (F1 Linux); Web Apps `i9n-identity-karma26`, `i9n-home-karma26`, `i9n-security-karma26`, `i9n-assistant-karma26`. |
| Funciones | `func-i9n-home-karma26`, `func-i9n-security-karma26`, `func-i9n-notify-karma26` (Flex Consumption, base 0). |
| Entrada y tiempo real | `apim-i9n-karma26` (Consumption), `signalr-i9n-karma26` (Free). |
| Datos | `sql-i9n-karma26`; `IdentityDb`, `HomeDb`, `SecurityDb`, `NotificationsDb`, con `useFreeLimit=true` y `AutoPause` al agotar el límite gratuito. |
| Secretos | `kv-i9n-karma26` (Key Vault Standard). |
| IA | `vision-i9n-karma26` (F0), `face-i9n-karma26` (S0), `openai-i9n-karma26` (S0) con despliegue `casa-asistente-nano` (`gpt-5.4-nano`, versión `2026-03-17`, GlobalStandard, capacidad 1). |
| Mapa y correo | `maps-i9n-karma26` (Maps Gen2), `acs-i9n-karma26`, `email-i9n-karma26` con dominio `AzureManagedDomain` enlazado. |
| Monitoreo | `log-i9n-karma26`, con 30 días de retención y cuota 0.1 GB/día; Application Insights de las Function Apps asociado. |

El grupo anterior `ISC09` y sus recursos previos no se modificaron. Su Face F0 no se toma como base del acceso facial. Para verificar el inventario actual, consultar Azure: este archivo es una foto del estado documentado, no una consulta en vivo.

## 7. Flujos que debe demostrar el sistema

1. **Luz:** sensor → Pi → IoT Hub/backend → app para consultar; app → Home API → IoT Hub → Pi → luz para control manual. El modo automático debe aplicar umbrales locales incluso con interrupción de internet.
2. **Movimiento:** PIR con seguridad armada → Pi → IoT Hub → backend → incidente/historial → alerta en app y correo si se habilitó. La captura y Vision se activan según decisión del usuario.
3. **Acceso facial:** cámara en Pi → captura privada → Face API y validación de permiso en Seguridad → orden vigente a Home → IoT Hub → Pi → pulso de apertura. Probar autorizado, desconocido, revocado, repetido y vencido.
4. **Huella:** coincidencia del lector → intento autorizado por backend → orden vigente a Pi. Es una adición del usuario; no reemplaza el acceso facial obligatorio.
5. **Cámaras:** visualización autenticada desde la app y capturas privadas. El transporte WebRTC/TURN propuesto aún no está implementado.
6. **Servicios pedidos por rúbrica:** la app debe ofrecer controles explícitos para guardar captura en Blob, analizar con Vision, ver ubicación con Maps y enviar correo de prueba; confirmar con profesor el criterio para automatizaciones activadas por preferencias.

## 8. Estado de código, carpetas y documentación

Carpeta principal elegida por el usuario: **`~/integrador9nocuatri/`**.

```text
~/integrador9nocuatri/
├── documentacion/
│   ├── README.md
│   ├── docs/arquitectura.md
│   ├── docs/contratos.md
│   ├── docs/azure-recursos.md
│   ├── docs/arquitectura.mmd
│   ├── device/raspberry-agent/README.md
│   ├── fuentes/                 rúbricas y lista de sensores originales
│   └── output/pdf/              propuestas anteriores en PDF
└── rasberrypi4/
    ├── iniciar-raspberry.sh
    ├── raspi4.img
    ├── kernel8.img
    └── bcm2710-rpi-3-b-plus.dtb
```

El script `iniciar-raspberry.sh` utiliza `qemu-system-aarch64 -M raspi3b`, imagen SD y reenvío SSH local `127.0.0.1:50022`. La estructura propuesta para `device/raspberry-agent/` está **documentada** en su README, pero sus módulos Python todavía no existen allí. La estructura objetivo de la app y los microservicios también está descrita en `docs/arquitectura.md`; no debe presentarse como código ya construido. Hay una copia de trabajo anterior en `~/github/uni/integrador/`, pero `~/integrador9nocuatri/documentacion/` es la ubicación consolidada indicada en el chat.

La práctica separada de Azure ML está en `~/github/uni/practicamachinel/`, con `README.md` y `azure-ml-terminal-log.txt`. Se instaló/verificó Azure CLI y la extensión `ml`; la suscripción activa es Azure for Students. Un intento de crear `ml-demo` en `eastus` falló por la política de regiones. El workspace se creó correctamente en `canadacentral`, dentro del grupo `rg-ml-demo`. Azure creó Storage, Key Vault, Log Analytics y Application Insights para ese workspace. Esto **no debe confundirse** con los recursos de la casa en `rg-integrador9nocuatri`.

## 9. Pendientes y decisiones por validar

1. Confirmar con el profesor **nombre de la tercera materia**, alcance esperado de video y cómo demostrar que el usuario activó Blob, Maps, Vision y Email.
2. Elegir modelo físico definitivo de Raspberry Pi, cámara, sensor de luz, PIR, lector de huellas y mecanismo de puerta; asignar GPIO, alimentación y diagrama de conexiones.
3. Comprobar permisos de **Face Identify/Verify**. Si no se conceden, tratar la identificación facial como un bloqueo de implementación y acordar una alternativa válida con el profesor; no afirmar que el recurso Face S0 basta.
4. Implementar y probar el agente Python primero en modo simulado; luego validar sensores, cámara y actuadores en hardware real.
5. Implementar y desplegar APIs .NET, Functions, bases/esquemas, autenticación, rutas de API Management, permisos de servicio y app móvil. Probar flujos completos, no solo recursos creados.
6. Resolver eventos entre microservicios: aprovisionar Service Bus Standard cuando se justifique el costo o ajustar el diseño sin fingir que los topics existen.
7. Probar video entre redes y seleccionar infraestructura de retransmisión; la VM coturn sigue pospuesta.
8. Preparar evidencia GitHub por integrante, pruebas con resultados, diagramas, presentación y reporte IEEE.
9. Vigilar consumo del crédito estudiantil durante pruebas de Storage, registros, correo, Maps, Vision, Face y Azure OpenAI.

## 10. Fuentes y prioridad de interpretación

1. **Requisitos originales:** `fuentes/Rubrica Integrador Final.pdf`, `fuentes/F-71-I-RevC (2) (2) (1).pdf`, `fuentes/Rubrica_Sistemas_Embebidos_ok.pdf`, `fuentes/Sensores_por_proyecto_integrador.docx`.
2. **Decisiones y diseño recientes:** `docs/arquitectura.md`, `docs/contratos.md`, `device/raspberry-agent/README.md`.
3. **Estado de Azure al 22 de octubre de 2026:** `docs/azure-recursos.md` y el registro de terminal de la práctica de Azure ML.
4. **Chats asociados al proyecto:** «Analiza requisitos por materia» y «Confirmar uso de terminal en Azure». El primero contiene el análisis de rúbricas, decisiones de arquitectura, creación de recursos para la casa y elección de la carpeta principal. El segundo documenta la práctica independiente de Azure Machine Learning. Se priorizan las correcciones y decisiones más recientes del usuario sobre propuestas anteriores.

**Regla para continuar:** distinguir siempre **requisito de rúbrica**, **decisión de arquitectura**, **recurso creado** y **función implementada y probada**. Son cuatro estados distintos.
