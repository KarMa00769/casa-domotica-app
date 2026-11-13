import type { HomeStatus } from './models';
export function validHome(value: HomeStatus, houseId: string) {
  return value && value.houseId === houseId && Number.isFinite(Date.parse(value.updatedAtUtc)) && Array.isArray(value.lights) && value.lights.every(light => light && typeof light.lightId === 'string' && typeof light.lightOn === 'boolean' && ['auto', 'manual'].includes(light.lightingMode) && Number.isInteger(light.stateRevision) && light.stateRevision >= 0);
}
/** Concurrent polls and delayed events must never roll the applied state backward. */
export function mergeHome(previous: HomeStatus | null, incoming: HomeStatus): HomeStatus {
  if (!previous || previous.houseId !== incoming.houseId) return incoming;
  if (Date.parse(previous.updatedAtUtc) > Date.parse(incoming.updatedAtUtc)) return previous;
  return { ...incoming, lights: incoming.lights.map(light => {
    const old = previous.lights.find(item => item.lightId === light.lightId);
    return old && old.stateRevision > light.stateRevision ? old : light;
  }) };
}
