// Every pose the fighter can take. Written for a fighter looking along +x, with +z toward
// the camera, in the model's own units (he is about 0.96 tall). Hands are measured from
// the chest joint, feet from the ground below the hips. Left hand and foot lead.
const TAU = Math.PI * 2;
export const HIP = 0.275;

const BASE = {
  hipX: 0, hipY: HIP, lean: 0.06,         // body position and forward tilt
  hipYaw: 0.8, chestYaw: 0.8,             // 0 faces the camera, PI/2 faces the opponent
  bend: 0.05,                             // extra forward curl of the spine
  headYaw: 1.05, headTilt: 0, ears: 0,
  lx: 0.25, ly: 0.03, lz: -0.05, lStretch: 1, lFist: 1,   // lead hand
  rx: 0.05, ry: 0.05, rz: 0.25, rStretch: 1, rFist: 1,    // rear hand
  lfx: 0.15, lfy: 0, lfz: -0.12, lfr: 0,  // lead foot, with pitch
  rfx: -0.16, rfy: 0, rfz: 0.14, rfr: 0,  // rear foot
  tailLift: 0, tailOut: 0, tailLie: 0, // tailLie: flat along the ground when he is on his back
  spin: 0, roll: 0, rise: 0,
};
export const pose = (p = {}) => ({ ...BASE, ...p });

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const EASE = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  both: (t) => t * t * (3 - 2 * t),
};

