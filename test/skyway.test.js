import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { skyway, roosts } from '../src/skyway.js';
import { height } from '../src/valley.js';

test('the sky ray clears the terrain and waits at each stop', () => {
  const ray = skyway(new Scene(), false),
    p = new Vector3();
  ray.board();
  const stops = new Set();
  for (let i = 0; i < 735; i++) {
    ray.update(i / 10, 0.1, p, false);
    assert.ok(p.y > height(p.x, p.z));
    if (ray.landing) stops.add(ray.landing);
  }
  assert.deepEqual(stops, new Set(roosts.map((r) => r.name)));
});

test('reduced motion makes one hop and waits for the rider', () => {
  const ray = skyway(new Scene(), true),
    p = new Vector3();
  ray.board();
  ray.update(0, 0.1, p, false);
  assert.equal(ray.landing, 'Frostspire');
  ray.update(0, 15, p, false);
  assert.equal(ray.landing, 'Frostspire');
  ray.release();
  ray.update(0, 0.1, p, false);
  assert.equal(ray.visible, true);
});
