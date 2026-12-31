import * as THREE from 'three';
import { loadCharacter } from './models.js';

const CLIPS = ['Cafe_Idle', 'Cafe_Walk', 'Cafe_Reaction'];
const SPEED = 0.6; // units per second
const STRIDE = 0.4; // ground covered per second by the walk clip at normal speed

// What can be done at each kind of spot. `pose` is one of POSES, `prop` one of PROPS.
const ACTIVITIES = {
  bench: { secs: [9, 18], options: [
    { text: 'taking a break', icons: ['☀️', '🎵', '😌'] },
    { text: 'checking their phone', icons: ['📱', '😆', '💬'], pose: 'hold', prop: 'phone' },
    { text: 'reading', icons: ['📖', '🤔'], pose: 'hold', prop: 'book' },
  ] },
  cafe: { secs: [12, 22], options: [
    { text: 'having coffee', icons: ['☕', '😊'], pose: 'sip', prop: 'cup' },
    { text: 'eating lunch', icons: ['🍔', '😋'], pose: 'sip' },
  ] },
  sofa: { secs: [10, 20], options: [
    { text: 'relaxing on the sofa', icons: ['😌', '🎵', '💤'] },
    { text: 'reading', icons: ['📖', '🤔'], pose: 'hold', prop: 'book' },
    { text: 'gaming on their phone', icons: ['🎮', '😆', '📱'], pose: 'hold', prop: 'phone' },
  ] },
  counter: { secs: [4, 7], options: [{ text: 'ordering', icons: ['🍩', '☕', '🤔'] }] },
  ramen: { secs: [12, 20], options: [{ text: 'eating ramen', icons: ['🍜', '😋', '🔥'], pose: 'sip' }] },
  vending: { secs: [4, 7], options: [{ text: 'buying a drink', icons: ['🥤', '🪙'], pose: 'reach' }] },
  shop: { secs: [5, 10], options: [{ text: 'window shopping', icons: ['🛍️', '👀', '💸'] }] },
  fountain: { secs: [5, 10], options: [{ text: 'watching the fountain', icons: ['✨', '💧', '🎵'] }] },
  flowers: { secs: [7, 12], options: [{ text: 'watering the flowers', icons: ['🌷', '💧', '🌱'], pose: 'reach', prop: 'can' }] },
  swing: { secs: [12, 22], options: [{ text: 'on the swings', icons: ['😆', '🎵', '☁️'], pose: 'ropes' }] },
  sand: { secs: [7, 12], options: [{ text: 'building a sandcastle', icons: ['🏰', '🤔', '✨'], pose: 'pet' }] },
  pond: { secs: [7, 13], options: [{ text: 'feeding the ducks', icons: ['🦆', '🍞', '❤️'], pose: 'reach' }] },
  claw: { secs: [7, 13], options: [{ text: 'playing the claw machine', icons: ['🧸', '😤', '😭', '🎉'], pose: 'reach' }] },
  bakery: { secs: [5, 9], options: [{ text: 'choosing some bread', icons: ['🥐', '🍞', '🤔'] }] },
  terrace: { secs: [12, 22], options: [{ text: 'having lunch outside', icons: ['🍔', '☀️', '😋'], pose: 'sip' }, { text: 'having a drink in the shade', icons: ['🥤', '😌'], pose: 'sip', prop: 'cup' }] },
  ice: { secs: [6, 10], options: [{ text: 'eating ice cream', icons: ['🍦', '😋', '🥶'], pose: 'sip', prop: 'cone' }] },
  stage: { secs: [5, 9], options: [{ text: 'waiting for a show', icons: ['🎤', '🎸', '👀'] }] },
  cat: { secs: [6, 11], options: [{ text: 'saying hi to the cat', icons: ['🐱', '❤️', '🐟'], pose: 'pet' }] },
};
const TALK = ['💬', '😄', '❗', '🍜', '😮', '🎮', '💰', '🎵', '❓', '😂', '👍'];

