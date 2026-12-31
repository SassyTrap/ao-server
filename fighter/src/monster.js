// Drives the rigged fighter model: takes the pose numbers from poses.js and works out bone
// rotations. Rest rotations are all zero, so a bone's world turn is also its skin's turn.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { outlineMaterial, toon } from './toon.js';
import { HIP, pose, poseFor } from './poses.js';

const SCALE = 1.95, TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const turn = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
const between = (a, b) => new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());

export async function loadModel() {
  const url = (name) => new URL(`../assets/${name}`, import.meta.url).href;
  const [gltf, map] = await Promise.all([
    new GLTFLoader().loadAsync(url('fighter.glb')),
    new THREE.TextureLoader().loadAsync(url('fighter.jpg')),
  ]);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return { scene: gltf.scene, map };
}

// Swaps every hue for its opposite and keeps lightness, so eyes and shading survive.
function invertHue(material) {
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb = vec3(max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b) + min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b)) - diffuseColor.rgb;`);
  };
  material.customProgramCacheKey = () => 'invertHue';
}

export function createMonster(model, { inverted = false } = {}) {
  const root = clone(model.scene);
  const bones = {}, rest = {};
  let skin;
  root.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) skin = o; });
  for (const k in bones) rest[k] = bones[k].position.clone();

  skin.material = toon(0xffffff, { map: model.map });
  if (inverted) invertHue(skin.material);
  skin.castShadow = true;
  skin.frustumCulled = false;
  const line = new THREE.SkinnedMesh(skin.geometry, outlineMaterial(0.0055));
  line.frustumCulled = false;
  line.bind(skin.skeleton, skin.bindMatrix);
  skin.parent.add(line);

  // object (stage position, mirrored for the other side) > flip (somersault, fall) > root
  const object = new THREE.Group(), flip = new THREE.Group();
  object.add(flip);
  flip.add(root);
  flip.position.y = HIP;
  root.position.y = -HIP;

  const world = {};  // world turn of each bone, in fighter space
  const at = {};     // position of each joint, in fighter space
  function set(name, q) {
    const b = bones[name], p = b.parent?.name;
    world[name] = q;
    b.quaternion.copy(p in world ? world[p].clone().invert().multiply(q) : q);
    at[name] = p in at ? b.position.clone().applyQuaternion(world[p]).add(at[p]) : b.position.clone();
  }
  const jointAt = (name, parent) => bones[name].position.clone().applyQuaternion(world[parent]).add(at[parent]);

  // Two-bone reach: turns `upper` and `lower` so that `tip` (measured from lower) lands on target.
  function reach(upper, lower, tip, target, pole, stretch = 1) {
    const parent = bones[upper].parent.name;
    bones[lower].position.copy(rest[lower]).multiplyScalar(stretch);
    const start = jointAt(upper, parent);
    const u = bones[lower].position, l = tip.clone().multiplyScalar(stretch);
    const lu = u.length(), ll = l.length();
    const dir = target.clone().sub(start);
    const d = THREE.MathUtils.clamp(dir.length(), Math.abs(lu - ll) * 1.05, (lu + ll) * 0.995);
    dir.normalize();
    const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const along = (lu * lu - ll * ll + d * d) / (2 * d);
    const knee = start.clone().addScaledVector(dir, along).addScaledVector(side, Math.sqrt(Math.max(0, lu * lu - along * along)));
    const end = start.clone().addScaledVector(dir, d);
    const qp = world[parent];
    const qu = between(u.clone().applyQuaternion(qp), knee.clone().sub(start)).multiply(qp);
    set(upper, qu);
    set(lower, between(l.applyQuaternion(qu), end.sub(knee)).multiply(qu));
  }

  const fistFrom = { L: V(-0.035, 0.09, 0.125), R: V(-0.01, 0.12, 0.12) }; // elbow to knuckles
  const toe = { L: 0.7, R: -0.22 }; // how far each foot splays in the source model
  let now = pose(), stride = 0, lastX = null, sway = 0;
  let side = null, turning = 0, clock = Math.random() * 3;

  function update(f, dt) {
    clock += dt;
    const dx = lastX === null ? 0 : f.x - lastX;
    lastX = f.x;
    // The stride follows distance covered, so planted feet do not skate.
    stride = f.state.startsWith('walk') ? (stride + dx * f.facing * (Math.PI / (0.24 * SCALE))) % TAU : 0;

    const want = poseFor(f, clock, stride);
    const attack = f.state.startsWith('light') || f.state === 'heavy';
    const quick = attack ? 70 : f.state === 'hurt' || f.state === 'ko' ? 45 : f.state.startsWith('walk') ? 26 : 20;
    const k = 1 - Math.exp(-quick * dt);
    for (const key in now) now[key] += (want[key] - now[key]) * k;
    now.spin = want.spin; // exact, or the tail would arrive after its hit
    const n = now;

    // Changing sides: swing round to the camera, swap the mirror image there, swing on.
    if (side === null) side = f.facing;
    if (side !== f.facing) { turning += dt * 14; if (turning >= 1) { side = f.facing; turning = 1; } }
    else turning = Math.max(0, turning - dt * 9);
    const away = turning * 0.8;

    object.position.set(f.x, f.y + n.rise * SCALE, 0);
    object.scale.set(SCALE * side, SCALE, SCALE);
    const p = f.state === 'jump' && f.jumpDir ? THREE.MathUtils.smoothstep(f.frame, 7, 36) : 0;
    flip.rotation.z = n.roll - p * TAU * f.jumpDir * f.facing;
    root.rotation.y = n.spin - away;

    // Spine
    bones.hips.position.set(n.hipX, n.hipY, 0);
    const tilt = (a) => turn(Z, -a);
    set('hips', tilt(n.lean).multiply(turn(Y, n.hipYaw)));
    set('spine', tilt(n.lean + n.bend * 0.5).multiply(turn(Y, (n.hipYaw + n.chestYaw) / 2)));
    set('chest', tilt(n.lean + n.bend).multiply(turn(Y, n.chestYaw)));
    const headTurn = tilt((n.lean + n.bend) * 0.25 - n.headTilt * 0.6).multiply(turn(Y, n.headYaw));
    set('neck', world.chest.clone().slerp(headTurn, 0.5));
    set('head', headTurn);

    // Tail and ears trail behind the motion.
    sway += (THREE.MathUtils.clamp(-f.vx * f.facing * 3 + f.vy * 2, -0.6, 0.6) - sway) * (1 - Math.exp(-9 * dt));
    for (const [e, s] of [['earL', 1], ['earR', -1]]) {
      const twitch = Math.max(0, Math.sin(clock * 1.3 + s)) ** 40 * 0.25;
      set(e, headTurn.clone().multiply(turn(X, -n.ears * 0.75 - sway * 0.4)).multiply(turn(Z, -s * (Math.abs(n.ears) * 0.18 + twitch))));
    }
    const straight = V(-0.86, 0.03 + n.tailLift * 0.5, -0.5).applyQuaternion(world.hips);
    straight.y = 0.12 + n.tailLift * 0.6;
    straight.lerp(V(0.22, -0.9, 0.35), n.tailLie);
    for (let i = 1; i <= 5; i++) {
      const name = `tail${i}`, parent = i > 1 ? `tail${i - 1}` : 'hips';
      const wag = Math.sin(clock * 3.2 - i * 0.75) * 0.075;
      const loose = world[parent].clone().multiply(turn(Y, wag)).multiply(turn(Z, Math.sin(clock * 2.3 - i * 0.6) * 0.04 + (n.tailLift + sway) * 0.28));
      const next = i < 5 ? rest[`tail${i + 1}`] : V(-0.12, 0.15, -0.015);
      const out = between(next.clone().applyQuaternion(world.hips), straight).multiply(world.hips);
      set(name, loose.slerp(out, THREE.MathUtils.clamp(n.tailOut, 0, 1)));
    }

    // Limbs
    for (const [s, key, pole] of [['L', 'l', V(-0.25, -1, -0.6)], ['R', 'r', V(-0.35, -1, 0.5)]]) {
      const hand = at.chest.clone().add(V(n[`${key}x`], n[`${key}y`], n[`${key}z`]));
      reach(`arm${s}`, `fore${s}`, fistFrom[s], hand, pole, n[`${key}Stretch`]);
      bones[`hand${s}`].position.copy(rest[`hand${s}`]).multiplyScalar(n[`${key}Stretch`]);
      bones[`hand${s}`].scale.setScalar(n[`${key}Fist`]);

      const foot = V(n[`${key}fx`], n[`${key}fy`] + 0.115, n[`${key}fz`]);
      reach(`leg${s}`, `shin${s}`, rest[`foot${s}`], foot, V(1, 0.1, 0.35));
      set(`foot${s}`, turn(Z, n[`${key}fr`]).multiply(turn(Y, (s === 'L' ? 1.25 : 0.95) - toe[s])));
    }
  }

  const tip = V(0, 0, 0);
  return {
    object, update,
    // World position of a fist or the end of the tail, for effects.
    point(name) { object.updateWorldMatrix(true, true); return bones[name].getWorldPosition(tip).clone(); },
  };
}