// Attack timelines: [frame, easing into this key, pose]. Contact frames match moves.js.
const GUARD = pose();
const TIMELINES = {
  // Quick jab with the lead hand.
  light1: [
    [0, 'out', pose({ hipYaw: 0.9, chestYaw: 1.0, lx: 0.12, ly: 0.02 })],
    [4, 'in', pose({ hipX: 0.05, lean: 0.14, hipYaw: 0.6, chestYaw: 0.4, headYaw: 1.2, lx: 0.4, ly: 0.07, lz: -0.02, lStretch: 1.25, lFist: 1.22, rx: 0.02, ry: 0.07, lfx: 0.2, ears: -0.35 })],
    [8, 'out', pose({ hipX: 0.05, lean: 0.12, hipYaw: 0.65, chestYaw: 0.45, headYaw: 1.2, lx: 0.38, ly: 0.06, lz: -0.02, lStretch: 1.15, lFist: 1.1, lfx: 0.2, ears: -0.2 })],
    [19, 'both', GUARD],
  ],
  // Rear cross: hips and shoulders turn right through.
  light2: [
    [0, 'out', pose({ hipX: 0.03, hipYaw: 0.6, chestYaw: 0.4, rx: -0.04, ry: 0.02, lx: 0.24 })],
    [5, 'in', pose({ hipX: 0.1, hipY: HIP - 0.015, lean: 0.22, hipYaw: 1.35, chestYaw: 1.85, headYaw: 1.3, rx: 0.44, ry: 0.06, rz: 0.02, rStretch: 1.3, rFist: 1.28, lx: 0.12, ly: 0.02, lz: -0.14, lfx: 0.23, rfx: -0.15, rfr: -0.5, rfy: 0.02, ears: -0.45 })],
    [9, 'out', pose({ hipX: 0.1, hipY: HIP - 0.015, lean: 0.2, hipYaw: 1.35, chestYaw: 1.8, headYaw: 1.3, rx: 0.41, ry: 0.05, rz: 0.03, rStretch: 1.15, rFist: 1.12, lx: 0.12, ly: 0.02, lz: -0.14, lfx: 0.23, rfx: -0.15, rfr: -0.45, rfy: 0.02, ears: -0.3 })],
    [22, 'both', GUARD],
  ],
  // Rising uppercut that finishes the string.
  light3: [
    [0, 'out', pose({ hipX: 0.08, hipYaw: 1.3, chestYaw: 1.6, lx: 0.12, ly: -0.08 })],
    [4, 'out', pose({ hipX: 0.06, hipY: HIP - 0.07, lean: 0.3, bend: 0.16, hipYaw: 1.25, chestYaw: 1.5, lx: 0.1, ly: -0.17, lz: -0.12, lfx: 0.2, rfx: -0.18, ears: 0.35, headTilt: 0.1 })],
    [8, 'in', pose({ hipX: 0.12, hipY: HIP + 0.03, rise: 0.07, lean: -0.1, bend: -0.08, hipYaw: 0.45, chestYaw: 0.2, headYaw: 1.1, headTilt: 0.2, lx: 0.27, ly: 0.33, lz: 0, lStretch: 1.25, lFist: 1.4, rx: -0.1, ry: -0.06, rz: 0.22, lfx: 0.16, lfr: -0.6, rfx: -0.12, rfr: -0.7, ears: -0.7, tailLift: -0.35 })],
    [15, 'out', pose({ hipX: 0.1, hipY: HIP + 0.02, rise: 0.05, lean: -0.12, bend: -0.08, hipYaw: 0.4, chestYaw: 0.15, headYaw: 1.0, headTilt: 0.2, lx: 0.22, ly: 0.35, lz: 0, lStretch: 1.12, lFist: 1.15, rx: -0.1, ry: -0.06, rz: 0.22, lfx: 0.16, lfr: -0.5, rfx: -0.12, rfr: -0.6, ears: 0.1, tailLift: -0.2 })],
    [22, 'both', pose({ hipX: 0.03, hipY: HIP - 0.05, lean: 0.16, bend: 0.1, ears: 0.4 })],
    [34, 'both', GUARD],
  ],
  // Coil, then a full turn that brings the tail round like a bat.
  heavy: [
    [0, 'out', GUARD],
    [11, 'out', pose({ hipX: -0.05, hipY: HIP - 0.07, lean: 0.2, bend: 0.15, spin: -0.75, chestYaw: 0.35, headYaw: 1.5, lx: 0.14, ly: -0.02, lz: 0.08, rx: -0.02, ry: -0.03, tailOut: 0.35, ears: 0.5, lfx: 0.17, rfx: -0.18 })],
    [14, 'in', pose({ hipX: 0.06, hipY: HIP - 0.02, lean: 0.05, spin: 0.9, chestYaw: 1.0, headYaw: 1.4, lx: 0.16, lz: -0.15, rx: -0.06, tailOut: 1, tailLift: 0.1, ears: -0.7 })],
    [17, 'linear', pose({ hipX: 0.12, hipY: HIP, lean: 0.0, spin: 2.8, chestYaw: 1.15, headYaw: 1.4, lx: 0.18, ly: 0.02, lz: -0.2, rx: -0.08, ry: 0.03, rz: 0.27, tailOut: 1, tailLift: 0.12, ears: -0.7, rfr: -0.3, rfy: 0.03 })],
    [23, 'out', pose({ hipX: 0.12, hipY: HIP, lean: 0.0, spin: 3.7, chestYaw: 1.1, headYaw: 1.4, lx: 0.18, ly: 0.02, lz: -0.2, rx: -0.08, ry: 0.03, rz: 0.27, tailOut: 1, tailLift: 0.08, ears: -0.5, rfr: -0.3, rfy: 0.03 })],
    [35, 'both', pose({ hipX: 0.03, hipY: HIP - 0.05, lean: 0.16, bend: 0.1, spin: TAU, tailOut: 0.3, ears: 0.45 })],
    [46, 'both', pose({ spin: TAU })],
  ],
};

