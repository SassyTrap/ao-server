import * as THREE from 'three';
import { Person } from './people.js';
import { parseModel } from './models.js';
import model from '../assets/acro.glb';

const SIZE = 0.92, RADIUS = 0.207 * SIZE, TRACK = 0.23 * SIZE;

// Acro uses a wheelchair and has no walk animation, so all his movement is made here:
// wheels that turn with the ground, and a head and torso that look about and lean.
export class Acro extends Person {
  static async load(name, world) {
    return new Acro(name, world, await parseModel(model.slice().buffer));
  }

  rig({ root }) {
    this.model = root;
    root.scale.setScalar(SIZE);
    this.group.add(root);
    this.grid = this.world.wide;
    const swaps = new Map();
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      if (!swaps.has(o.material)) {
        const m = new THREE.MeshBasicMaterial({ map: o.material.map }); // light is painted into his texture
        swaps.set(o.material, m); this.flat.push(m); o.material.dispose();
      }
      o.material = swaps.get(o.material);
    });
    const get = (n) => root.getObjectByName(n);
    this.head = get('head'); this.torso = get('torso');
    this.wheels = [get('wheelL'), get('wheelR')];
    this.actions = { idle: 'idle', walk: 'walk', reaction: 'reaction' };
    this.current = 'idle'; this.hip = 0; this.height = 1.18;
    this.look = 0; this.lookGoal = 0; this.lookLeft = 1; this.lean = 0; this.cheer = 0;
  }

  canUse(spot) { return !spot.user && !spot.seat; }
  play(name) { this.current = name; if (name === 'reaction') this.cheer = 1.5; }
  // Turn first, then roll: a wheelchair can't slide sideways.
  pace(heading) { return Math.max(0, Math.cos(heading)) ** 2 * 0.95 + 0.05; }

  animate(dt) {
    const { x, z } = this.group.position, ry = this.group.rotation.y;
    if (this.was) {
      const ahead = (x - this.was.x) * Math.sin(ry) + (z - this.was.z) * Math.cos(ry);
      const spin = Math.atan2(Math.sin(ry - this.was.ry), Math.cos(ry - this.was.ry)) * TRACK;
      this.wheels[0].rotation.x += (ahead - spin) / RADIUS;
      this.wheels[1].rotation.x += (ahead + spin) / RADIUS;
    }
    this.was = { x, z, ry };

    const t = this.clock || 0, moving = this.state === 'walk';
    this.lookLeft -= dt;
    if (this.lookLeft < 0) {
      const range = moving ? 0.2 : this.state === 'chat' || this.pose ? 0.12 : 0.6;
      this.lookGoal = (Math.random() * 2 - 1) * range; this.lookLeft = 1.5 + Math.random() * 3;
    }
    this.look = THREE.MathUtils.damp(this.look, this.lookGoal, 4, dt);
    this.lean = THREE.MathUtils.damp(this.lean, moving ? 0.07 : this.pose === 'pet' ? 0.13 : 0, 5, dt);
    let nod = this.pose && this.lastPose?.both ? 0.2 : 0, tilt = 0, hop = 0;
    if (this.cheer > 0) {
      this.cheer -= dt;
      const k = Math.sin(Math.min(1, this.cheer / 1.5) * Math.PI);
      tilt = Math.sin(t * 11) * 0.16 * k; nod -= 0.12 * k; hop = Math.abs(Math.sin(t * 9)) * 0.035 * k;
      if (this.cheer <= 0) this.current = moving ? 'reaction' : 'idle';
    }
    if (this.cheer <= 0 && this.current === 'reaction') this.current = 'idle';
    this.model.position.y = hop;
    this.torso.rotation.set(this.lean + Math.sin(t * 1.9) * 0.012, this.look * 0.12, tilt * 0.4);
    this.head.rotation.set(nod + Math.sin(t * 1.9 + 0.6) * 0.015, this.look, tilt);
    this.group.updateMatrixWorld(true);
    if (this.prop) {
      const both = this.lastPose?.both;
      this.prop.position.set(0, both ? 0.42 : 0.4, both ? 0.12 : 0.17);
      if (this.pose === 'reach') this.prop.position.z = 0.24;
      this.prop.rotation.x = both ? -0.8 : 0;
      this.prop.updateMatrixWorld(true);
    }
  }
}
Acro.prototype.extra = 0.2;
Acro.prototype.turning = 4;
