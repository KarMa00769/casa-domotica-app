import { beginCommand, clearCommands, getTracked, updateTracked, isUnresolved } from '../src/core/commands';
beforeEach(clearCommands);
it('retains ambiguous orders across navigation and blocks duplicate submissions', () => {
  expect(beginCommand('house:door', 'key')).toBe(true);
  updateTracked('house:door', { sending: false });
  expect(beginCommand('house:door', 'second-key')).toBe(false);
  expect(getTracked('house:door').key).toBe('key');
  updateTracked('house:door', { command: { commandId: 'order', status: 'unknown' } });
  expect(isUnresolved(getTracked('house:door').command!)).toBe(true);
});
it('unlocks only after a reconciled terminal outcome and isolates devices', () => {
  beginCommand('house:light:1', 'key');
  expect(beginCommand('house:light:2', 'other')).toBe(true);
  updateTracked('house:light:1', { command: { commandId: 'order', status: 'executed' }, unresolved: false });
  expect(beginCommand('house:light:1', 'new')).toBe(true);
});
it('clears session-owned pending operations on logout', () => {
  beginCommand('house:door', 'key'); clearCommands();
  expect(getTracked('house:door').unresolved).toBe(false);
});
