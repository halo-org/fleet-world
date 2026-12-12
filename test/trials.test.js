import test from 'node:test';
import assert from 'node:assert/strict';
import { frontiers, radius } from '../src/ranges.js';
import { height } from '../src/valley.js';
import { trial } from '../src/trials.js';

const [chimes, sky, reef, forge] = frontiers;

test('the sanctuaries have level approaches inside the world boundary', () => {
  for (const { x, z, elevation } of frontiers) {
    assert.ok(Math.hypot(x, z) < radius);
    assert.ok(Math.abs(height(x, z + 9) - elevation) < 0.001);
    assert.ok(Math.abs(height(x, z) - elevation) < 0.001);
  }
});

test('a wrong crystal repeats the same melody and a correct echo wins', () => {
  const game = trial(chimes, false, () => 0);
  game.press();
  game.update(4);
  game.press(2);
  assert.equal(game.phase, 'listen');
  assert.equal(game.bright(0), true);
  game.update(8);
  for (const i of [0, 1, 0, 1]) game.press(i);
  assert.equal(game.phase, 'won');
});

test('a missed gust does not spend a catch or erase a previous one', () => {
  const game = trial(sky, true);
  game.press();
  for (let i = 0; i < 3; i++) {
    game.press();
    assert.equal(game.phase, 'swing');
    game.update(1.5 * (i + 1));
    game.press();
  }
  assert.equal(game.phase, 'won');
});

test('a bite waits for the player and needs a fresh cast interval', () => {
  const game = trial(reef, false, () => 0.1);
  game.press();
  game.update(80);
  assert.equal(game.phase, 'bite');
  game.press();
  game.press();
  assert.equal(game.phase, 'wait');
  game.update(84);
  game.press();
  game.update(92);
  game.press();
  assert.equal(game.phase, 'won');
});

test('hearth hints can recover every reachable pattern', () => {
  for (let mask = 0; mask < 8; mask++) {
    const game = trial(forge, false, () => 0);
    game.press();
    for (let i = 0; i < 3; i++) if (mask & (1 << i)) game.press(i);
    for (let i = 0; i < 3 && game.phase !== 'won'; i++) {
      game.press();
      game.press(Number(game.title().at(-1)) - 1);
    }
    assert.equal(game.phase, 'won');
  }
});
