import { mergeHome, validHome } from '../src/core/homeState';
import type { HomeStatus } from '../src/core/models';
const current: HomeStatus = { houseId: 'house', updatedAtUtc: '2026-11-12T12:00:00Z', lights: [{ lightId: 'light', lightOn: true, lightingMode: 'manual', stateRevision: 3, lastCommand: null }] };
it('does not roll back an applied light when a delayed response arrives', () => {
  const delayed = { ...current, updatedAtUtc: '2026-11-12T11:59:00Z', lights: [{ ...current.lights[0], stateRevision: 2, lightOn: false }] };
  expect(mergeHome(current, delayed).lights[0].lightOn).toBe(true);
});
it('preserves monotonic revisions even if the projection timestamp is newer', () => {
  const response = { ...current, updatedAtUtc: '2026-11-12T12:00:01Z', lights: [{ ...current.lights[0], stateRevision: 1, lightOn: false }] };
  expect(mergeHome(current, response).lights[0].stateRevision).toBe(3);
});
it('rejects a response for another house', () => { expect(validHome(current, 'other')).toBe(false); });
