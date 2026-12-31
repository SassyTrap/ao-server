// Fight rules only: no rendering, no DOM. One call to step() is one frame at 60 Hz.
// Units are metres. All tuning lives in MOVE.
import { ATTACKS, isAttack } from './moves.js';

export const MOVE = {
  walkForward: 0.056, walkBack: 0.042,
  jumpSpeed: 0.2, jumpDrift: 0.085, gravity: 0.0092,
  prejumpFrames: 4, landFrames: 4,
  halfWidth: 0.78, standHeight: 1.2, crouchHeight: 0.8, // body-blocking height, lower than the art so jumps clear
  stageHalf: 8, maxGap: 6,
  maxHealth: 100, bufferFrames: 22,
  chainGrace: 16, // a light press this soon after a light attack ends still continues the string
  maxStamina: 3, heavyCost: 1, staminaPerFrame: 1 / 130, // meters are counted in segments
  maxPower: 3, powerDealt: 0.03, powerTaken: 0.015,      // per point of damage
};

export const NO_INPUT = Object.freeze({ left: false, right: false, up: false, down: false, light: false, heavy: false });

export function createFighterState(x, facing) {
  return { x, y: 0, vx: 0, vy: 0, facing, state: 'idle', frame: 0, jumpDir: 0,
    health: MOVE.maxHealth, stamina: MOVE.maxStamina, power: 0, queue: [], connected: false, chainNext: null, chainTime: 0, stun: 0, hurtBy: null };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const isAirborne = (f) => f.state === 'jump';
const height = (f) => (f.state === 'crouch' ? MOVE.crouchHeight : MOVE.standHeight);

function enter(f, state) {
  if (f.state !== state) { f.state = state; f.frame = 0; }
}
function startAttack(f, name) {
  enter(f, name);
  f.connected = false;
  f.chainNext = null;
  f.vx = 0;
}

// Left + right cancel out, so holding both means standing still.
const direction = (input) => (input.right ? 1 : 0) - (input.left ? 1 : 0);

function stepOne(f, input) {
  f.frame++;
  if (f.state !== 'heavy') f.stamina = Math.min(MOVE.maxStamina, f.stamina + MOVE.staminaPerFrame);
  const dir = direction(input);

  // Presses are remembered briefly, so mashing light three times gives the whole string.
  for (const q of f.queue) q.age++;
  f.queue = f.queue.filter((q) => q.age <= MOVE.bufferFrames);
  if (f.state !== 'jump' && f.state !== 'prejump') {
    for (const kind of ['light', 'heavy']) if (input[kind] && f.queue.length < 2) f.queue.push({ kind, age: 0 });
  }

  if (f.state === 'ko' || f.state === 'hurt') {
    f.queue = [];
    f.x += f.vx;
    f.vx *= 0.88;
    if (f.y > 0 || f.vy > 0) { f.vy -= MOVE.gravity; f.y = Math.max(0, f.y + f.vy); if (!f.y) f.vy = 0; }
    if (f.state === 'hurt' && f.frame >= f.stun && !f.y) { f.vx = 0; enter(f, 'idle'); }
    return;
  }
  if (isAttack(f.state)) {
    const a = ATTACKS[f.state];
    if (f.frame <= a.hitFrom) f.x += a.lunge * f.facing;
    if (a.chain && f.frame >= a.chainAt && f.queue[0]?.kind === 'light') {
      f.queue.shift();
      return startAttack(f, a.chain);
    }
    if (f.frame < a.total) return;
    f.chainNext = a.chain ?? null;
    f.chainTime = MOVE.chainGrace;
    enter(f, 'idle');
  }

  if (f.state === 'jump') {
    f.x += f.vx;
    f.vy -= MOVE.gravity;
    f.y += f.vy;
    if (f.y <= 0) { f.y = f.vy = f.vx = 0; enter(f, 'land'); }
    return;
  }
  if (f.state === 'prejump') {
    // The jump direction can still change during the wind-up, then it is locked in.
    f.jumpDir = dir;
    if (f.frame >= MOVE.prejumpFrames) {
      f.vx = dir * MOVE.jumpDrift;
      f.vy = MOVE.jumpSpeed;
      enter(f, 'jump');
    }
    return;
  }
  if (f.state === 'land' && f.frame < MOVE.landFrames) return;

  f.vx = 0;
  const pressed = f.queue.shift();
  if (f.chainNext && --f.chainTime < 0) f.chainNext = null;
  if (pressed?.kind === 'light') return startAttack(f, f.chainNext ?? 'light1');
  if (pressed && f.stamina >= MOVE.heavyCost) { f.stamina -= MOVE.heavyCost; return startAttack(f, 'heavy'); }
  if (input.down) return enter(f, 'crouch');
  if (input.up) { f.jumpDir = dir; return enter(f, 'prejump'); }
  if (!dir) return enter(f, 'idle');
  const forward = dir === f.facing;
  enter(f, forward ? 'walkForward' : 'walkBack');
  f.vx = dir * (forward ? MOVE.walkForward : MOVE.walkBack);
  f.x += f.vx;
}

const inStage = (x) => clamp(x, -MOVE.stageHalf + MOVE.halfWidth, MOVE.stageHalf - MOVE.halfWidth);

function pushApart(a, b) {
  if (a.y >= b.y + height(b) || b.y >= a.y + height(a)) return;
  const overlap = MOVE.halfWidth * 2 - Math.abs(a.x - b.x);
  if (overlap <= 0) return;
  const side = Math.sign(a.x - b.x) || -a.facing;
  const ax = a.x + (side * overlap) / 2;
  const bx = b.x - (side * overlap) / 2;
  a.x = inStage(ax);
  b.x = inStage(bx);
  // Whatever one side could not give because of the wall, the other side gives.
  b.x = inStage(b.x + (a.x - ax));
  a.x = inStage(a.x + (b.x - bx) * (a.x === ax ? 1 : 0));
}

function strike(f, other) {
  const a = ATTACKS[f.state];
  if (!a || f.connected || f.frame < a.hitFrom || f.frame > a.hitTo || other.state === 'ko') return null;
  const gap = (other.x - f.x) * f.facing;
  if (gap < 0 || gap > a.reach || other.y > MOVE.standHeight) return null;
  f.connected = true;
  const combo = other.state === 'hurt';
  f.power = Math.min(MOVE.maxPower, f.power + a.damage * MOVE.powerDealt);
  other.power = Math.min(MOVE.maxPower, other.power + a.damage * MOVE.powerTaken);
  other.health = Math.max(0, other.health - a.damage);
  other.state = other.health ? 'hurt' : 'ko';
  other.frame = 0;
  other.stun = a.stun;
  other.hurtBy = f.state;
  other.facing = -f.facing;
  other.vx = a.push * f.facing;
  other.queue = [];
  return { attacker: f, target: other, move: f.state, stop: a.stop, combo };
}

// Returns the hits that landed this frame.
export function step(a, b, inputA, inputB = NO_INPUT) {
  const beforeA = a.x, beforeB = b.x;
  stepOne(a, inputA);
  stepOne(b, inputB);
  a.x = inStage(a.x);
  b.x = inStage(b.x);
  // Neither fighter may leave the shared screen: whoever moved away is held.
  if (Math.abs(a.x - b.x) > MOVE.maxGap) {
    if (Math.abs(a.x - beforeB) > Math.abs(beforeA - beforeB)) a.x = b.x + Math.sign(a.x - b.x) * MOVE.maxGap;
    else b.x = a.x + Math.sign(b.x - a.x) * MOVE.maxGap;
  }
  pushApart(a, b);
  for (const [f, other] of [[a, b], [b, a]]) {
    const committed = isAirborne(f) || isAttack(f.state) || f.state === 'hurt' || f.state === 'ko';
    if (!committed && Math.abs(other.x - f.x) > 0.05) f.facing = Math.sign(other.x - f.x);
  }
  return [strike(a, b), strike(b, a)].filter(Boolean);
}
