// Movement rules only: no rendering, no DOM. One call to step() is one frame at 60 Hz.
// Units are metres. All tuning lives in MOVE.
export const MOVE = {
  walkForward: 0.056, walkBack: 0.042,
  jumpSpeed: 0.2, jumpDrift: 0.085, gravity: 0.0092,
  prejumpFrames: 4, landFrames: 4,
  halfWidth: 0.72, standHeight: 1.2, crouchHeight: 0.8, // body-blocking height, lower than the art so jumps clear
  stageHalf: 8, maxGap: 6,
};

export const NO_INPUT = Object.freeze({ left: false, right: false, up: false, down: false });

export function createFighterState(x, facing) {
  return { x, y: 0, vx: 0, vy: 0, facing, state: 'idle', frame: 0, jumpDir: 0 };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const isAirborne = (f) => f.state === 'jump';
const height = (f) => (f.state === 'crouch' ? MOVE.crouchHeight : MOVE.standHeight);

function enter(f, state) {
  if (f.state !== state) { f.state = state; f.frame = 0; }
}

// Left + right cancel out, so holding both means standing still.
const direction = (input) => (input.right ? 1 : 0) - (input.left ? 1 : 0);

function stepOne(f, input) {
  f.frame++;
  const dir = direction(input);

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
    if (!isAirborne(f) && Math.abs(other.x - f.x) > 0.05) f.facing = Math.sign(other.x - f.x);
  }
}
