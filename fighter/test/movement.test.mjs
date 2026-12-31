import assert from 'node:assert/strict';
import test from 'node:test';
import { createFighterState, MOVE, NO_INPUT, step } from '../src/movement.js';

const hold = (...keys) => ({ ...NO_INPUT, ...Object.fromEntries(keys.map((k) => [k, true])) });
const pair = (a = -1.7, b = 1.7) => [createFighterState(a, a < b ? 1 : -1), createFighterState(b, a < b ? -1 : 1)];
const run = (a, b, input, n) => { for (let i = 0; i < n; i++) step(a, b, input); };

test('walks forward faster than back', () => {
  const [a, b] = pair(); run(a, b, hold('right'), 10);
  const [c, d] = pair(); run(c, d, hold('left'), 10);
  assert.equal(a.state, 'walkForward');
  assert.equal(c.state, 'walkBack');
  assert.ok(a.x + 1.7 > -1.7 - c.x && c.x < -1.7);
});
test('left and right together cancel', () => {
  const [a, b] = pair(); run(a, b, hold('left', 'right'), 10);
  assert.equal(a.x, -1.7); assert.equal(a.state, 'idle');
});
test('crouch stops walking and releases to idle', () => {
  const [a, b] = pair(); run(a, b, hold('down', 'right'), 10);
  assert.equal(a.state, 'crouch'); assert.equal(a.x, -1.7);
  run(a, b, NO_INPUT, 1); assert.equal(a.state, 'idle');
});
test('jump rises, ignores steering in the air, and lands', () => {
  const [a, b] = pair(); run(a, b, hold('up'), 6);
  assert.equal(a.state, 'jump');
  let peak = 0;
  for (let i = 0; i < 60; i++) { step(a, b, hold('left')); peak = Math.max(peak, a.y); if (a.state !== 'jump') break; }
  assert.ok(peak > 1.8); assert.equal(a.y, 0); assert.equal(a.x, -1.7);
});
test('jumping over the opponent swaps facing', () => {
  const [a, b] = pair(-0.8, 0.8); run(a, b, hold('up', 'right'), 8); run(a, b, NO_INPUT, 60);
  assert.ok(a.x > b.x); assert.equal(a.facing, -1); assert.equal(b.facing, 1);
});
test('a jump from point-blank range still crosses over', () => {
  const [a, b] = pair(-MOVE.halfWidth, MOVE.halfWidth); run(a, b, hold('up', 'right'), 8); run(a, b, NO_INPUT, 60);
  assert.ok(a.x > b.x);
});
test('fighters never overlap, leave the stage or leave the screen', () => {
  let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const [a, b] = pair(); let ia = NO_INPUT, ib = NO_INPUT;
  const any = () => ({ left: r() < 0.4, right: r() < 0.4, up: r() < 0.3, down: r() < 0.15 });
  for (let i = 0; i < 60000; i++) {
    if (i % 15 === 0) { ia = any(); ib = any(); }
    step(a, b, ia, ib);
    const edge = MOVE.stageHalf - MOVE.halfWidth + 1e-9;
    assert.ok(Math.abs(a.x) <= edge && Math.abs(b.x) <= edge, `stage at ${i}`);
    assert.ok(Math.abs(a.x - b.x) <= MOVE.maxGap + 1e-6, `gap at ${i}`);
    if (!a.y && !b.y) assert.ok(Math.abs(a.x - b.x) >= MOVE.halfWidth * 2 - 1e-6, `overlap at ${i}: ${a.x} ${b.x}`);
  }
});
