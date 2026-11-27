# Recursos Azure del proyecto integrador

> Actualización del 12 de noviembre de 2026: se creó y verificó `sb-i9n-karma26`, Service Bus Standard en West US, dentro de `rg-integrador9nocuatri`. El topic `house-events-v1` está Active con detección de duplicados habilitada. El namespace reportó Succeeded y usa TLS mínimo 1.2. Este nivel tiene cargo base; todavía faltan suscripciones, permisos de los servicios e integración del código. El recurso `servicebustgticket` de `ISC09` pertenece a otro proyecto y no se modificó.

> Actualizacion del 26 de octubre de 2026: el agente simulado `casa-pi` ya se conecta a IoT Hub como `raspberry-sim`. Se verificaron control de luz, confirmacion del estado, configuracion de device twin, rechazo de ordenes de puerta vencidas/repetidas y envio de eventos. Las APIs y Functions del proyecto siguen pendientes. Ver [operacion](../device/raspberry-agent/OPERACION.md).

Inventario verificado el 22 de octubre de 2026. Suscripción: **Azure for Students**. Grupo de recursos: `rg-integrador9nocuatri`. Los recursos regionales están en `westus`; la política de la suscripción permite `canadacentral`, `northcentralus`, `westus`, `chilecentral` y `brazilsouth`.

Este despliegue sigue la decisión de usar únicamente niveles gratuitos o de costo bajo en reposo. Los recursos están creados, pero las APIs y Functions aún no tienen código desplegado. No se guardan claves ni cadenas de conexión en esta documentación.

## Raspberry y capturas

| Recurso | Nivel | Estado y función |
|---|---|---|
| `i9n-karma-iothub` | IoT Hub F1 | Creado. Dispositivo `raspberry-sim` registrado. Canal de telemetría y órdenes. |
| `sti9nkarma26` | StorageV2 Standard_LRS | Creado. Contenedor privado `captures`; IoT Hub quedó enlazado para carga de archivos y notificaciones. El almacenamiento y las operaciones pueden consumir crédito. |

## Aplicaciones y eventos

| Recurso | Nivel | Estado y función |
|---|---|---|
| `asp-i9n-free` | App Service F1, Linux | Plan compartido gratuito para cuatro APIs .NET 10. |
| `i9n-identity-karma26` | Web App | Creada, sin código de identidad. |
| `i9n-home-karma26` | Web App | Creada, sin código de casa y dispositivos. |
| `i9n-security-karma26` | Web App | Creada, sin código de seguridad. |
| `i9n-assistant-karma26` | Web App | Creada, sin código del asistente. |
| `func-i9n-home-karma26` | Functions Flex Consumption, 512 MB | Creada, escala a cero; sin funciones publicadas. |
| `func-i9n-security-karma26` | Functions Flex Consumption, 512 MB | Creada, escala a cero; sin funciones publicadas. |
| `func-i9n-notify-karma26` | Functions Flex Consumption, 512 MB | Creada, escala a cero; sin funciones publicadas. |
| `apim-i9n-karma26` | API Management Consumption | Creado, sin APIs configuradas. No tiene cargo fijo, pero las solicitudes pueden generar costo. |
| `signalr-i9n-karma26` | SignalR Free F1 | Creado para estados en tiempo real. |

Cada Function App creó su propio componente Application Insights. Los tres se asociaron a `log-i9n-karma26`, un workspace Log Analytics `PerGB2018` del proyecto con retención de 30 días y cuota de ingesta de **0.1 GB por día**. Los planes generados automáticamente para ellas son `FlexConsumption/FC1` con capacidad base `0`; no tienen instancias reservadas. La ingesta y la retención pueden consumir crédito. El workspace predeterminado que Azure creó inicialmente en `DefaultResourceGroup-WUS` ya no está vinculado a estos componentes; no se eliminó porque podría servir a otros recursos.

## Datos y secretos

| Recurso | Nivel | Estado y función |
|---|---|---|
| `sql-i9n-karma26` | Servidor lógico Azure SQL | Creado en West US. |
| `IdentityDb`, `HomeDb`, `SecurityDb`, `NotificationsDb` | Azure SQL General Purpose Serverless, oferta gratuita | Las cuatro tienen `useFreeLimit=true` y `freeLimitExhaustionBehavior=AutoPause`. |
| `kv-i9n-karma26` | Key Vault Standard | Creado con RBAC. Guarda `sql-admin-password`; el usuario propietario tiene rol `Key Vault Secrets Officer` en este vault. |

## Inteligencia artificial y avisos

| Recurso | Nivel | Estado y función |
|---|---|---|
| `vision-i9n-karma26` | Computer Vision F0 | Creado para análisis de capturas. |
| `face-i9n-karma26` | Face S0 | Creado. El recurso no demuestra que Identify/Verify estén autorizados; Microsoft exige acceso específico para esas funciones. |
| `openai-i9n-karma26` | Azure OpenAI S0 | Creado. Despliegue `casa-asistente-nano`: `gpt-5.4-nano`, versión `2026-03-17`, `GlobalStandard`, capacidad `1`. Se cobra por tokens usados. |
| `maps-i9n-karma26` | Azure Maps Gen2 G2 | Creado en ubicación `global` tras la aceptación expresa de los términos por el usuario. Geocodificación/mapa para ubicación de la vivienda y alertas; las solicitudes pueden consumir crédito. |
| `acs-i9n-karma26` | Communication Services | Creado para notificaciones. |
| `email-i9n-karma26` | Email Communication Services | Creado. Dominio gratuito `AzureManagedDomain` creado y enlazado a Communication Services. El envío se cobra según uso. |

## Pendiente por alcance o acceso

- **Service Bus Standard:** creado el 12 de noviembre de 2026 como `sb-i9n-karma26`, con topic `house-events-v1`. Falta configurar las suscripciones y conectar los productores/consumidores; su creación no demuestra entrega de eventos de la aplicación.
- **VM de video con coturn:** no creada porque una VM, IP y disco generan costo continuo. Las capturas de imagen pueden desarrollarse antes del video en vivo.
- **Face Identify/Verify:** pendiente de comprobar y, si hace falta, obtener la aprobación de acceso limitado de Microsoft. El recurso Face S0 por sí solo no concede ese acceso.
- **Código y conexiones de aplicación:** las APIs, Functions, rutas de API Management, identidad de servicios, reglas de acceso y envío real de correo aún necesitan implementación y validación.

El grupo `ISC09` y sus recursos previos se conservaron sin cambios. Su Face F0 existente no se usa como base del acceso facial porque Identify/Verify requieren S0 y acceso aprobado.