// Directions the arm bones should point, in character space: +z ahead, +y up,
// `out` away from the body. [upper arm, forearm] as [out, up, ahead].
const POSES = {
  hold: { both: true, upper: [0.35, -0.85, 0.4], fore: [-0.4, 0.25, 0.85] },
  sip: { both: false, upper: [0.45, -0.7, 0.55], fore: [-0.45, 0.6, 0.65], bob: 0.55 },
  reach: { both: false, upper: [0.2, -0.45, 0.85], fore: [0, 0.05, 1] },
  cheer: { both: true, upper: [0.55, 0.8, 0.15], fore: [0.1, 1, 0.1], bob: 0.35 },
  wave: { both: false, upper: [0.7, 0.45, 0.2], fore: [0.25, 1, 0.15], bob: 0.3 },
  ropes: { both: true, upper: [0.45, 0.1, 0.5], fore: [-0.15, 1, 0.25] },
  shock: { both: true, upper: [0.9, 0.25, 0.2], fore: [0.7, 0.7, 0.2], bob: 0.2 },
  mic: { both: false, upper: [0.5, -0.5, 0.5], fore: [-0.55, 0.75, 0.45] },
  push: { both: true, upper: [0.15, -0.2, 0.95], fore: [0, 0.1, 1] },
  droop: { both: true, upper: [0.12, -1, 0.3], fore: [0, -1, 0.35] },
  pet: { both: false, upper: [0.15, -0.7, 0.7], fore: [0, -0.45, 0.9], bob: 0.25 },
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = ([a, b]) => a + Math.random() * (b - a);
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();

// Swing a bone so the line from it to `child` points along `dir` (world space).
function aim(bone, child, dir, weight) {
  bone.getWorldPosition(v1); child.getWorldPosition(v2);
  v2.sub(v1).normalize();
  q1.setFromUnitVectors(v2, v3.copy(dir).normalize());
  q3.identity().slerp(q1, weight);
  bone.parent.getWorldQuaternion(q2);
  bone.quaternion.premultiply(q2.clone().invert().multiply(q3).multiply(q2));
  bone.updateWorldMatrix(false, true);
}

const PROPS = {
  phone: (m) => new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.012), m('#39424e')),
  book: (m) => {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const page = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.015), m(s > 0 ? '#e2725b' : '#d9634d'));
      page.position.x = s * 0.048; page.rotation.y = s * -0.35;
      g.add(page);
    }
    return g;
  },
  cup: (m) => new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.07, 10), m('#ffffff')),
  cone: (m) => {
    const g = new THREE.Group(), c = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 9), m('#e0a95f')), top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.042, 1), m('#ff9dbb'));
    c.rotation.x = Math.PI; top.position.y = 0.06; g.add(c, top);
    return g;
  },
  mic: (m) => {
    const g = new THREE.Group(), top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.034, 1), m('#c9cede'));
    top.position.y = 0.06; g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.1, 8), m('#2b2f42')), top);
    return g;
  },
  can: (m) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 10), m('#4aa3a2')));
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.018, 0.16, 6), m('#3b8584'));
    spout.position.set(0, 0.02, 0.09); spout.rotation.x = 1;
    g.add(spout);
    return g;
  },
};