function sample(keys, frame) {
  let i = 1;
  while (i < keys.length - 1 && frame > keys[i][0]) i++;
  const [from, , a] = keys[i - 1], [to, ease, b] = keys[i];
  const t = EASE[ease](clamp((frame - from) / (to - from), 0, 1));
  const out = {};
  for (const k in a) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

export function poseFor(f, time, stride) {
  if (TIMELINES[f.state]) return sample(TIMELINES[f.state], f.frame);
  const bob = Math.sin(time * 6);
  switch (f.state) {
    case 'walkForward': case 'walkBack': {
      const back = f.state === 'walkBack';
      const foot = (a) => [Math.cos(a) * 0.12, Math.max(0, -Math.sin(a)) * 0.07, Math.min(0, Math.sin(a)) * (back ? -0.2 : 0.5)];
      const [lx, ly, lr] = foot(stride), [rx, ry, rr] = foot(stride + Math.PI);
      const sway = Math.cos(stride);
      return pose({
        lfx: 0.07 + lx, lfy: ly, lfr: lr, rfx: -0.07 + rx, rfy: ry, rfr: rr,
        hipY: HIP - 0.012 + Math.abs(Math.sin(stride)) * 0.02, lean: back ? -0.06 : 0.17,
        hipYaw: 0.95 - sway * 0.12, chestYaw: 0.85 + sway * 0.12, headTilt: back ? 0 : 0.06,
        lx: 0.24 - sway * 0.03, rx: 0.06 + sway * 0.03, ears: back ? 0.15 : 0.3 + Math.sin(stride * 2) * 0.1,
      });
    }
    case 'crouch':
      return pose({ hipX: -0.02, hipY: HIP - 0.105 + bob * 0.003, lean: 0.34, bend: 0.3, headTilt: 0.4, ears: 0.75,
        lx: 0.23, ly: 0.05, rx: 0.12, ry: 0.07, rz: 0.2, lfx: 0.19, rfx: -0.2, tailLift: -0.1 });
    case 'prejump':
      return pose({ hipY: HIP - 0.1, lean: 0.32, bend: 0.22, headTilt: 0.25, ears: 0.6, lx: 0.02, ly: -0.16, lz: -0.2, rx: -0.12, ry: -0.14 });
    case 'land':
      return pose({ hipY: HIP - 0.095, lean: 0.28, bend: 0.2, headTilt: 0.15, ears: -0.4, lx: 0.2, ly: -0.1, lz: -0.16, rx: 0, ry: -0.1, rz: 0.27, lfx: 0.18, rfx: -0.19 });
    case 'jump': {
      const rise = f.vy / 0.2;
      if (rise > 0.7) return pose({ lean: 0, bend: -0.05, lx: 0.2, ly: 0.2, rx: 0, ry: 0.22, ears: 0.8, lfx: 0.05, lfr: -0.7, rfx: -0.1, rfr: -0.9, tailLift: 0.3 });
      if (rise > -0.55) return pose({ lean: f.jumpDir ? 0.25 : 0.1, bend: f.jumpDir ? 0.35 : 0.1, lx: 0.23, ly: -0.03, rx: 0.1, ry: -0.02, rz: 0.22, ears: 0.2,
        lfx: 0.14, lfy: 0.1, lfr: 0.2, rfx: -0.05, rfy: 0.08, rfr: -0.2 });
      return pose({ lean: 0.04, lx: 0.2, ly: 0.12, lz: -0.2, rx: -0.05, ry: 0.14, rz: 0.28, ears: -0.7, lfx: 0.12, lfy: 0.01, lfr: 0.2, rfx: -0.12, rfy: 0.02, tailLift: -0.35 });
    }
    case 'hurt': {
      const strong = f.hurtBy === 'heavy' || f.hurtBy === 'light3';
      const back = clamp(1 - f.frame / f.stun, 0, 1) ** 0.7 * (strong ? 1.5 : 1);
      const side = f.hurtBy === 'light2' ? -1 : 1;
      return pose({ hipX: -0.05 * back, hipY: HIP - 0.03 * back, lean: 0.06 - 0.32 * back, bend: 0.05 - 0.14 * back, headTilt: -0.4 * back, headYaw: 1.05 - side * 0.45 * back,
        chestYaw: 0.8 + side * 0.3 * back, lx: 0.25 + 0.03 * back, ly: 0.03 - 0.06 * back, lz: -0.05 - 0.16 * back, rx: 0.05 + 0.08 * back, ry: 0.05 - 0.02 * back,
        rfx: -0.16 - 0.06 * back, lfr: 0.35 * back, lfy: 0.02 * back, ears: 0.9 * back, tailLift: -0.2 * back });
    }
    case 'ko': {
      const t = EASE.out(clamp(f.frame / 26, 0, 1)), hop = Math.sin(clamp(f.frame / 26, 0, 1) * Math.PI);
      return pose({ roll: 1.42 * t, rise: hop * 0.16 - 0.07 * t, lean: -0.08, bend: -0.1, headTilt: -0.15, headYaw: 0.75, hipYaw: 0.6, chestYaw: 0.5,
        lx: 0.12, ly: 0.2, lz: -0.2, rx: -0.12, ry: 0.16, rz: 0.27, lfx: 0.13, rfx: -0.08, lfr: 0.4, rfr: 0.2, ears: 0.7, tailLie: t, tailOut: t });
    }
    default:
      return pose({ hipY: HIP - 0.01 + bob * 0.008, bend: 0.06 - bob * 0.02, ears: bob * 0.07, headTilt: bob * 0.02,
        lx: 0.25 + Math.cos(time * 6) * 0.01, ly: 0.03 + bob * 0.012, ry: 0.05 - bob * 0.01 });
  }
}
