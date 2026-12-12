import test from 'node:test';
import assert from 'node:assert/strict';
import { Paths } from '../src/navigation.js';
import { activity, visitPlayer } from '../src/behavior.js';
import { beds } from '../src/work.js';
import { walk } from '../src/crew.js';
import { plot } from '../src/projects.js';

function actor(id, state, x = 3) {
  const home = { x, z: 2 };
  return {
    agent: { id, role: 'worker' },
    seed: Number(id),
    home,
    state,
    root: { position: { ...home }, rotation: {} },
  };
}
function simulation(...crew) {
  const actors = new Map(crew.map((m) => [m.agent.id, m]));
  const site = plot(0, 0, 'loom'),
    spells = [];
  const world = {
    actors,
    paths: new Paths(),
    plots: [site],
    season: 97,
    spell: (id) => spells.push(id),
  };
  function tick(i) {
    for (const m of actors.values()) m.action = activity(m, world, i / 20, 0.05, walk);
  }
  return { tick, spells, site, world };
}

test('a snoozed agent walks to a bed and gets back to work on waking', () => {
  const agent = actor('2', 'snoozed');
  agent.bed = 1;
  const { tick } = simulation(agent);
  tick(0);
  assert.equal(agent.action, 'run');
  for (let i = 1; i <= 500; i++) tick(i);
  assert.equal(agent.action, 'sleep');
  const position = agent.root.position;
  assert.ok(Math.abs(position.z - beds[1].z) < 0.1);
  Object.assign(agent, { state: 'busy', job: null });
  tick(501);
  assert.equal(agent.action, 'run');
  for (let i = 502; i < 745; i++) tick(i);
  assert.ok(Math.abs(position.z) < 10);
});

test('a courier and lead meet for one handoff, then resume different pursuits', () => {
  const lead = actor('1', 'busy'),
    courier = actor('2', 'busy', -2);
  courier.agent.parent = { agent: '1' };
  const { tick, spells } = simulation(lead, courier);
  const acts = new Set();
  for (let i = 0; i < 190; i++) {
    tick(i);
    if (lead.action === courier.action) acts.add(lead.action);
  }
  assert.ok(acts.has('relay'));
  assert.deepEqual(spells, ['1']);
  assert.notEqual(lead.action, 'relay');
  for (let i = 190; i < 1400; i++) tick(i);
  assert.ok(spells.length >= 2);
  assert.ok(spells.every((id) => id === '1'));
});

test('a change to sleep breaks a rendezvous without inventing a handoff', () => {
  const lead = actor('1', 'busy'),
    courier = actor('2', 'idle', -2);
  courier.agent.parent = { agent: '1' };
  const { tick, spells } = simulation(lead, courier);
  tick(0);
  Object.assign(lead, { state: 'snoozed', job: null, bed: 0 });
  for (let i = 1; i < 300; i++) tick(i);
  assert.deepEqual(spells, []);
  assert.equal(lead.action, 'sleep');
  assert.notEqual(courier.action, 'wave');
});

test('a call finds an awake partner and a second call changes the act', () => {
  const guest = actor('2', 'idle', -4),
    sleeper = actor('1', 'snoozed', 1);
  sleeper.bed = 0;
  const { world, tick } = simulation(sleeper, guest);
  world.player = actor('0', 'idle', 0);
  assert.equal(visitPlayer(world, 0, 'news'), undefined);
  assert.equal(visitPlayer(world, 0, 'call'), guest);
  for (let i = 0; i < 35; i++) tick(i);
  const act = guest.action;
  assert.equal(act, world.player.job.duet.kind);
  visitPlayer(world, 2, 'call');
  assert.notEqual(world.player.job.duet.kind, act);
});

test('a ready visit ends when the player leaves and does not repeat', () => {
  const guest = actor('2', 'pending', -3);
  guest.bringNews = true;
  const { world, tick } = simulation(guest);
  world.player = actor('0', 'idle', 0);
  visitPlayer(world, 0, 'news');
  for (let i = 0; i < 30; i++) tick(i);
  assert.equal(guest.action, 'news');
  world.player.job = null;
  tick(30);
  assert.notEqual(guest.action, 'news');
  assert.equal(visitPlayer(world, 2, 'news'), undefined);
});

test('a parade fills distinct roles and releases the crew when it ends', () => {
  const cast = Array.from({ length: 5 }, (_, i) => actor(String(i), 'idle', i - 2));
  const leader = actor('10', 'idle');
  const parade = { leader, start: 0, until: 30, parts: ['forge', 'loom', 'crystal'] };
  const world = {
    actors: new Map(cast.map((m) => [m.agent.id, m])),
    paths: new Paths(),
    plots: [],
    season: 4,
    parade,
  };
  for (const m of cast) activity(m, world, 0, 0.05, walk);
  assert.equal(new Set(cast.map((m) => m.job.kind)).size, 5);
  parade.until = 1;
  for (const m of cast) activity(m, world, 1, 0.05, walk);
  assert.ok(cast.every((m) => !m.job.parade));
});

test('busy makers keep working when all projects are full', () => {
  const lead = actor('1', 'busy');
  const { site, tick } = simulation(lead);
  site.touch(0);
  site.touch(1);
  let work = 0;
  for (let i = 0; i < 1200; i++) {
    tick(i);
    if (['crystal', 'loom', 'forge'].includes(lead.action)) work++;
  }
  assert.ok(work > 200);
});

test('a maker gathers, delivers and releases a creation with the player', () => {
  const lead = actor('1', 'busy');
  const { tick, site } = simulation(lead);
  const acts = new Set();
  for (let i = 0; i < 1200 && site.parts.length === 1; i++) {
    tick(i);
    acts.add(lead.action);
  }
  assert.equal(site.parts.length, 2);
  assert.ok(acts.has(site.parts[1]));
  assert.ok(acts.has('deliver'));
  site.touch(61);
  assert.equal(site.needsParts, false);
  site.touch(62);
  assert.equal(site.launched, 62);
  assert.equal(site.add('forge', 63), false);
  site.tick(71);
  assert.equal(site.parts.length, 1);
  assert.notEqual(site.parts[0], 'loom');
});