const bubbleCache = new Map();
function bubbleTexture(icon) {
  if (!bubbleCache.has(icon)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const c = canvas.getContext('2d');
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(48, 42, 38, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(36, 74); c.lineTo(48, 94); c.lineTo(60, 74); c.fill();
    c.font = '44px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif';
    c.fillStyle = '#22304a'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(icon, 48, 45);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    bubbleCache.set(icon, t);
  }
  return bubbleCache.get(icon);
}
export function disposeBubbles() { bubbleCache.forEach((t) => t.dispose()); bubbleCache.clear(); }

// Keep the character, halo and bag; drop weapons, skill props and duplicate faces.
// Some characters have separate face parts, which their animations swap between.
function isWanted(name) {
  if (/face/i.test(name)) return true;
  if (/outl+ine|weapon|trail|prop|drone?|body\d|card/i.test(name)) return false;
  return /body|halo|(^|_)bag|_hat$|_mesh(_\d+)?$|_original(_\d+)?$/i.test(name);
}

export class Person {
  static async load(name, world, onProgress) {
    return new Person(name, world, await loadCharacter(name, CLIPS, onProgress));
  }

  constructor(name, world, loaded) {
    this.name = name; this.world = world; this.grid = world.blocked;
    this.group = new THREE.Group();
    // Events tip, spin and throw people about by moving `body`; everything else moves `group`.
    this.body = new THREE.Group(); this.group.add(this.body);
    this.stunt = { y: 0, tilt: 0, roll: 0, spin: 0, stretch: 1 };
    this.flat = []; this.swaps = [];
    this.rig(loaded);
    this.finish();
  }

  rig({ root, clips }) {
    this.model = root;
    this.body.add(root);
    this.dress();

    const bone = (n) => root.getObjectByName(`Bip001_${n}`);
    this.bones = { pelvis: bone('Pelvis'), head: bone('Head') };
    for (const s of ['L', 'R']) for (const n of ['Thigh', 'Calf', 'Foot', 'UpperArm', 'Forearm', 'Hand']) this.bones[s + n] = bone(`${s}_${n}`);

    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    for (const clip of clips) this.actions[clip.name.replace('Cafe_', '').toLowerCase()] = this.mixer.clipAction(clip);
    this.actions.reaction.setLoop(THREE.LoopOnce); this.actions.reaction.clampWhenFinished = true;
    this.actions.walk.timeScale = SPEED / STRIDE;
    this.mixer.addEventListener('finished', () => this.play('idle'));
    this.play('idle', 0);
    this.mixer.setTime(Math.random() * 1.5);
    root.updateMatrixWorld(true);
    this.hip = this.bones.pelvis.getWorldPosition(v1).y;
    this.height = this.bones.head.getWorldPosition(v1).y + 0.5;
  }

  finish() {
    const { world } = this;
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    this.bubble.scale.setScalar(0.34); this.bubble.visible = false;
    this.group.add(this.bubble);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({
      map: world.glow, color: '#000000', transparent: true, opacity: 0.38, depthWrite: false,
    }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.group.add(this.shadow);

    const p = world.randomPoint(this.grid);
    this.group.position.set(p.x, 0, p.z);
    this.group.rotation.y = Math.random() * 6.28;
    this.sit = 0; this.arm = 0; this.pose = null; this.prop = null; this.props = {};
    this.spot = null; this.partner = null; this.lastKind = null;
    this.rest(0.5 + Math.random() * 2);
  }

  // Simple materials: flat faces like the game, one light for everything else.
  dress() {
    const swaps = new Map();
    const doomed = [];
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      const label = `${o.name} ${o.parent.name}`;
      if (!/^mouth/i.test(o.name) && !isWanted(o.name)) { doomed.push(o); return; }
      if (o.morphTargetInfluences) this.swaps.push(o);
      const old = o.material;
      if (!swaps.has(old)) {
        const flat = /face|eye|mouth|brow|halo/i.test(old.name + label.replace(/body.*/i, ''));
        const options = { map: old.map, side: old.side, alphaTest: old.alphaTest, transparent: false };
        const material = flat ? new THREE.MeshBasicMaterial(options) : new THREE.MeshLambertMaterial(options);
        if (/mouth_|brow/i.test(old.name)) { material.polygonOffset = true; material.polygonOffsetFactor = -4; material.polygonOffsetUnits = -40; }
        if (flat) this.flat.push(material);
        swaps.set(old, material);
        old.dispose();
      }
      o.material = swaps.get(old);
      o.frustumCulled = false; // bounds of animated meshes are costly to keep right
    });
    for (const o of doomed) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); }
  }

  setTint(color) { this.flat.forEach((m) => m.color.set(color)); }

  play(name, fade = 0.25) {
    const next = this.actions[name];
    if (this.current === next && name !== 'reaction') return;
    next.reset().setEffectiveWeight(1).play();
    if (this.current && this.current !== next) { if (fade) next.crossFadeFrom(this.current, fade); else this.current.stop(); }
    this.current = next;
  }

  say(icon, secs = 2.4) {
    this.bubble.material.map = bubbleTexture(icon);
    this.bubble.material.needsUpdate = true;
    this.bubbleLeft = secs;
  }

  // --- Deciding what to do ------------------------------------------------

  leave() {
    if (this.spot) { this.spot.user = null; this.spot = null; }
    if (this.partner) { const p = this.partner; this.partner = null; p.partner = null; if (p.state !== 'act') p.rest(1 + Math.random() * 2); }
    this.pose = null; this.setProp(null); this.activity = null; this.seat = null;
  }

  rest(secs) { this.leave(); this.state = 'rest'; this.left = secs; this.status = 'looking around'; this.play('idle'); }

  walk(to, then, status) {
    // If they're getting up, the walk begins from beside the seat.
    this.route = this.world.path(this.standAt || this.group.position, to, this.grid);
    if (!this.route) { this.rest(1); return false; }
    this.state = 'walk'; this.then = then; this.status = status; this.stuck = 0;
    this.play('walk');
    return true;
  }

  canUse(spot) { return !spot.user && !spot.wheels; }

  decide(everyone) {
    const others = everyone.filter((p) => p !== this && !p.partner && !p.ordered && p.state !== 'act' && !p.standAt && Math.hypot(p.group.position.x - this.group.position.x, p.group.position.z - this.group.position.z) < 9 && (p.state === 'rest' || (p.state === 'walk' && !p.spot)));
    if (others.length && Math.random() < 0.4) return this.meet(pick(others));
    const free = this.world.spots.filter((s) => this.canUse(s) && s.kind !== this.lastKind);
    if (free.length && Math.random() < 0.85) {
      // Choose the kind first, so ten benches don't outvote one cat.
      const kind = pick([...new Set(free.map((s) => s.kind))]);
      return this.use(pick(free.filter((s) => s.kind === kind)));
    }
    return this.walk(this.world.randomPoint(this.grid), () => this.rest(2 + Math.random() * 3), 'out for a stroll');
  }

  use(spot) {
    this.leave();
    this.spot = spot; spot.user = this; this.lastKind = spot.kind;
    const activity = pick(ACTIVITIES[spot.kind].options);
    this.walk(spot, () => {
      this.ordered = false;
      this.state = 'busy'; this.activity = activity; this.status = activity.text;
      this.left = between(ACTIVITIES[spot.kind].secs);
      this.faceTo = spot.face; this.nextBubble = 0.6;
      this.play('idle');
      if (spot.seat) { this.seat = spot.seat; this.standAt = { x: spot.x, z: spot.z }; }
      this.pose = activity.pose || null;
      this.setProp(activity.prop);
    }, `going to ${{ bench: 'sit down', sofa: 'the café sofa', cafe: 'the café', counter: 'the café', ramen: 'get ramen', vending: 'the vending machine', swing: 'the swings', sand: 'the sandpit', pond: 'the duck pond', claw: 'the game center', bakery: 'the bakery', terrace: 'the terrace', ice: 'get ice cream', stage: 'the stage', shop: 'the shop', fountain: 'the fountain', flowers: 'the flowers', cat: 'see the cat' }[spot.kind]}`);
  }

  meet(other) {
    this.leave(); other.leave();
    this.partner = other; other.partner = this;
    other.state = 'wait'; other.left = 25; other.status = `waiting for ${this.name}`; other.play('idle');
    const o = other.group.position, me = this.group.position;
    // Stop a chatting distance short, on an open bit of ground.
    const gap = 0.72 + this.extra + other.extra;
    let best = null;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, p = { x: o.x + Math.sin(a) * gap, z: o.z + Math.cos(a) * gap };
      if (!this.world.clear(o.x, o.z, p.x, p.z)) continue;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (!best || d < best.d) best = { ...p, d };
    }
    if (!best) return this.rest(1);
    return this.walk(best, () => {
      const secs = 9 + Math.random() * 9;
      [this, other].forEach((p, i) => {
        const q = i ? this : other;
        p.state = 'chat'; p.left = secs; p.turnLeft = i * 1.6 + 0.3; p.status = `chatting with ${q.name}`;
        p.faceTo = Math.atan2(q.group.position.x - p.group.position.x, q.group.position.z - p.group.position.z);
        p.play('idle');
      });
    }, `going to see ${other.name}`);
  }

  // Player orders
  poke() { this.play('reaction'); this.say(pick(['❗', '😊', '💢', '👋', '❤️'])); if (this.state === 'walk') this.pausedWalk = true; }
  order(point) {
    const spot = this.world.spots.filter((s) => this.canUse(s))
      .map((s) => ({ s, d: Math.min(Math.hypot(s.x - point.x, s.z - point.z), s.seat ? Math.hypot(s.seat.x - point.x, s.seat.z - point.z) : 9) }))
      .sort((a, b) => a.d - b.d)[0];
    if (spot && spot.d < 0.55) this.use(spot.s);
    else { this.leave(); this.walk(point, () => { this.ordered = false; this.rest(6); }, 'going where you pointed'); }
    this.ordered = this.state === 'walk';
  }

  setProp(name) {
    if (this.prop) this.prop.visible = false;
    this.prop = null;
    if (!name) return;
    this.props[name] ||= PROPS[name]((c) => new THREE.MeshLambertMaterial({ color: c }));
    this.prop = this.props[name];
    this.prop.visible = true;
    this.body.add(this.prop);
  }

  // --- Being in an event ----------------------------------------------------

  act() { // from now on, only the event moves this person
    this.leave();
    this.state = 'act'; this.status = 'busy with something big'; this.standAt = null; this.ordered = false; this.pausedWalk = false; this.route = null;
    this.sit = 0; this.faceTo = this.group.rotation.y; this.play('idle');
  }
  release() { this.hurry(1); Object.assign(this.stunt, { y: 0, tilt: 0, roll: 0, spin: 0, stretch: 1 }); this.bubbleLeft = 0; if (this.state === 'act') this.rest(1 + Math.random() * 2); }
  hurry(k) { this.actions.walk.timeScale = (SPEED / STRIDE) * k; }

  get top() { return this.height - 0.2; } // where a cat would sit
  pace() { return 1; }

  // --- Per frame ------------------------------------------------------------

  update(dt, everyone) {
    this.think(dt, everyone);

    const seated = this.seat ? 1 : 0;
    this.sit = THREE.MathUtils.damp(this.sit, seated, 7, dt);
    this.arm = THREE.MathUtils.damp(this.arm, this.pose ? 1 : 0, 6, dt);
    if (this.pose) this.lastPose = POSES[this.pose];
    const pos = this.group.position;
    if (this.seat) {
      let { z } = this.seat, on = 0;
      if (this.seat.swing !== undefined) {
        const s = this.world.swings[this.seat.swing];
        s.used = true; on = s.angle * this.sit; z += Math.sin(on) * 1.28;
      }
      this.sway = on;
      pos.x = THREE.MathUtils.damp(pos.x, this.seat.x, 6, dt);
      pos.z = THREE.MathUtils.damp(pos.z, z, this.seat.swing === undefined || this.sit < 0.9 ? 6 : 40, dt);
      this.seatHeight = this.seat.h;
    } else if (this.standAt) { // stepping away from the seat
      pos.x = THREE.MathUtils.damp(pos.x, this.standAt.x, 8, dt);
      pos.z = THREE.MathUtils.damp(pos.z, this.standAt.z, 8, dt);
      if (Math.hypot(pos.x - this.standAt.x, pos.z - this.standAt.z) < 0.04) this.standAt = null;
    }
    if (!this.seat) this.sway = 0;
    const st = this.stunt, lift = this.sway ? (1 - Math.cos(this.sway)) * 1.28 : 0;
    this.body.position.y = st.y + lift;
    this.body.rotation.set(st.tilt - this.sway, st.spin, st.roll, 'YXZ');
    this.body.scale.set(2 - st.stretch, st.stretch, 2 - st.stretch);
    this.model.position.y = this.sit > 0.001 ? this.sit * (this.seatHeight + 0.05 - this.hip) : 0;

    this.animate(dt);

    this.bubbleLeft -= dt;
    this.bubble.visible = this.bubbleLeft > 0 && !this.quiet;
    this.bubble.position.y = this.height + this.model.position.y + this.body.position.y + Math.sin(this.bubbleLeft * 3) * 0.015;
    this.shadow.position.y = pos.x < -2 && pos.x > -7 && pos.z < -2.4 ? 0.045 : 0.032;
    this.shadow.material.opacity = 0.38 / (1 + this.body.position.y * 1.5);
  }

  animate(dt) {
    this.mixer.update(dt);
    this.group.updateMatrixWorld(true);
    this.bend();
    // Mouths and faces are switched by a morph target: 1 means put away.
    for (const m of this.swaps) m.visible = m.morphTargetInfluences[0] < 0.5;
  }

  // The models have no sitting or eating animations, so those are posed here,
  // on top of whichever clip is playing.
  bend() {
    const b = this.bones, facing = this.body.getWorldQuaternion(new THREE.Quaternion());
    const dir = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(facing);
    if (this.sit > 0.01) {
      for (const [s, side] of [['L', 1], ['R', -1]]) {
        aim(b[`${s}Thigh`], b[`${s}Calf`], dir(side * 0.1, -0.12, 1), this.sit);
        aim(b[`${s}Calf`], b[`${s}Foot`], dir(0, -1, 0.12), this.sit);
      }
    }
    if (this.arm > 0.01 && this.lastPose) {
      const { both, upper, fore, bob = 0 } = this.lastPose;
      const lift = bob * (Math.sin(this.clock * 1.8) * 0.5 - 0.5);
      for (const [s, side] of both ? [['L', 1], ['R', -1]] : [['R', -1]]) {
        aim(b[`${s}UpperArm`], b[`${s}Forearm`], dir(side * upper[0], upper[1], upper[2]), this.arm);
        aim(b[`${s}Forearm`], b[`${s}Hand`], dir(side * fore[0], fore[1] + lift, fore[2]), this.arm);
      }
    }
    if (this.prop) {
      b.RHand.getWorldPosition(v1);
      if (this.lastPose.both) v1.lerp(b.LHand.getWorldPosition(v2), 0.5);
      this.body.worldToLocal(v1);
      this.prop.position.copy(v1).add(v2.set(0, 0.035, 0.045));
      this.prop.rotation.x = this.lastPose.both ? -0.5 : 0;
      this.prop.updateMatrixWorld(true);
    }
  }

  think(dt, everyone) {
    this.clock = (this.clock || Math.random() * 5) + dt;
    if (this.state === 'walk') return this.step(dt, everyone);
    this.left -= dt;
    if (this.state === 'busy' || this.state === 'chat' || this.state === 'act') {
      this.group.rotation.y += turn(this.group.rotation.y, this.faceTo) * Math.min(1, dt * 7);
    }
    if (this.state === 'act') return undefined;
    if (this.state === 'busy') {
      this.nextBubble -= dt;
      if (this.nextBubble < 0) { this.say(pick(this.activity.icons)); this.nextBubble = 4 + Math.random() * 3; }
    }
    if (this.state === 'chat') {
      this.turnLeft -= dt;
      if (this.turnLeft < 0) {
        this.say(pick(TALK), 1.8); this.turnLeft = 3.2;
        if (Math.random() < 0.35) this.play('reaction');
      }
    }
    if (this.left <= 0) {
      if (this.state === 'rest') this.decide(everyone); else this.rest(0.8 + Math.random() * 1.5);
    }
    return undefined;
  }

  step(dt, everyone) {
    if (this.standAt) return; // still getting up
    if (this.pausedWalk) {
      if (this.current === this.actions.reaction) return;
      this.pausedWalk = false; this.play('walk');
    }
    const pos = this.group.position, next = this.route[0];
    if (!next) { this.then(); return; }
    const dx = next.x - pos.x, dz = next.z - pos.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { this.route.shift(); return; }
    let mx = dx / d, mz = dz / d;
    // Sidestep people in the way
    for (const p of everyone) {
      if (p === this || p === this.partner) continue;
      const ax = pos.x - p.group.position.x, az = pos.z - p.group.position.z, gap = Math.hypot(ax, az);
      if (gap < 0.5 && gap > 0.001 && d > 0.3) { const f = ((0.5 - gap) / 0.5) * 1.6; mx += ((ax - az * 0.8) / gap) * f; mz += ((az + ax * 0.8) / gap) * f; }
    }
    const heading = turn(this.group.rotation.y, Math.atan2(mx, mz));
    const len = Math.hypot(mx, mz) || 1, move = Math.min(d, SPEED * dt * this.pace(heading));
    const nx = pos.x + (mx / len) * move, nz = pos.z + (mz / len) * move;
    if (!this.grid[this.world.cell(nx, nz)] || this.grid[this.world.cell(pos.x, pos.z)]) { pos.x = nx; pos.z = nz; }
    else { pos.x += (dx / d) * move; pos.z += (dz / d) * move; }
    this.group.rotation.y += heading * Math.min(1, dt * this.turning);
    // Give up rather than jostle forever
    this.stuck += dt;
    if (this.stuck > 60) { this.ordered = false; this.rest(1); }
  }

  dispose() {
    this.leave();
    this.mixer?.stopAllAction(); this.mixer?.uncacheRoot(this.model);
    this.group.removeFromParent();
    this.group.traverse((o) => {
      o.skeleton?.dispose();
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o !== this.shadow) { o.material.map?.source?.data?.close?.(); o.material.map?.dispose(); }
      o.material.dispose();
    });
    this.bubble.material.dispose();
  }
}
Person.prototype.extra = 0; // extra room to leave when chatting
Person.prototype.turning = 9;
