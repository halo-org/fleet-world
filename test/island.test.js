import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import { Fleet } from '../src/fleet.js';
import { pastAssignments } from '../src/assignments.js';
import { Paths } from '../src/navigation.js';
import { radius, ranges } from '../src/ranges.js';
import { height, groundHit } from '../src/valley.js';
import { Ray, Vector3 } from 'three';
test('a tap on a high pass meets the hillside before the valley floor', () => {
  const ray = new Ray(new Vector3(0, 24, -113), new Vector3(0, -1, -1).normalize()),
    p = new Vector3();
  assert.ok(groundHit(ray, p));
  assert.ok(Math.abs(p.z + 122) < 0.04);
});
test('a glider aimed at a large building lands outside it', () => {
  const paths = new Paths();
  paths.block(5, 115, 9);
  const p = paths.landing({ x: 5, z: 115 });
  assert.ok(paths.walkable(p.x, p.z));
});

test('older assignments stay scoped to their lead and page backward by position', () => {
  assert.equal(
    pastAssignments('7', 'ended:900:23'),
    '/agents?parent=7&state=ended&direction=backward&limit=24&from=ended%3A900%3A23',
  );
});
import { serve } from '../server.js';

test('tap routes bend around the guild hall and stop at shore', () => {
  const paths = new Paths(),
    start = { x: 0, z: 0 };
  paths.block(3, 0, 2);
  const route = paths.route(start, { x: 7, z: 0 });
  assert.deepEqual(route.at(-1), { x: 7, z: 0 });
  assert.ok(route.length > 1);
  let p = start;
  for (const q of route) {
    assert.ok(paths.clear(p, q));
    p = q;
  }
  const end = paths.route(start, { x: 180, z: 180 }).at(-1);
  assert.ok(Math.hypot(end.x, end.z) <= radius && end.x > 110 && end.z > 110);
});
test('the outer country is continuous and routes cross the old boundary', () => {
  const paths = new Paths();
  for (const { x, z, elevation } of ranges) {
    paths.block(x / 2, z / 2, 2);
    const target = { x, z };
    const route = paths.route({ x: 0, z: 0 }, target);
    assert.deepEqual(route.at(-1), target);
    assert.equal(height(x, z), elevation);
    assert.ok(Math.abs(height(x, z) - height(x + 0.01, z)) < 0.04);
  }
});
test('stale pages cannot replace a new state or resurrect a deleted family', () => {
  const fleet = new Fleet(),
    root = { id: '1', version: '9007199254740993', inbox: 'busy' },
    child = { id: '2', version: '2', parent: { agent: '1' }, state: 'idle' };
  fleet.apply({ agents: [root, child] });
  fleet.apply({ agents: [{ ...root, inbox: 'pending', version: '9007199254740992' }] });
  assert.equal(fleet.agents.get('1').inbox, 'busy');
  fleet.apply({ removed: ['1'] });
  fleet.apply({ agents: [root, child] });
  assert.equal(fleet.agents.size, 0);
});
test('proxy preserves cursors and sessions without forwarding unrelated cookies', async (t) => {
  const listen = async (server) => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => server.close());
    return 'http://127.0.0.1:' + server.address().port;
  };
  const origin = await listen(
    http.createServer((req, res) => {
      res.setHeader('Read-Revision', '31');
      res.end(`${req.url} ${req.headers.cookie} ${req.headers['last-event-id']}`);
    }),
  );
  const base = await listen(serve(origin)),
    url = base + '/api/agents/subscription?parent=7';
  const res = await fetch(url, {
    headers: { cookie: 'other=private; fleet_session=example', 'last-event-id': '25' },
  });
  assert.equal(res.headers.get('read-revision'), '31');
  assert.equal(await res.text(), '/agents/subscription?parent=7 fleet_session=example 25');
  assert.equal((await fetch(url, { headers: { origin: 'https://other.invalid' } })).status, 403);
});
