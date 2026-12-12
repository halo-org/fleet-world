import test from 'node:test';
import assert from 'node:assert/strict';
import { Paths } from '../src/navigation.js';
import { activity, beds } from '../src/work.js';
import { walk } from '../src/crew.js';

test('a snoozed agent walks to a bed and gets back to work on waking', () => {
  const paths = new Paths();
  paths.islands = true;
  const position = { x: 3, z: 2 },
    agent = { state: 'snoozed', bed: 1, step: 0, seed: 2, root: { position, rotation: {} } };
  const tick = (i) => activity(agent, null, paths, i / 20, 0.05, walk, () => {});
  assert.equal(tick(0), 'run');
  for (let i = 1; i < 500; i++) tick(i);
  assert.equal(tick(500), 'sleep');
  assert.ok(Math.abs(position.z - beds[1].z) < 0.1);
  Object.assign(agent, { state: 'busy', job: null, step: 0 });
  assert.equal(tick(501), 'run');
  for (let i = 502; i < 745; i++) tick(i);
  assert.ok(Math.abs(position.z) < 10);
});
