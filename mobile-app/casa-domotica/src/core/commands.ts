import type { Command } from './models';

export type TrackedCommand = { command: Command | null; unresolved: boolean; key: string; sending: boolean };
const empty: TrackedCommand = { command: null, unresolved: false, key: '', sending: false };
const records = new Map<string, TrackedCommand>();
const listeners = new Set<() => void>();
export function getTracked(scope: string) { return records.get(scope) ?? empty; }
export function subscribeCommands(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function updateTracked(scope: string, patch: Partial<TrackedCommand>) {
  records.set(scope, { ...getTracked(scope), ...patch }); listeners.forEach(listener => listener());
}
export function clearCommands() { records.clear(); listeners.forEach(listener => listener()); }
export function beginCommand(scope: string, key: string) {
  if (getTracked(scope).unresolved) return false;
  updateTracked(scope, { command: null, unresolved: true, sending: true, key }); return true;
}
export function isUnresolved(command: Command) { return command.status === 'pending' || command.status === 'unknown'; }
