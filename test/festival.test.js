import test from 'node:test';
import assert from 'node:assert/strict';
import { festivals } from '../src/festival.js';
import { plot } from '../src/projects.js';

const maker = { agent: { id: '1' }, state: 'busy' };

test('three different workshop colors bring a dragon to the maker', () => {
  const player = {},
    crew = new Map([['1', maker]]),
    event = festivals(player, crew);
  const one = plot(0, 0, 'loom');
  one.add('loom', 1, '1');
  one.add('forge', 2, '1');
  event.release(one, 9, false);
  assert.equal(event.current, undefined);
  const three = plot(0, 0, 'loom');
  three.add('crystal', 10, '1');
  three.add('forge', 11, '1');
  event.release(three, 18, false);
  assert.equal(event.current.leader, maker);
  event.interact(20);
  crew.clear();
  event.update(24);
  assert.equal(event.current.leader, player);
  event.interact(25);
  event.update(29);
  assert.equal(event.current, undefined);
});

test('a missing leader ends the procession without moving the player', () => {
  const crew = new Map([['1', maker]]),
    event = festivals({}, crew);
  const site = plot(0, 0, 'forge');
  site.add('loom', 1, '1');
  site.add('crystal', 2, '1');
  event.release(site, 9, false);
  crew.clear();
  event.update(10);
  event.update(14);
  assert.equal(event.current, undefined);
});
