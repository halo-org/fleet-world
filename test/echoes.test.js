import test from 'node:test';
import assert from 'node:assert/strict';
import { memories } from '../src/echoes.js';
import { Fleet } from '../src/fleet.js';

test('the grove recalls ended crew and settled leads without duplicating live agents', () => {
  const fleet = new Fleet();
  const root = { id: '1', inbox: 'settled', since: 10, version: '4' };
  const report = { id: '2', parent: { agent: '1' }, state: 'ended', since: 11, version: '3' };
  const other = { ...report, id: '3', state: 'idle' };
  fleet.apply({ agents: [root, report, other] });
  assert.deepEqual(memories(fleet.agents), [report, root]);
  assert.deepEqual(memories(fleet.agents, undefined, root.id), [root, report]);
  assert.deepEqual(memories(fleet.agents, root.id), [report]);
  fleet.apply({ agents: [{ ...root, inbox: 'pending', version: '5' }] });
  assert.deepEqual(memories(fleet.agents, undefined, root.id), [report]);
  fleet.apply({ removed: ['1'] });
  assert.deepEqual(memories(fleet.agents), []);
});
