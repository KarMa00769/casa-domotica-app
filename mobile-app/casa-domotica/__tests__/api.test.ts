jest.mock('../src/core/secureSession', () => ({ saveRefreshToken: jest.fn(), readRefreshToken: jest.fn(), deleteRefreshToken: jest.fn().mockResolvedValue(undefined) }));
process.env.EXPO_PUBLIC_IDENTITY_URL = 'https://identity.example';
process.env.EXPO_PUBLIC_HOME_URL = 'https://home.example';
// Controlled responses are confined to tests, never shipped as app data.
const { api, clearSession } = require('../src/core/api') as typeof import('../src/core/api');
const fetchMock = jest.fn();
global.fetch = fetchMock;
const response = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });
beforeEach(() => { clearSession(); fetchMock.mockReset(); });
async function login() {
  fetchMock.mockResolvedValueOnce(response({ accessToken: 'test-access', refreshToken: 'test-refresh', expiresIn: 300, sessionId: 'test-session', userId: 'test-user' })).mockResolvedValueOnce(response({ userId: 'test-user', email: 'test@example.com', houses: [{ houseId: 'house', role: 'resident' }] }));
  await api.login('test@example.com', 'test-password');
}
it('rejects unauthenticated house requests without contacting the backend', async () => {
  await expect(api.status('house')).rejects.toMatchObject({ status: 401 });
  expect(fetchMock).not.toHaveBeenCalled();
});
it('preserves a 202 order as pending and sends the same idempotency key', async () => {
  await login(); fetchMock.mockResolvedValueOnce(response({ commandId: 'order', status: 'pending' }, 202));
  const result = await api.light('house', 'light', 'SetLight', { on: true }, 'same-key');
  expect(result.status).toBe('pending');
  expect(fetchMock.mock.calls[2][0]).toBe('https://home.example/api/v1/houses/house/lights/light/commands');
  expect(JSON.parse(fetchMock.mock.calls[2][1].body).idempotencyKey).toBe('same-key');
  expect(fetchMock.mock.calls[2][1].headers.Authorization).toBe('Bearer test-access');
});
it('does not automatically retry an ambiguous physical action', async () => {
  await login(); fetchMock.mockRejectedValueOnce(new TypeError('network'));
  await expect(api.light('house', 'light', 'SetLight', { on: true }, 'key')).rejects.toMatchObject({ definitelyNotApplied: false });
  expect(fetchMock).toHaveBeenCalledTimes(3);
});
it('recovers an ambiguous order by key without submitting another physical action', async () => {
  await login(); fetchMock.mockRejectedValueOnce(new TypeError('network'));
  await expect(api.light('house', 'light', 'SetLight', { on: true }, 'original-key')).rejects.toMatchObject({ definitelyNotApplied: false });
  fetchMock.mockResolvedValueOnce(response({ commandId: 'persisted-order', status: 'pending' }));
  await expect(api.commandByKey('house', 'original-key')).resolves.toMatchObject({ commandId: 'persisted-order', status: 'pending' });
  expect(fetchMock.mock.calls[3][0]).toBe('https://home.example/api/v1/houses/house/commands/by-key/original-key');
  expect(fetchMock.mock.calls[3][1].method).toBe('GET');
  expect(fetchMock.mock.calls.filter(call => call[1].method === 'POST')).toHaveLength(2);
});
it('reports unimplemented endpoints without pretending success', async () => {
  fetchMock.mockResolvedValueOnce(response({}, 501));
  await expect(api.login('test@example.com', 'test-password')).rejects.toMatchObject({ status: 501, definitelyNotApplied: true });
});
it('does not display an invalid security mode as disarmed', async () => {
  await login(); fetchMock.mockResolvedValueOnce(response({ mode: 'unexpected', updatedAtUtc: '2026-11-13T00:00:00Z' }));
  await expect(api.security('house')).rejects.toThrow('El estado de seguridad recibido no es compatible.');
});
it('leaves security unknown when no report exists', async () => {
  await login(); fetchMock.mockResolvedValueOnce(response({}, 404));
  await expect(api.security('house')).resolves.toBeNull();
});
