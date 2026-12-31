// Bruzzle: an original round-bellied brawler with stone knuckles, a mint mane,
// one snapped horn and a snaggletooth. Built facing +x, then turned toward the foe.
import * as THREE from 'three';
import { ball, mesh, spike, toon } from './toon.js';

export const PALETTES = {
  bruzzle: { fur: 0x8b46a8, belly: 0xffe2b8, mane: 0x6fe0b8, skin: 0xff7f73, stone: 0x596a8c, horn: 0xffedc4, eye: 0xffd23f, wrap: 0xf2543d },
  grumbit: { fur: 0x1f8f94, belly: 0xffeccb, mane: 0xffb52e, skin: 0xff8f9f, stone: 0x6b4a43, horn: 0xffe2c9, eye: 0xc8f04a, wrap: 0x4a3aa8 },
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const LINE = 0.016;
const ARM = 0.34, LEG = 0.27, HIP_Z = 0.21, SHOULDER = V(0.02, 0.5, 0.4);

// Every pose is a flat list of numbers, so any two can be blended.
// hand / foot are [x, y, z]; z is measured outward from the body's centre line.
const pose = (p) => ({
  hipX: 0, hipY: 0.6, lean: 0.06, squash: 1, head: 0, ears: 0, spin: 0, mouth: 0.25,
  hfx: 0.6, hfy: 0.98, hfz: 0.4, hbx: 0.42, hby: 0.86, hbz: 0.5,
  ffx: 0.27, ffy: 0, ffr: 0, fbx: -0.3, fby: 0, fbr: 0, ...p,
});
const TAU = Math.PI * 2;

function poseFor(f, t) {
  const bob = Math.sin(t * 5.2);
  switch (f.state) {
    case 'walkForward': case 'walkBack': {
      const p = f.stride, back = f.state === 'walkBack', reach = 0.27;
      const foot = (a) => { const lift = Math.max(0, -Math.sin(a)); return [Math.cos(a) * reach, lift * 0.17, back ? lift * 0.2 : lift * -0.35 + Math.max(0, Math.cos(a)) * 0.25]; };
      const [ffx, ffy, ffr] = foot(p), [fbx, fby, fbr] = foot(p + Math.PI);
      const sway = Math.cos(p) * 0.11;
      return pose({
        ffx, ffy, ffr, fbx, fby, fbr, hipY: 0.58 + Math.abs(Math.sin(p)) * 0.05,
        lean: back ? -0.1 : 0.17, head: back ? 0.06 : -0.1, ears: Math.sin(p * 2) * 0.2,
        hfx: 0.6 - sway, hfy: 0.96 + Math.sin(p * 2) * 0.03, hbx: 0.42 + sway, mouth: back ? 0.1 : 0.4,
      });
    }
    case 'crouch':
      return pose({ hipY: 0.31 + bob * 0.008, hipX: -0.04, squash: 0.84, lean: 0.24, head: -0.16, ears: -0.55, mouth: 0.05,
        hfx: 0.55, hfy: 0.7, hfz: 0.34, hbx: 0.47, hby: 0.62, hbz: 0.42, ffx: 0.34, fbx: -0.38 });
    case 'prejump':
      return pose({ hipY: 0.3, squash: 0.76, lean: 0.25, ears: 0.5, mouth: 0, hfx: 0.2, hfy: 0.42, hfz: 0.62, hbx: -0.1, hby: 0.42, hbz: 0.66 });
    case 'land':
      return pose({ hipY: 0.32, squash: 0.78, lean: 0.2, ears: 0.6, mouth: 0.1, hfx: 0.6, hfy: 0.45, hfz: 0.6, hbx: 0.3, hby: 0.4, hbz: 0.66, ffx: 0.36, fbx: -0.38 });
    case 'jump': {
      const rise = THREE.MathUtils.clamp(f.vy / 0.2, -1, 1);
      const forward = f.jumpDir * f.facing;
      if (rise > 0.72) return pose({ hipY: 0.66, squash: 1.16, lean: 0.05, ears: -0.6, mouth: 0.8,
        hfx: 0.45, hfy: 1.5, hfz: 0.5, hbx: 0.15, hby: 1.45, hbz: 0.56, ffx: 0.05, ffy: 0.0, ffr: -0.9, fbx: -0.2, fby: 0.02, fbr: -1 });
      if (rise > -0.55) return pose({ hipY: 0.66, squash: forward ? 0.88 : 1, lean: forward ? 0.4 : 0.12, ears: 0.2, mouth: 0.6,
        hfx: 0.56, hfy: 0.85, hbx: 0.44, hby: 0.76, hbz: 0.44, ffx: 0.26, ffy: 0.33, ffr: 0.2, fbx: -0.04, fby: 0.27, fbr: -0.2 });
      return pose({ hipY: 0.64, squash: 1.08, lean: 0.03, ears: 0.9, mouth: 0.7,
        hfx: 0.42, hfy: 1.2, hfz: 0.66, hbx: 0.05, hby: 1.18, hbz: 0.7, ffx: 0.24, ffy: 0.03, ffr: 0.2, fbx: -0.22, fby: 0.05, fbr: -0.2 });
    }
    default:
      return pose({ hipY: 0.58 + bob * 0.022, squash: 1 + bob * 0.018, ears: bob * 0.1, head: bob * 0.03,
        hfx: 0.6 + Math.cos(t * 5.2) * 0.03, hfy: 0.98 + bob * 0.04, hby: 0.86 - bob * 0.03 });
  }
}

// Two equal bones from a to b, bending toward `pole`. Returns the joint; pulls b in if out of reach.
function bend(a, b, bone, pole) {
  const d = b.clone().sub(a);
  const len = Math.min(d.length(), bone * 1.98);
  d.normalize();
  b.copy(a).addScaledVector(d, len);
  const out = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return a.clone().addScaledVector(d, len / 2).addScaledVector(out, Math.sqrt(Math.max(0, bone * bone - (len * len) / 4)));
}
function span(m, a, b) {
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
}

function buildHead(c, mat) {
  const head = new THREE.Group();
  head.add(mesh(ball(0.44, 0.39, 0.46), mat.fur, LINE));
  const muzzle = mesh(ball(0.25, 0.19, 0.31), mat.belly, LINE);
  muzzle.position.set(0.27, -0.12, 0);
  const nose = mesh(ball(0.07, 0.055, 0.1), mat.skin, 0.01);
  nose.position.set(0.51, -0.02, 0);
  head.add(muzzle, nose);

  // Lower jaw hangs from a hinge so the mouth can open.
  const jaw = new THREE.Group();
  jaw.position.set(0.16, -0.2, 0);
  const chin = mesh(ball(0.25, 0.1, 0.27), mat.belly, LINE);
  chin.position.set(0.12, -0.05, 0);
  const gum = mesh(ball(0.22, 0.05, 0.23), mat.mouth);
  gum.position.set(0.12, 0.025, 0);
  jaw.add(chin, gum);
  for (const [z, h] of [[0.15, 0.17], [-0.15, 0.1]]) {
    const tooth = mesh(new THREE.ConeGeometry(0.045, h, 8), mat.tooth, 0.009);
    tooth.position.set(0.29, 0.03 + h / 2, z);
    tooth.rotation.z = -0.15;
    jaw.add(tooth);
  }
  head.add(jaw);

  const lids = [];
  for (const s of [1, -1]) {
    const eye = new THREE.Group();
    eye.position.set(0.31, 0.13, s * 0.2);
    eye.rotation.y = -s * 0.42;
    const white = mesh(ball(0.085, 0.135, 0.12), mat.eye, 0.012);
    const pupil = mesh(ball(0.05, 0.088, 0.06), mat.ink);
    pupil.position.set(0.052, -0.012, -s * 0.012);
    const glint = mesh(ball(0.02, 0.028, 0.022, 10), mat.glint);
    glint.position.set(0.092, 0.03, 0.018);
    eye.add(white, pupil, glint);
    lids.push(eye);
    // Heavy, cross eyebrows: cute face, bad attitude.
    const brow = mesh(new THREE.CapsuleGeometry(0.042, 0.17, 4, 8).rotateX(Math.PI / 2), mat.mane, 0.012);
    brow.position.set(0.37, 0.27, s * 0.17);
    brow.rotation.set(-s * 0.42, -s * 0.4, 0);
    head.add(eye, brow);
  }

  const ears = [];
  for (const s of [1, -1]) {
    const ear = new THREE.Group();
    ear.position.set(-0.08, 0.16, s * 0.38);
    const flap = mesh(ball(0.13, 0.075, 0.27), mat.fur, LINE);
    flap.position.z = s * 0.2;
    const inner = mesh(ball(0.085, 0.045, 0.19), mat.skin);
    inner.position.set(0.045, 0.02, s * 0.2);
    ear.add(flap, inner);
    ears.push(ear);
    head.add(ear);
  }

  const horn = mesh(spike([[0, 0, 0], [0.07, 0.17, 0.06], [0.22, 0.29, 0.08]], 0.085), mat.horn, 0.013);
  horn.position.set(0.02, 0.3, 0.22);
  const stump = mesh(new THREE.CylinderGeometry(0.062, 0.088, 0.13, 7), mat.horn, 0.013);
  stump.position.set(0.04, 0.38, -0.22);
  stump.rotation.x = -0.25;
  const bandage = mesh(new THREE.CylinderGeometry(0.083, 0.094, 0.055, 10), mat.wrap, 0.01);
  bandage.position.set(0.04, 0.37, -0.217);
  bandage.rotation.x = -0.25;
  head.add(horn, stump, bandage);

  for (const [x, y, z, r] of [[0.1, 0.35, 0, 0.13], [-0.08, 0.37, 0.05, 0.14], [-0.24, 0.29, -0.04, 0.14], [-0.35, 0.15, 0.03, 0.13]]) {
    const tuft = mesh(spike([[0, 0, 0], [-0.05, 0.14, 0], [-0.21, 0.2, 0]], r), mat.mane, 0.013);
    tuft.position.set(x, y, z);
    tuft.rotation.z = x < -0.2 ? 0.8 : 0.1;
    head.add(tuft);
  }
  return { head, jaw, ears, eyes: lids };
}

function buildFist(mat, s) {
  const g = new THREE.Group();
  g.add(mesh(ball(0.235, 0.215, 0.215), mat.fur, LINE));
  for (let i = 0; i < 3; i++) {
    const rock = mesh(new THREE.DodecahedronGeometry(0.093, 0), mat.stone, 0.012);
    rock.position.set(0.17, 0.05 - Math.abs(i - 1) * 0.02, (i - 1) * 0.135);
    rock.rotation.set(i, i * 2, 0.4);
    g.add(rock);
  }
  const thumb = mesh(ball(0.095, 0.075, 0.075), mat.fur, 0.012);
  thumb.position.set(0.08, 0.12, -s * 0.15);
  const cuff = mesh(new THREE.TorusGeometry(0.145, 0.045, 8, 18).rotateY(Math.PI / 2), mat.wrap, 0.011);
  cuff.position.x = -0.17;
  g.add(thumb, cuff);
  return g;
}

function buildFoot(mat) {
  const g = new THREE.Group();
  const sole = mesh(ball(0.23, 0.12, 0.165), mat.fur, LINE);
  sole.position.set(0.07, 0.11, 0);
  g.add(sole);
  for (let i = -1; i <= 1; i++) {
    const claw = mesh(ball(0.055, 0.045, 0.045, 12), mat.horn, 0.009);
    claw.position.set(0.27 - Math.abs(i) * 0.03, 0.075, i * 0.095);
    g.add(claw);
  }
  return g;
}

export function createMonster(palette) {
  const c = palette;
  const mat = {
    fur: toon(c.fur), belly: toon(c.belly), mane: toon(c.mane), skin: toon(c.skin), stone: toon(c.stone),
    horn: toon(c.horn), wrap: toon(c.wrap), eye: toon(c.eye, { emissive: c.eye, emissiveIntensity: 0.25 }),
    mouth: toon(0x7a1f3d), tooth: toon(0xfffbee), ink: new THREE.MeshBasicMaterial({ color: 0x24102a }), glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  };
  const object = new THREE.Group();
  const spinner = new THREE.Group(); // somersault pivot, at belly height
  const body = new THREE.Group();
  object.add(spinner);
  spinner.add(body);

  const torso = new THREE.Group();
  const barrel = mesh(ball(0.42, 0.47, 0.44), mat.fur, LINE);
  barrel.position.y = 0.24;
  const belly = mesh(ball(0.33, 0.37, 0.34), mat.belly);
  belly.position.set(0.125, 0.2, 0);
  torso.add(barrel, belly);
  for (const [y, x] of [[0.5, -0.32], [0.29, -0.4], [0.08, -0.38]]) {
    const tuft = mesh(spike([[0, 0, 0], [-0.1, 0.06, 0], [-0.2, 0.0, 0]], 0.12), mat.mane, 0.013);
    tuft.position.set(x, y, 0);
    torso.add(tuft);
  }
  const { head, jaw, ears, eyes } = buildHead(c, mat);
  torso.add(head);
  body.add(torso);

  const tail = [];
  let parent = torso;
  for (let i = 0; i < 4; i++) {
    const link = new THREE.Group();
    link.position.set(i ? -0.13 : -0.33, i ? 0 : 0.0, 0);
    const last = i === 3;
    const bit = mesh(last ? new THREE.DodecahedronGeometry(0.13, 0) : ball(0.11 - i * 0.012), last ? mat.stone : mat.fur, 0.013);
    bit.position.x = last ? -0.08 : -0.05;
    link.add(bit);
    parent.add(link);
    parent = link;
    tail.push(link);
  }

  const limb = (r, len, m) => { const l = mesh(new THREE.CapsuleGeometry(r, len, 6, 14), m, LINE); body.add(l); return l; };
  const sides = [1, -1].map((s) => {
    const fist = buildFist(mat, s), foot = buildFoot(mat);
    body.add(fist, foot);
    return { s, fist, foot, upper: limb(0.1, ARM, mat.fur), fore: limb(0.125, ARM, mat.fur), thigh: limb(0.14, LEG, mat.fur), shin: limb(0.115, LEG, mat.fur) };
  });

  let now = pose({}), turn = null, stride = 0, lastX = null, drag = 0, spin = 0, clock = Math.random() * 3;

  function update(f, dt) {
    clock += dt;
    const dx = lastX === null ? 0 : f.x - lastX;
    lastX = f.x;
    // The stride follows distance covered, so planted feet do not skate.
    if (f.state.startsWith('walk')) stride = (stride + dx * f.facing * (Math.PI / 0.54)) % TAU;
    else stride = 0;

    const want = poseFor({ ...f, stride }, clock);
    const quick = f.state === 'prejump' || f.state === 'land' ? 34 : f.state.startsWith('walk') ? 24 : 16;
    const k = 1 - Math.exp(-quick * dt);
    for (const key in now) now[key] += (want[key] - now[key]) * k;

    // Diagonal jumps turn one full somersault, in the direction of travel.
    if (f.state === 'jump' && f.jumpDir) {
      const p = THREE.MathUtils.smoothstep(f.frame, 7, 36);
      spin = -p * TAU * f.jumpDir * f.facing;
    } else spin = 0;

    const target = f.facing > 0 ? -0.5 : -(Math.PI - 0.5);
    turn = turn === null ? target : turn + (target - turn) * (1 - Math.exp(-15 * dt));
    object.position.set(f.x, f.y, 0);
    object.rotation.y = turn;
    spinner.position.y = 0.95;
    spinner.rotation.z = spin;
    body.position.y = -0.95;

    const hip = V(now.hipX, now.hipY, 0);
    torso.position.copy(hip);
    torso.rotation.z = -now.lean;
    const wide = 1 / Math.sqrt(now.squash);
    torso.scale.set(wide, now.squash, wide);
    head.position.set(0.1, 0.83, 0);
    head.rotation.z = now.lean * 0.7 + now.head;
    jaw.rotation.z = -now.mouth * 0.55;
    ears.forEach((e, i) => { e.rotation.x = (i ? -1 : 1) * (0.32 + now.ears * 0.8); });
    const blink = clock % 3.4 < 0.11 ? 0.08 : 1;
    for (const e of eyes) e.scale.y = blink;

    drag += ((f.vx * f.facing * 5 - f.vy * 3) - drag) * (1 - Math.exp(-9 * dt));
    tail.forEach((l, i) => { l.rotation.z = -0.32 + i * 0.02 + drag * 0.5 + Math.sin(clock * 5 - i * 0.7) * 0.07; l.rotation.y = Math.sin(clock * 3.1 - i * 0.6) * 0.16; });

    torso.updateMatrix();
    for (const p of sides) {
      const front = p.s < 0; // the far-side limbs lead, so the chest opens to the camera
      const foot = V(front ? now.ffx : now.fbx, (front ? now.ffy : now.fby) + 0.13, p.s * HIP_Z);
      const root = V(hip.x, hip.y + 0.02, p.s * HIP_Z * 0.9);
      const knee = bend(root, foot, LEG, V(1, 0.1, p.s * 0.3));
      span(p.thigh, root, knee);
      span(p.shin, knee, foot);
      p.foot.position.set(foot.x, foot.y - 0.13, foot.z);
      p.foot.rotation.z = front ? now.ffr : now.fbr;

      const hand = V(front ? now.hfx : now.hbx, front ? now.hfy : now.hby, p.s * (front ? now.hfz : now.hbz));
      const shoulder = V(SHOULDER.x, SHOULDER.y, p.s * SHOULDER.z).applyMatrix4(torso.matrix);
      const elbow = bend(shoulder, hand, ARM, V(-0.5, -1, p.s * 0.7));
      span(p.upper, shoulder, elbow);
      span(p.fore, elbow, hand);
      p.fist.position.copy(hand);
      p.fist.quaternion.setFromUnitVectors(V(1, 0, 0), hand.clone().sub(elbow).normalize());
    }
  }
  return { object, update };
}
