import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Town is centred on 0,0. +z is "towards the viewer". Characters are ~0.95 tall.
export const HALF = { x: 7.5, z: 6.5 };
const CELL = 0.25;

export const TIMES = {
  Day: { top: '#5cb3f0', low: '#d9f1fb', sky: '#ffffff', ground: '#a9b6c9', hemi: 2.1, sun: '#fff3dc', power: 1.7, face: '#ffffff', glow: 0 },
  Sunset: { top: '#5a63a8', low: '#ffbf8f', sky: '#ffd3bd', ground: '#7f6f92', hemi: 1.8, sun: '#ffb070', power: 1.7, face: '#ffe6d6', glow: 0.55 },
  Night: { top: '#0d1636', low: '#33457c', sky: '#8fa4e6', ground: '#3a3f68', hemi: 1.8, sun: '#8fa8ff', power: 0.55, face: '#bcc3ea', glow: 1 },
};

class Builder {
  constructor() { this.parts = []; }
  add(geometry, color, x = 0, y = 0, z = 0, ry = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute('uv');
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    g.computeVertexNormals();
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
  }
  // y is the underside, which makes stacking things readable.
  box(color, w, h, d, x, y, z, ry) { this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry); }
  cyl(color, r, h, x, y, z, sides = 10, top = r) { this.add(new THREE.CylinderGeometry(top, r, h, sides), color, x, y + h / 2, z); }
  ball(color, r, x, y, z, detail = 1) { this.add(new THREE.IcosahedronGeometry(r, detail), color, x, y, z); }
  mesh(material) {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), material);
    this.parts.forEach((p) => p.dispose());
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

