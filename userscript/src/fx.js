import * as THREE from 'three';

// Confetti, dust, sparks, splashes and flying cans. One draw call per kind.
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), size = new THREE.Vector3();
export const PARTY = ['#ff5d73', '#ffd166', '#4fd1a5', '#5aa9ff', '#c59bff', '#ffffff'];

class Pool {
  constructor(scene, geometry, material, count) {
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.items = []; this.count = count;
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, c.set('#fff'));
    scene.add(this.mesh);
  }
  // spread: sideways speed. up: [slowest, fastest]. floor: things land there and stay until their time is up.
  burst(at, n, { colors = PARTY, spread = 1, up = [1, 3], push = [0, 0], gravity = 4, life = 2, scale = 1, floor = null, wide = 0.05 } = {}) {
    for (let i = 0; i < n; i++) {
      if (this.items.length >= this.count) this.items.shift();
      const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * spread;
      this.items.push({
        p: new THREE.Vector3(at[0] + (Math.random() - 0.5) * wide * 2, at[1], at[2] + (Math.random() - 0.5) * wide * 2),
        v: new THREE.Vector3(Math.cos(a) * r + push[0], THREE.MathUtils.lerp(up[0], up[1], Math.random()), Math.sin(a) * r + push[1]),
        color: new THREE.Color(colors[Math.floor(Math.random() * colors.length)]), spin: Math.random() * 14 - 7, turn: Math.random() * 6,
        life: life * (0.7 + Math.random() * 0.5), age: 0, scale: scale * (0.7 + Math.random() * 0.6), gravity, floor,
      });
    }
  }
  update(dt) {
    this.items = this.items.filter((o) => (o.age += dt) < o.life);
    this.mesh.visible = this.items.length > 0;
    this.mesh.count = this.items.length;
    this.items.forEach((o, i) => {
      o.v.y -= o.gravity * dt;
      if (o.gravity < 3) o.v.multiplyScalar(1 - Math.min(1, dt * 1.2)); // light things slow down in the air
      o.p.addScaledVector(o.v, dt);
      if (o.floor !== null && o.p.y < o.floor) { o.p.y = o.floor; o.v.y = Math.abs(o.v.y) > 0.5 ? Math.abs(o.v.y) * 0.4 : 0; o.v.x *= 0.6; o.v.z *= 0.6; o.spin *= 0.5; }
      o.turn += o.spin * dt;
      const k = o.scale * Math.min(1, (o.life - o.age) * 3);
      m.compose(o.p, q.setFromEuler(e.set(o.turn, o.turn * 0.7, o.turn * 0.4)), size.set(k, k, k));
      this.mesh.setMatrixAt(i, m); this.mesh.setColorAt(i, o.color);
    });
    if (this.items.length) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene) {
    this.bits = new Pool(scene, new THREE.BoxGeometry(0.06, 0.06, 0.012), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 320);
    this.puffs = new Pool(scene, new THREE.IcosahedronGeometry(0.07, 1), new THREE.MeshLambertMaterial(), 140);
    this.cans = new Pool(scene, new THREE.CylinderGeometry(0.045, 0.045, 0.13, 9), new THREE.MeshLambertMaterial(), 90);
  }
  confetti(at, n = 90, options = {}) { this.bits.burst(at, n, { spread: 1.7, up: [2, 4.6], gravity: 2.4, life: 3.4, ...options }); }
  dust(at, n = 5, options = {}) { this.puffs.burst(at, n, { colors: ['#efe4cf', '#ffffff', '#ddd0b8'], spread: 0.5, up: [0.2, 0.8], gravity: 0.6, life: 0.7, ...options }); }
  splash(at, n = 30, options = {}) { this.puffs.burst(at, n, { colors: ['#8fdcf5', '#d6f5ff', '#5cc3ea'], spread: 1.4, up: [1.5, 3.6], gravity: 7, life: 1.1, scale: 0.8, ...options }); }
  stars(at, n = 16, options = {}) { this.bits.burst(at, n, { colors: ['#ffe45c', '#ffffff', '#ffb03a'], spread: 1.8, up: [0.2, 2.2], gravity: 1.5, life: 0.8, ...options }); }
  firework(at) { const one = PARTY[Math.floor(Math.random() * 5)]; this.bits.burst(at, 55, { colors: [one, one, '#ffffff'], spread: 3.6, up: [-2.6, 3.2], gravity: 1, life: 1.7, scale: 1.5 }); }
  update(dt) { this.bits.update(dt); this.puffs.update(dt); this.cans.update(dt); }
}
