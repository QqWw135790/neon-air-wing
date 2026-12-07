import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, HEIGHT, resizeGame, startGame, step, togglePause } from '../web/game.js';

function playing() {
  const game = createGame(480, () => .5);
  startGame(game);
  return game;
}

test('start resets the round and the ship fires automatically', () => {
  const game = playing();
  game.score = 500;
  game.wave = 4;
  game.shield = 1;
  startGame(game);
  step(game, 1 / 60);
  assert.deepEqual([game.mode, game.score, game.wave, game.shield, game.shots.length], ['playing', 0, 1, 3, 2]);
});

test('a shot destroys an enemy once and increments the score', () => {
  const game = playing();
  game.fireIn = 10;
  game.enemies.push({ x: 240, origin: 240, y: 100, hp: 1, radius: 13, points: 100, color: '#fff', age: 0, phase: 0, speed: 0, fireIn: 10 });
  game.shots.push({ x: 240, y: 102, radius: 4 }, { x: 240, y: 102, radius: 4 });
  assert.deepEqual(step(game, .01), ['blast']);
  assert.equal(game.score, 100);
  assert.equal(game.enemies.length, 0);
});

test('shield prevents repeated damage until the grace period ends and zero shield ends the run', () => {
  const game = playing();
  const threat = () => ({ ...game.ship, radius: 5, vx: 0, vy: 0 });
  game.hazards.push(threat(), threat());
  assert.deepEqual(step(game, .01), ['hit']);
  assert.equal(game.shield, 2);
  step(game, .01);
  assert.equal(game.shield, 2);

  game.invulnerable = 0;
  assert.deepEqual(step(game, .01), ['hit']);
  assert.equal(game.shield, 1);
  game.invulnerable = 0;
  game.hazards.push(threat());
  assert.deepEqual(step(game, .01), ['hit']);
  assert.equal(game.mode, 'over');
  assert.equal(game.shield, 0);
  assert.deepEqual(step(game, .01), []);
});

test('pausing freezes progression and clears drag input', () => {
  const game = playing();
  game.time = 16.99;
  game.target = { x: 50, y: 270 };
  togglePause(game);
  step(game, .02, { x: 1 });
  assert.equal(game.wave, 1);
  assert.equal(game.target, null);
  assert.equal(game.ship.x, 240);
  togglePause(game);
  step(game, .02, { x: 1 });
  assert.equal(game.wave, 2);
  assert.ok(game.ship.x > 240);
});

test('movement respects the visible edges after rotating the viewport', () => {
  const game = playing();
  resizeGame(game, 300);
  assert.equal(game.ship.x, 150);
  for (let i = 0; i < 120; i++) step(game, .01, { x: -1, y: 1 });
  assert.equal(game.ship.x, 21);
  assert.equal(game.ship.y, HEIGHT - 27);
});
