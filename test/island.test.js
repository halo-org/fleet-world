import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import http from 'node:http';
import { Fleet } from '../src/fleet.js';
import { pastAssignments } from '../src/assignments.js';
import { Paths } from '../src/navigation.js';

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
  const end = paths.route(start, { x: 80, z: 80 }).at(-1);
  assert.ok(Math.hypot(end.x, end.z) <= 56 && end.x > 36 && end.z > 36);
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
