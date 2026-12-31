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
  const any = () => ({ left: r() < 0.4, right: r() < 0.4, up: r() < 0.3, down: r() < 0.15, light: r() < 0.03, heavy: r() < 0.02 });
  for (let i = 0; i < 60000; i++) {
    a.health = b.health = MOVE.maxHealth;
    if (i % 15 === 0) { ia = any(); ib = any(); }
    step(a, b, ia, ib);
    const edge = MOVE.stageHalf - MOVE.halfWidth + 1e-9;
    assert.ok(Math.abs(a.x) <= edge && Math.abs(b.x) <= edge, `stage at ${i}`);
    assert.ok(Math.abs(a.x - b.x) <= MOVE.maxGap + 1e-6, `gap at ${i}`);
    if (!a.y && !b.y) assert.ok(Math.abs(a.x - b.x) >= MOVE.halfWidth * 2 - 1e-6, `overlap at ${i}: ${a.x} ${b.x}`);
  }
});

const press = (kind) => ({ ...NO_INPUT, [kind]: true });
const close = () => pair(-0.8, 0.8);
function play(a, b, script, n) {
  const states = [], hits = [];
  for (let i = 0; i < n; i++) {
    hits.push(...step(a, b, script[i] ?? NO_INPUT).map((h) => h.move));
    if (states.at(-1) !== a.state) states.push(a.state);
  }
  return { states, hits };
}
test('one light press is one jab', () => {
  const [a, b] = close(); const r = play(a, b, { 0: press('light') }, 80);
  assert.deepEqual(r.states, ['light1', 'idle']); assert.deepEqual(r.hits, ['light1']);
});
for (const [name, gaps] of [['mashed', [0, 5, 10]], ['steady', [0, 12, 26]], ['frantic', [0, 1, 2]], ['slow', [0, 20, 44]]]) {
  test(`three ${name} light presses are a true three-hit combo`, () => {
    const [a, b] = close(); let dropped = false, seen = 0;
    const script = Object.fromEntries(gaps.map((g) => [g, press('light')])), hits = [];
    for (let i = 0; i < 90; i++) {
      for (const h of step(a, b, script[i] ?? NO_INPUT)) { hits.push(h.move); if (seen++ && !h.combo) dropped = true; }
    }
    assert.deepEqual(hits, ['light1', 'light2', 'light3']); assert.equal(dropped, false);
    assert.equal(b.health, 80); assert.equal(a.state, 'idle');
  });
}
test('the string animates in full without touching anyone', () => {
  const [a, b] = pair(-3, 3); const r = play(a, b, { 0: press('light'), 8: press('light'), 20: press('light') }, 90);
  assert.deepEqual(r.states, ['light1', 'light2', 'light3', 'idle']); assert.deepEqual(r.hits, []);
});
test('heavy hits once, hurts more and shoves the target away', () => {
  const [a, b] = close(); const from = b.x; const r = play(a, b, { 0: press('heavy') }, 90);
  assert.deepEqual(r.hits, ['heavy']); assert.equal(b.health, 82); assert.ok(b.x > from + 0.8); assert.equal(b.state, 'idle');
});
test('attacks work when facing left', () => {
  const [a, b] = pair(0.8, -0.8); assert.deepEqual(play(a, b, { 0: press('heavy') }, 60).hits, ['heavy']);
});
test('no health left means a knockout, and no further hits', () => {
  const [a, b] = close(); b.health = 4; play(a, b, { 0: press('light'), 5: press('light') }, 90);
  assert.equal(b.state, 'ko'); assert.equal(b.health, 0);
});
test('a heavy costs one stamina segment, is refused when empty, and stamina refills', () => {
  const [a, b] = pair(-3, 3); a.stamina = 1; play(a, b, { 0: press('heavy') }, 47);
  assert.ok(a.stamina < 0.1); assert.deepEqual(play(a, b, { 0: press('heavy') }, 5).states, ['idle']);
  run(a, b, NO_INPUT, 500); assert.equal(a.stamina, MOVE.maxStamina);
});
test('landing hits builds power', () => {
  const [a, b] = close(); play(a, b, { 0: press('heavy') }, 60); assert.ok(a.power > b.power && b.power > 0);
});
test('waiting too long starts the string over', () => {
  const [a, b] = pair(-3, 3);
  assert.deepEqual(play(a, b, { 0: press('light'), 45: press('light') }, 80).states, ['light1', 'idle', 'light1', 'idle']);
});