function sign(text, w, h, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = Math.round((256 * h) / w);
  const c = canvas.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `800 ${Math.round(canvas.height * 0.62)}px system-ui, sans-serif`;
  c.fillText(text, 128, canvas.height * 0.54, 236);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.solids = []; // {x,z,w,d,h}: footprints for walking and for camera line-of-sight
    this.spots = [];
    this.walls = [];
    this.lit = [];
    this.lamps = [];
    this.glow = glowTexture();
    this.paint = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.build();
    this.buildGrid();
  }

  solid(x, z, w, d, h = 1) { this.solids.push({ x, z, w, d, h }); }
  spot(kind, x, z, face, extra = {}) { this.spots.push({ kind, x, z, face, user: null, ...extra }); }

  build() {
    const b = new Builder();
    const { x: X, z: Z } = HALF;

    // Floating island
    b.box('#86c56a', X * 2, 0.5, Z * 2, 0, -0.5, 0);
    b.box('#a5805c', X * 2 - 0.5, 0.9, Z * 2 - 0.5, 0, -1.4, 0);
    b.box('#8a6849', X * 2 - 2.4, 0.8, Z * 2 - 2.4, 0, -2.2, 0);

    // Paving: a plaza, with paths leading off it
    b.cyl('#e6dcc8', 2.9, 0.02, 0, 0, 0, 28);
    b.cyl('#d5c8b0', 2.0, 0.025, 0, 0, 0, 28);
    b.box('#e6dcc8', 14, 0.015, 1.5, 0, 0, -1.7);
    b.box('#e6dcc8', 14, 0.015, 1.3, 0, 0, 3.9);
    b.box('#e6dcc8', 1.5, 0.015, 3, 0, 0, 3);
    for (let i = -6; i <= 6; i++) if (i % 2) b.box('#d5c8b0', 0.9, 0.02, 0.5, i, 0, 3.9);

    this.fountain(b);
    this.cafe(b);
    this.shop(b);
    this.ramen(b);
    this.garden(b);

    for (const [x, z, face] of [[-2.5, 0.9, Math.PI / 2], [2.5, 0.9, -Math.PI / 2], [-1.75, 5.2, Math.PI], [1.75, 5.2, Math.PI]]) this.bench(b, x, z, face);
    for (const [x, z, s] of [[-6.8, 0.2, 1], [6.8, -1, 1.1], [6.7, 5.8, 1.15], [-6.8, 5.8, 0.95], [3.6, 5.8, 0.85], [-3.8, 5.8, 0.9], [0, -5.7, 1.1], [1.1, -5.2, 0.8]]) this.tree(b, x, z, s);
    for (const [x, z] of [[-1.4, -2.7], [1.4, -2.7], [-3.1, 2.9], [3.1, 2.9]]) this.lamp(b, x, z);
    for (const [x, z] of [[-1.3, -5.9], [1.9, -6], [-7, 1.3], [7, 0.2], [0, 6], [-5.3, 6], [5.2, 6]]) b.ball('#5fa552', 0.32, x, 0.14, z);

    for (const [x, y, z, s] of [[-11, -2, -7, 1.6], [11, -1.4, -5, 1.9], [9, -3, 8, 1.4], [-10, -3.2, 7, 1.5], [1, -3.4, -13, 2]]) {
      b.ball('#ffffff', s, x, y, z); b.ball('#ffffff', s * 0.7, x + s, y - 0.2, z + 0.3); b.ball('#ffffff', s * 0.65, x - s, y - 0.25, z);
    }

    this.scene.add(b.mesh(this.paint));
  }

  fountain(b) {
    b.cyl('#b9c3cf', 0.95, 0.24, 0, 0, 0, 20);
    b.cyl('#5cc3ea', 0.82, 0.02, 0, 0.235, 0, 20);
    b.cyl('#b9c3cf', 0.14, 0.62, 0, 0.2, 0, 10, 0.09);
    b.cyl('#c9d2dc', 0.12, 0.1, 0, 0.75, 0, 14, 0.4);
    b.cyl('#8fdcf5', 0.34, 0.02, 0, 0.845, 0, 14);
    for (let i = -1; i <= 1; i += 0.5) this.solid(0, i * 0.38, 1.9 * Math.sqrt(1 - i * i * 0.64), 0.5, 0.5);
    for (const a of [0.6, 2.4, 3.9, 5.5]) this.spot('fountain', Math.sin(a) * 1.35, Math.cos(a) * 1.35, a + Math.PI);

    // Water drops: one draw call, moved in update()
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.03, 0), new THREE.MeshBasicMaterial({ color: '#d6f5ff' }), 28);
    this.drops.frustumCulled = false;
    this.scene.add(this.drops);
  }

  bench(b, x, z, face) {
    const c = Math.cos(face), s = Math.sin(face);
    const at = (r, f) => [x + r * c + f * s, z - r * s + f * c];
    const put = (color, w, h, d, r, y, f) => { const [px, pz] = at(r, f); b.box(color, w, h, d, px, y, pz, face); };
    put('#c98d56', 1.2, 0.04, 0.34, 0, 0.17, 0);
    put('#c98d56', 1.2, 0.13, 0.04, 0, 0.3, -0.19);
    for (const r of [-0.5, 0.5]) { put('#5b6675', 0.05, 0.17, 0.3, r, 0, 0); put('#5b6675', 0.05, 0.42, 0.04, r, 0, -0.2); }
    const sideways = Math.abs(s) > 0.5;
    this.solid(x, z, sideways ? 0.4 : 1.2, sideways ? 1.2 : 0.4, 0.45);
    for (const r of [-0.32, 0.32]) {
      const [sx, sz] = at(r, 0.0), [ax, az] = at(r, 0.52);
      this.spot('bench', ax, az, face, { seat: { x: sx, z: sz, h: 0.21 } });
    }
    const [wx, wz] = at(1.0, 0.1);
    this.spot('bench', wx, wz, face, { wheels: true }); // room to park beside it
  }

  tree(b, x, z, s) {
    b.cyl('#8d6644', 0.09 * s, 0.7 * s, x, 0, z, 6, 0.06 * s);
    b.ball('#5cae58', 0.55 * s, x, 1.05 * s, z);
    b.ball('#74c266', 0.4 * s, x + 0.22 * s, 1.42 * s, z + 0.1 * s);
    b.ball('#68b85f', 0.36 * s, x - 0.3 * s, 1.3 * s, z - 0.08 * s);
    this.solid(x, z, 0.3, 0.3, 1.8 * s);
  }

  lamp(b, x, z) {
    b.cyl('#48546a', 0.07, 0.08, x, 0, z, 8);
    b.cyl('#48546a', 0.025, 1.45, x, 0, z, 6);
    b.box('#48546a', 0.2, 0.03, 0.2, x, 1.64, z);
    this.solid(x, z, 0.15, 0.15, 0.4);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.14), new THREE.MeshBasicMaterial());
    bulb.position.set(x, 1.54, z);
    this.scene.add(bulb);
    this.lamps.push(bulb.material);
    this.pool(x, z, 2.6);
  }

  // Fake light on the ground: far cheaper on a phone than real lamps.
  pool(x, z, size) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({
      map: this.glow, color: '#ffcf7a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
    }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z);
    this.scene.add(m);
    this.lit.push(m);
  }

  // Open-fronted café. The two walls hide when the camera is behind them.
  cafe(b) {
    b.box('#c79a6b', 5, 0.03, 4, -4.5, 0, -4.4);
    for (let i = 0; i < 9; i++) b.box('#b98a5b', 5, 0.034, 0.03, -4.5, 0, -6.1 + i * 0.44);

    const back = new Builder();
    back.box('#fbeedd', 5, 1.9, 0.1, -4.5, 0, -6.4);
    back.box('#7fb8a4', 5.02, 0.6, 0.12, -4.5, 0, -6.4);
    back.box('#8d6644', 5.1, 0.08, 0.16, -4.5, 1.9, -6.4);
    back.box('#8d6644', 2.4, 0.04, 0.22, -5.2, 1.15, -6.25);
    ['#e2725b', '#f2c14e', '#7fb8a4', '#ffffff', '#4f7cac', '#e2725b', '#f2c14e'].forEach((c, i) => back.cyl(c, 0.055, 0.15, -6.2 + i * 0.33, 1.19, -6.25, 8));
    const left = new Builder();
    left.box('#fbeedd', 0.1, 1.9, 4.1, -7.0, 0, -4.4);
    left.box('#7fb8a4', 0.12, 0.6, 4.12, -7.0, 0, -4.4);
    left.box('#8d6644', 0.16, 0.08, 4.2, -7.0, 1.9, -4.4);
    left.box('#ffffff', 0.14, 0.75, 1.3, -7.0, 0.8, -3.8);
    left.box('#a9dcf0', 0.16, 0.63, 1.16, -7.0, 0.86, -3.8);
    const backMesh = back.mesh(this.paint), leftMesh = left.mesh(this.paint);
    const name = sign('CAFÉ', 1.3, 0.42, '#2f5d50', '#fff4dc');
    name.position.set(-3.1, 1.35, -6.33);
    backMesh.add(name);
    this.scene.add(backMesh, leftMesh);
    this.walls.push({ mesh: backMesh, hidden: (p) => p.z < -6.4 }, { mesh: leftMesh, hidden: (p) => p.x < -7 });
    this.solid(-4.5, -6.4, 5, 0.2, 1.9); this.solid(-7, -4.4, 0.2, 4.1, 1.9);

    // Counter with a cake case and coffee machine
    b.box('#8d6644', 2.6, 0.42, 0.5, -5.2, 0.03, -5.35);
    b.box('#f3e4cc', 2.7, 0.04, 0.58, -5.2, 0.45, -5.35);
    b.box('#d7eef5', 0.7, 0.2, 0.36, -5.9, 0.49, -5.35);
    b.box('#4b5563', 0.36, 0.28, 0.3, -4.5, 0.49, -5.4);
    this.solid(-5.2, -5.35, 2.7, 0.58, 0.7);
    this.spot('counter', -5.5, -4.75, Math.PI); this.spot('counter', -4.7, -4.75, Math.PI);

    for (const [x, z] of [[-5.7, -3.4], [-3.3, -4.0]]) {
      b.cyl('#8d6644', 0.04, 0.32, x, 0.03, z, 6);
      b.cyl('#fff8ec', 0.34, 0.035, x, 0.35, z, 14);
      b.cyl('#ffffff', 0.05, 0.06, x - 0.12, 0.385, z + 0.05, 8);
      b.cyl('#f6b7c1', 0.06, 0.05, x + 0.13, 0.385, z - 0.04, 6);
      this.solid(x, z, 0.62, 0.62, 0.4);
      for (const side of [-1, 1]) {
        const cx = x + side * 0.55;
        b.cyl('#7fb8a4', 0.17, 0.05, cx, 0.19, z, 10);
        b.cyl('#8d6644', 0.03, 0.18, cx, 0.03, z, 6);
        this.solid(cx, z, 0.3, 0.3, 0.2);
        this.spot('cafe', cx, z + 0.5, side * -Math.PI / 2, { seat: { x: cx, z, h: 0.24 } });
      }
    }
    this.spot('cafe', -5.7, -2.75, Math.PI, { wheels: true }); this.spot('cafe', -3.3, -3.35, Math.PI, { wheels: true });
    b.box('#e2725b', 0.32, 0.26, 0.32, -2.25, 0.03, -6.05); b.ball('#4d9a58', 0.28, -2.25, 0.5, -6.05);
    this.solid(-2.25, -6.05, 0.4, 0.4, 0.6);
    this.pool(-4.5, -4.2, 5);
  }

  shop(b) {
    b.box('#f7f9fc', 4.2, 1.9, 2.4, 4.7, 0, -4.9);
    b.box('#4a90d9', 4.24, 0.34, 2.44, 4.7, 1.55, -4.9);
    b.box('#dfe6ee', 4.3, 0.08, 2.5, 4.7, 1.9, -4.9);
    b.box('#b9c3cf', 0.8, 0.3, 0.6, 5.7, 1.98, -5.2);
    b.box('#48546a', 2.3, 0.98, 0.04, 3.95, 0.3, -3.7);
    b.box('#48546a', 0.98, 1.3, 0.04, 5.95, 0, -3.7);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.88), new THREE.MeshBasicMaterial());
    glass.position.set(3.95, 0.79, -3.67);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.22), glass.material);
    door.position.set(5.95, 0.65, -3.67);
    this.window = glass.material;
    this.scene.add(glass, door);
    // Goods in the window
    ['#e2725b', '#f2c14e', '#5cae58', '#4f7cac', '#e58fb0', '#f2c14e', '#7fb8a4'].forEach((c, i) => {
      b.box(c, 0.2, 0.2 + (i % 3) * 0.07, 0.05, 3.05 + i * 0.3, 0.36, -3.65);
    });
    for (let i = 0; i < 7; i++) b.box(i % 2 ? '#ffffff' : '#e2725b', 0.34, 0.05, 0.45, 2.93 + i * 0.34, 1.36, -3.5);
    const name = sign('ANGEL MART', 2.4, 0.3, '#4a90d9', '#ffffff');
    name.position.set(4.7, 1.72, -3.66);
    this.scene.add(name);
    this.solid(4.7, -4.9, 4.2, 2.4, 1.95);
    this.spot('shop', 3.4, -3.15, Math.PI); this.spot('shop', 4.4, -3.15, Math.PI);

    // Vending machines on the café-facing side of the shop
    [['#e2483d', 1.95], ['#3d7fe2', 1.2]].forEach(([c, x], i) => {
      b.box(c, 0.62, 1.15, 0.42, x + 0.15, 0, -4.0);
      const front = sign(i ? 'DRINKS' : 'COLA', 0.5, 0.16, '#ffffff', c);
      front.position.set(x + 0.15, 1.02, -3.78);
      this.scene.add(front);
      for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) b.cyl(['#f2c14e', '#5cae58', '#ffffff', '#e58fb0'][(k + r + i) % 4], 0.04, 0.13, x - 0.02 + k * 0.115, 0.56 + r * 0.19, -3.77, 7);
      this.solid(x + 0.15, -4.0, 0.62, 0.42, 1.15);
      this.spot('vending', x + 0.15, -3.35, Math.PI);
    });
    this.pool(4.2, -3, 3.4);
  }

  ramen(b) {
    const x = -5.3, z = 2.0;
    b.box('#9a5a3c', 2.2, 0.46, 0.5, x, 0, z);
    b.box('#d9a066', 2.3, 0.04, 0.62, x, 0.46, z);
    for (const sx of [-1.05, 1.05]) for (const sz of [-0.95, 0.22]) b.box('#6b3f2a', 0.07, 1.5, 0.07, x + sx, 0, z + sz);
    b.box('#c8443a', 2.6, 0.08, 1.8, x, 1.5, z - 0.3);
    b.box('#a8342c', 2.6, 0.08, 0.9, x, 1.58, z - 0.3);
    b.cyl('#9aa5b1', 0.17, 0.2, x - 0.6, 0.5, z - 0.12, 10); b.cyl('#9aa5b1', 0.13, 0.15, x + 0.75, 0.5, z - 0.15, 10);
    const name = sign('RAMEN', 2, 0.3, '#fff4dc', '#b3372e');
    name.position.set(x, 1.34, z + 0.58);
    const reverse = name.clone();
    reverse.rotation.y = Math.PI; reverse.position.z -= 0.01;
    this.scene.add(name, reverse);
    this.solid(x, z, 2.3, 0.55, 0.5); this.solid(x, z - 0.95, 2.2, 0.1, 0.3);
    for (const sx of [-0.65, 0, 0.65]) {
      b.cyl('#ffffff', 0.09, 0.07, x + sx, 0.5, z + 0.14, 10, 0.12);
      b.cyl('#e8b04b', 0.105, 0.012, x + sx, 0.56, z + 0.14, 10);
      if (sx > 0) { this.spot('ramen', x + sx + 0.1, z + 0.72, Math.PI, { wheels: true }); continue; } // no stool here, so a wheelchair fits
      b.cyl('#6b3f2a', 0.04, 0.24, x + sx, 0, z + 0.56, 6);
      b.cyl('#c8443a', 0.15, 0.05, x + sx, 0.24, z + 0.56, 10);
      this.solid(x + sx, z + 0.56, 0.28, 0.28, 0.2);
      this.spot('ramen', x + sx, z + 1.0, Math.PI, { seat: { x: x + sx, z: z + 0.56, h: 0.29 } });
    }
    this.pool(x, z + 0.4, 3.4);
  }

  garden(b) {
    const x = 5.2, z = 1.6;
    b.box('#a5805c', 2.4, 0.12, 0.9, x, 0, z);
    b.box('#6b4a34', 2.26, 0.02, 0.76, x, 0.115, z);
    const petals = ['#ff8fab', '#ffd166', '#ffffff', '#c59bff', '#ff6b6b'];
    for (let i = 0; i < 24; i++) {
      const fx = x - 1.02 + (i % 8) * 0.29, fz = z - 0.25 + Math.floor(i / 8) * 0.25, h = 0.12 + ((i * 7) % 5) * 0.02;
      b.box('#4d9a58', 0.02, h, 0.02, fx, 0.13, fz);
      b.ball(petals[(i * 3) % 5], 0.055, fx, 0.15 + h, fz, 0);
    }
    this.solid(x, z, 2.4, 0.9, 0.3);
    this.spot('flowers', x - 0.6, z + 0.85, Math.PI); this.spot('flowers', x + 0.5, z - 0.85, 0);

    // A cat, because every town needs one
    const cat = new Builder();
    cat.box('#f0a04b', 0.13, 0.15, 0.2, 0, 0, 0);
    cat.box('#f5b56b', 0.16, 0.13, 0.13, 0, 0.13, 0.09);
    cat.box('#ffffff', 0.08, 0.05, 0.02, 0, 0.14, 0.155);
    for (const s of [-1, 1]) {
      cat.add(new THREE.ConeGeometry(0.03, 0.06, 4), '#f0a04b', s * 0.05, 0.285, 0.09);
      cat.box('#2b2b33', 0.018, 0.028, 0.01, s * 0.038, 0.195, 0.153);
    }
    cat.box('#e08e38', 0.035, 0.2, 0.035, 0, 0.06, -0.12);
    this.cat = cat.mesh(this.paint);
    this.cat.matrixAutoUpdate = true;
    this.cat.position.set(3.9, 0, 4.7); this.cat.rotation.y = -0.4;
    this.cat.castShadow = false;
    this.scene.add(this.cat);
    this.solid(3.9, 4.7, 0.2, 0.25, 0.2);
    this.spot('cat', 3.65, 5.2, 2.68); this.spot('cat', 4.3, 4.45, -1.0);
  }

  // --- Walking -----------------------------------------------------------

  buildGrid() {
    this.blocked = this.gridFor(0.17); // people on foot
    this.wide = this.gridFor(0.31); // wheelchairs
  }
  gridFor(pad) {
    this.cols = Math.round((HALF.x * 2) / CELL); this.rows = Math.round((HALF.z * 2) / CELL);
    const grid = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const [x, z] = this.centre(c, r);
      const edge = Math.abs(x) > HALF.x - 0.4 || Math.abs(z) > HALF.z - 0.4;
      if (edge || this.solids.some((s) => Math.abs(x - s.x) < s.w / 2 + pad && Math.abs(z - s.z) < s.d / 2 + pad)) grid[r * this.cols + c] = 1;
    }
    return grid;
  }
  centre(c, r) { return [(c + 0.5) * CELL - HALF.x, (r + 0.5) * CELL - HALF.z]; }
  cell(x, z) {
    const c = THREE.MathUtils.clamp(Math.floor((x + HALF.x) / CELL), 0, this.cols - 1);
    const r = THREE.MathUtils.clamp(Math.floor((z + HALF.z) / CELL), 0, this.rows - 1);
    return r * this.cols + c;
  }
  nearestOpen(x, z, grid = this.blocked) {
    let best = -1, bestD = Infinity;
    const start = this.cell(x, z);
    if (!grid[start]) return start;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i]) continue;
      const [cx, cz] = this.centre(i % this.cols, Math.floor(i / this.cols));
      const d = (cx - x) ** 2 + (cz - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }
  clear(x0, z0, x1, z1, grid = this.blocked) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (CELL / 3));
    for (let i = 0; i <= n; i++) if (grid[this.cell(x0 + ((x1 - x0) * i) / n || x0, z0 + ((z1 - z0) * i) / n || z0)]) return false;
    return true;
  }
  randomPoint(grid = this.blocked) {
    for (;;) {
      const x = (Math.random() * 2 - 1) * (HALF.x - 1), z = (Math.random() * 2 - 1) * (HALF.z - 1);
      if (!grid[this.cell(x, z)]) return { x, z };
    }
  }

  // A* over a small grid, then corners are smoothed out. Returns null if unreachable.
  path(from, to, grid = this.blocked) {
    const start = this.nearestOpen(from.x, from.z, grid), goal = this.nearestOpen(to.x, to.z, grid);
    const cols = this.cols, size = grid.length;
    const cost = new Float32Array(size).fill(Infinity), prev = new Int32Array(size).fill(-1), done = new Uint8Array(size);
    const gc = goal % cols, gr = Math.floor(goal / cols);
    const guess = (i) => Math.hypot((i % cols) - gc, Math.floor(i / cols) - gr);
    const open = [start];
    cost[start] = 0;
    while (open.length) {
      let at = 0;
      for (let i = 1; i < open.length; i++) if (cost[open[i]] + guess(open[i]) < cost[open[at]] + guess(open[at])) at = i;
      const cur = open[at];
      open[at] = open[open.length - 1]; open.pop();
      if (cur === goal) break;
      if (done[cur]) continue;
      done[cur] = 1;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const next = cur + dc + dr * cols; // the border is always blocked, so this can't wrap
        if (grid[next] || done[next]) continue;
        if (dc && dr && (grid[cur + dc] || grid[cur + dr * cols])) continue;
        const total = cost[cur] + (dc && dr ? 1.414 : 1);
        if (total < cost[next]) { cost[next] = total; prev[next] = cur; open.push(next); }
      }
    }
    if (goal !== start && prev[goal] < 0) return null;
    const cells = [];
    for (let i = goal; i >= 0; i = prev[i]) cells.unshift(i);
    const points = cells.map((i) => { const [x, z] = this.centre(i % cols, Math.floor(i / cols)); return { x, z }; });
    if (!grid[this.cell(to.x, to.z)]) points[points.length - 1] = { x: to.x, z: to.z };
    const out = [];
    let here = { x: from.x, z: from.z }, i = 0;
    while (i < points.length) {
      let far = i;
      for (let j = points.length - 1; j > i; j--) if (this.clear(here.x, here.z, points[j].x, points[j].z, grid)) { far = j; break; }
      out.push(points[far]); here = points[far]; i = far + 1;
    }
    // The last bit up to a counter or table can be tighter than the route there.
    if (grid !== this.blocked && grid[this.cell(to.x, to.z)] && !this.blocked[this.cell(to.x, to.z)]) out.push({ x: to.x, z: to.z });
    return out;
  }

  // Can a camera at `eye` see `target` without a building in the way?
  sees(eye, target) {
    for (let i = 0; i <= 14; i++) {
      const t = i / 16, x = eye.x + (target.x - eye.x) * t, y = eye.y + (target.y - eye.y) * t, z = eye.z + (target.z - eye.z) * t;
      if (this.solids.some((s) => y < s.h + 0.1 && Math.abs(x - s.x) < s.w / 2 + 0.08 && Math.abs(z - s.z) < s.d / 2 + 0.08)) return false;
    }
    return true;
  }

  // --- Per frame ---------------------------------------------------------

  setTime(name) {
    const t = TIMES[name];
    this.window.color.set(t.glow ? '#ffe2a0' : '#a9dcf0');
    this.lamps.forEach((m) => m.color.set(t.glow ? '#ffe9b0' : '#f4f1e6'));
    this.lit.forEach((m) => { m.visible = t.glow > 0; m.material.opacity = t.glow * 0.5; });
  }

  cutaway(cameraPosition) { for (const w of this.walls) w.mesh.visible = !w.hidden(cameraPosition); }

  update(time) {
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.drops.count; i++) {
      const t = (time * 0.9 + i * 0.37) % 1, a = i * 2.4;
      m.makeTranslation(Math.cos(a) * t * 0.6, 0.88 + t * 0.9 - t * t * 1.52, Math.sin(a) * t * 0.6);
      this.drops.setMatrixAt(i, m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    this.cat.scale.y = 1 + Math.sin(time * 2.2) * 0.025;
  }
}
