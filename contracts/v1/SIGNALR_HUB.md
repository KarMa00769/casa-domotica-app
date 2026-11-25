# Contrato SignalR v1 — `/hubs/home`

- **Ruta de negociación:** `POST /hubs/home/negotiate?negotiateVersion=1&houseId={houseId}` (servicio `Home`).
- **Autenticación y autorización en negociación y conexión:**
  - Bearer JWT válido emitido por `Identity` (`aud: Home.Public`).
  - La negociación verifica `houseId` válido (`400` si falta o no es UUID), identidad autenticada (`401`) y permiso `home:read` en `Identity` (`403` si no pertenece a la casa o fue revocado) antes de emitir token/enlace hacia Azure SignalR Service.
  - Durante `OnConnectedAsync` se vuelve a validar `home:read` con `Identity` y la conexión caduca al vencer el token (`CloseOnAuthenticationExpiration = true`).
- **Protocolo y eventos del servidor al cliente (`json`, versión `1`):**
  - `stateChanged` (`{ "houseId": "<uuid>" }`): notificación mínima sin datos de dispositivos ni estados sensibles. El cliente móvil debe invalidar su estado local y volver a consultar los endpoints REST autorizados.
  - `permissionRevoked` (sin argumentos): emitida cuando caduca el token del suscriptor o `Identity` rechaza `home:read`. El cliente móvil debe cerrar el socket, limpiar cachés locales de la casa y revalidar `/identity/me`.
- **Reconciliación tras desconexión:**
  - Al reconectar, la app mantiene bloqueados los controles hasta completar la revalidación de perfil (`GET /api/v1/identity/me`) y estado reciente (`GET /api/v1/houses/{houseId}/status`). Nunca reproduce órdenes pendientes en automático.
