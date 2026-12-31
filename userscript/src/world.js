import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { objectGeometry } from './objects.js';
import { City } from './city.js';

// The fountain is at 0,0. +z is "towards the viewer". Characters are ~0.95 tall.
export const AREA = { x0: -12.5, x1: 12.5, z0: -6.5, z1: 11 }; // where people can walk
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
  // A ready-made object from assets/objects.bin. Scale is one number or [x, y, z].
  model(name, x, y, z, scale = 1, ry = 0) {
    const g = objectGeometry(name).toNonIndexed();
    const s = Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), s));
    this.parts.push(g);
  }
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
    // Same paint, but anything tall sways a little in the wind.
    this.wind = { value: 0 };
    this.leafy = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.leafy.onBeforeCompile = (shader) => {
      shader.uniforms.wind = this.wind;
      shader.vertexShader = `uniform float wind;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        float bendy = max(0.0, position.y - 0.12);
        transformed.x += (sin(wind * 1.7 + position.x * 0.9 + position.z) + 0.5 * sin(wind * 4.1 + position.x * 5.0)) * 0.028 * bendy;
        transformed.z += cos(wind * 1.3 + position.z * 1.1) * 0.02 * bendy;`);
    };
    this.build();
    this.buildGrid();
  }

  solid(x, z, w, d, h = 1) { this.solids.push({ x, z, w, d, h }); }
  spot(kind, x, z, face, extra = {}) { this.spots.push({ kind, x, z, face, user: null, ...extra }); }

  build() {
    const b = new Builder();
    const { x0, x1, z0, z1 } = AREA, wide = x1 - x0;
    this.plants = new Builder();
    b.box('#86c56a', wide + 1.2, 0.3, z1 - z0 + 0.5, 0, -0.3, (z0 + z1) / 2 + 0.1);

    // Paving: a plaza, with paths leading off it
    b.cyl('#e6dcc8', 2.9, 0.02, 0, 0, 0, 28);
    b.cyl('#d5c8b0', 2.0, 0.025, 0, 0, 0, 28);
    b.box('#e6dcc8', wide + 1.2, 0.015, 1.5, 0, 0, -1.7);
    b.box('#e6dcc8', wide + 1.2, 0.015, 1.3, 0, 0, 3.9);
    b.box('#e6dcc8', 1.5, 0.014, 3.6, 0, 0, 3.3);
    for (const x of [-5.7, 5.7]) b.box('#e6dcc8', 1.1, 0.013, 6.4, x, 0, 7.6);
    b.box('#e6dcc8', 12.5, 0.012, 1.0, 0, 0, 10.4);
    b.cyl('#e6dcc8', 2.6, 0.016, 0, 0, 8.9, 24);
    for (let i = -11; i <= 11; i += 2) b.box('#d5c8b0', 0.9, 0.02, 0.5, i, 0, 3.9);

    this.fountain(b); this.cafe(b); this.shop(b); this.ramen(b); this.garden(b);
    this.stage(b); this.pond(b); this.playground(b); this.arcade(b); this.bakery(b); this.terrace(b); this.iceCream(b);

    for (const [x, z, face] of [[-2.5, 0.9, Math.PI / 2], [2.5, 0.9, -Math.PI / 2], [-1.75, 5.2, Math.PI], [1.75, 5.2, Math.PI], [-8.9, 5.4, 0], [8.4, 5.3, 0], [11.4, -1.0, Math.PI]]) this.bench(b, x, z, face);
    for (const [x, z, s] of [[-7.6, 0.2, 1], [7.3, -0.9, 1], [-3.8, 5.9, 0.9], [3.6, 5.8, 0.85], [0, -5.7, 1.1], [1.1, -5.2, 0.8], [-12.2, -1, 1.1], [12.2, 2.7, 1.1], [-12, 5.2, 1.2], [-12.2, 10.3, 1.15], [-6.9, 10.4, 0.9], [12.2, 10.3, 1.2], [7, 10.5, 0.9], [-12.1, 2.6, 0.95], [-3.9, 9.6, 0.8], [3.9, 9.7, 0.85], [7.75, -5.9, 0.8]]) this.tree(b, x, z, s);
    for (const [x, z] of [[-1.4, -2.7], [1.4, -2.7], [-3.1, 2.9], [3.1, 2.9], [-8.2, -2.7], [8.2, -2.7], [-7.8, 3], [7.9, 3], [-6.6, 7.2], [6.6, 7.2]]) this.lamp(b, x, z);
    for (const [x, z] of [[-7.3, 1.3], [7.4, 0.3], [-5.3, 5.6], [4.7, 5.7], [-12.3, 7.6], [12.3, 6.3], [-10.4, 10.7], [10.2, 10.7], [12.3, 4.2], [-12.3, 0.6], [2.9, 11], [-2.9, 11]]) this.plants.model('city/bush', x, 0, z, 1.5);
    for (const [x, z, n, k] of [[-6.9, 5, 'A', 1.6], [6.9, 3.1, 'C', 1.3], [-2.6, 6.1, 'C', 1], [2.9, -5.9, 'A', 1.2], [10.9, 10.6, 'A', 1.5], [-12.3, 3.6, 'C', 1.4]]) b.model(`land/rock_single_${n}`, x, 0, z, k, x);

    this.scene.add(b.mesh(this.paint), this.plants.mesh(this.leafy));
    // Steam from the ramen pots and the café stove
    this.steam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false }), 15);
    this.steam.frustumCulled = false;
    this.scene.add(this.steam);
    this.city = new City(this, Builder, mergeGeometries, sign);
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

  stage(b) {
    const x = 0, z = 7.3, r = 0.2;
    b.box('#9a6a48', 3.8, r, 1.7, x, 0, z); b.box('#c08a5c', 3.7, 0.02, 1.6, x, r, z);
    this.solid(x, z, 3.8, 1.7, 0.25);
    const back = new Builder();
    back.box('#3a3f63', 3.8, 1.9, 0.08, x, r, z - 0.82);
    for (let i = 0; i < 9; i++) back.box(i % 2 ? '#e2584d' : '#c9433c', 0.43, 1.75, 0.05, x - 1.72 + i * 0.43, r, z - 0.76);
    back.box('#f2b63c', 3.95, 0.12, 0.2, x, r + 1.86, z - 0.8);
    const mesh = back.mesh(this.paint), name = sign('TINY STAGE', 1.9, 0.3, '#2b2f52', '#ffd977');
    name.position.set(x, r + 1.6, z - 0.72); mesh.add(name);
    this.scene.add(mesh); this.walls.push({ mesh, hidden: (p) => p.z < z - 0.8 });
    this.solid(x, z - 0.82, 3.8, 0.1, 2);
    for (const k of [-1, 1]) { b.box('#2f3142', 0.34, 0.62, 0.3, x + k * 1.6, r, z + 0.5); for (const y of [0.3, 0.56]) b.cyl('#5b5f7a', 0.09, 0.02, x + k * 1.6, r + y - 0.02, z + 0.65, 10); }
    // Bunting from the stage to two poles, in the wind
    const flags = ['#e2584d', '#f2b63c', '#4aa3a2', '#ffffff', '#7a93c4'];
    for (const k of [-1, 1]) {
      const px = k * 2.9, pz = 9.6;
      b.cyl('#8d6644', 0.035, 1.7, px, 0, pz, 7); this.solid(px, pz, 0.1, 0.1, 0.3);
      for (let i = 0; i < 9; i++) {
        const t = (i + 0.5) / 9, g = new THREE.BufferGeometry(), fx = THREE.MathUtils.lerp(k * 1.9, px, t), fz = THREE.MathUtils.lerp(z - 0.8, pz, t), fy = THREE.MathUtils.lerp(2.05, 1.68, t) - Math.sin(t * Math.PI) * 0.3;
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.1, 0, 0, 0.1, 0, -0.2, 0], 3));
        this.plants.add(g, flags[(i + (k > 0 ? 2 : 0)) % 5], fx, fy, fz);
      }
    }
    for (const sx of [-0.9, 0.2, 1.2]) this.spot('stage', sx, 8.95, Math.PI, { wheels: undefined });
    this.pool(x, z + 1, 4.5);
  }

  pond(b) {
    const x = -9.2, z = 7.9;
    const disc = (color, r, h, y) => { const g = new THREE.CylinderGeometry(r, r, h, 26); g.scale(1.3, 1, 1); b.add(g, color, x, y, z); };
    disc('#d8c9a0', 1.62, 0.02, 0.01); disc('#58bfe3', 1.42, 0.02, 0.02); disc('#7ad2ee', 1.0, 0.02, 0.024);
    for (let i = 0; i < 13; i++) { const a = i * 0.483 + 0.2; if (i % 4) b.model(`land/rock_single_${i % 2 ? 'A' : 'C'}`, x + Math.sin(a) * 1.98, 0, z + Math.cos(a) * 1.52, 0.7 + (i % 3) * 0.2, i); }
    for (const [dx, dz, n] of [[0.9, 0.5, 'A'], [-1.1, 0.35, 'B'], [0.3, -0.75, 'A']]) b.model(`land/waterlily_${n}`, x + dx, 0.035, z + dz, 1.6, dx * 5);
    for (const [dx, dz] of [[-1.5, -0.6], [1.45, -0.7], [-0.4, -1.2]]) this.plants.model('land/waterplant_A', x + dx, 0, z + dz, 1.7, dx);
    for (let i = -2; i <= 2; i++) this.solid(x, z + i * 0.62, 3.9 * Math.sqrt(1 - (i * i) / 5.6), 0.62, 0.12);
    this.spot('pond', x - 0.7, z + 2.05, Math.PI); this.spot('pond', x + 0.7, z + 2.05, Math.PI); this.spot('pond', x + 2.5, z + 0.1, -Math.PI / 2);
    const duck = new Builder();
    duck.ball('#ffe07a', 0.11, 0, 0.05, 0, 1); duck.ball('#ffe07a', 0.075, 0, 0.18, 0.08, 1); duck.box('#f0913a', 0.05, 0.02, 0.06, 0, 0.16, 0.16); duck.box('#ffd257', 0.09, 0.05, 0.08, 0, 0.06, -0.12);
    const g = mergeGeometries(duck.parts);
    this.ducks = new THREE.InstancedMesh(g, this.paint, 5); this.ducks.frustumCulled = false;
    this.pondAt = { x, z };
    this.scene.add(this.ducks);
  }

  playground(b) {
    const x = 9.2, z = 8;
    b.cyl('#ecd9a4', 2.3, 0.016, x, 0, z, 26);
    // Swings: seats move in update(), people sit on them with seat.swing
    const top = 1.62, sz = z - 0.7;
    for (const k of [-1, 1]) for (const f of [-1, 1]) { const g = new THREE.CylinderGeometry(0.035, 0.035, top * 1.06, 7); g.rotateX(f * -0.3); b.add(g, '#e2584d', x + k * 1.05, top / 2, sz + f * 0.25); }
    b.box('#e2584d', 2.2, 0.07, 0.07, x, top - 0.04, sz);
    for (const k of [-1, 1]) this.solid(x + k * 1.05, sz, 0.14, 0.9, 0.3);
    this.swings = [-0.48, 0.48].map((dx, i) => {
      const s = new Builder();
      for (const k of [-1, 1]) s.box('#8a93a3', 0.014, 1.26, 0.014, k * 0.14, -1.26, 0);
      s.box('#4f7cac', 0.34, 0.03, 0.17, 0, -1.29, 0);
      const mesh = s.mesh(this.paint); mesh.matrixAutoUpdate = true; mesh.castShadow = false; mesh.position.set(x + dx, top, sz);
      this.scene.add(mesh);
      this.spot('swing', x + dx, sz + 0.75, 0, { seat: { x: x + dx, z: sz, h: 0.33, swing: i } });
      return { mesh, size: 0.06, angle: 0, used: false };
    });
    this.solid(x, sz, 1.9, 0.4, 0.35);
    // Slide and a sandcastle
    b.box('#f2b63c', 0.5, 0.06, 0.5, x - 1.2, 0.85, z + 1.45);
    for (const k of [-1, 1]) for (const f of [-1, 1]) b.box('#4aa3a2', 0.05, 0.9, 0.05, x - 1.2 + k * 0.22, 0, z + 1.45 + f * 0.22);
    for (let i = 0; i < 4; i++) b.box('#4aa3a2', 0.44, 0.03, 0.05, x - 1.5 - 0.02 * i, 0.68 - i * 0.2, z + 1.45, Math.PI / 2);
    const chute = new THREE.BoxGeometry(1.35, 0.05, 0.42); chute.rotateZ(-0.68); b.add(chute, '#e2584d', x - 0.44, 0.46, z + 1.45);
    for (const k of [-1, 1]) { const rail = new THREE.BoxGeometry(1.35, 0.14, 0.04); rail.rotateZ(-0.68); b.add(rail, '#c9433c', x - 0.44, 0.5, z + 1.45 + k * 0.22); }
    this.solid(x - 0.75, z + 1.45, 1.6, 0.55, 0.8);
    b.cyl('#d9bf80', 0.24, 0.2, x + 1.2, 0, z + 1.1, 9, 0.18); b.cyl('#d9bf80', 0.1, 0.2, x + 1.2, 0.18, z + 1.1, 8, 0.05); b.model('land/bucket_water', x + 1.6, 0, z + 1.2, 1);
    this.solid(x + 1.3, z + 1.1, 0.6, 0.4, 0.3);
    this.spot('sand', x + 1.25, z + 0.5, 0);
  }

  arcade(b) {
    const x = -10.1, z = -5.2;
    b.model('city/building_B_withoutBase', x, -0.17, z, [2.2, 1.75, 1.75]);
    this.solid(x, z, 3.55, 2.3, 3);
    const name = sign('GAME CENTER', 2.1, 0.3, '#33285e', '#7df0ff'); name.position.set(x, 1.42, z + 1.24); this.scene.add(name); this.neon = name.material;
    for (const [cx, c] of [[-11.3, '#ff7fae'], [-10.45, '#6fc3ff']]) {
      const cz = -3.72;
      b.box(c, 0.62, 0.5, 0.55, cx, 0, cz); b.box(c, 0.62, 0.2, 0.55, cx, 1.02, cz);
      for (const k of [-1, 1]) for (const f of [-1, 1]) b.box('#ffffff', 0.04, 0.55, 0.04, cx + k * 0.28, 0.49, cz + f * 0.25);
      b.box('#eaf6ff', 0.56, 0.52, 0.02, cx, 0.5, cz - 0.24);
      ['#ffd166', '#c59bff', '#ff8f8f', '#8fe0a0', '#ffffff'].forEach((t, i) => b.ball(t, 0.085, cx - 0.17 + (i % 3) * 0.17, 0.57 + (i > 2 ? 0.1 : 0), cz - 0.05 + (i % 2) * 0.12, 1));
      b.box('#8a93a3', 0.02, 0.22, 0.02, cx + 0.06, 0.82, cz); b.box('#8a93a3', 0.12, 0.03, 0.05, cx + 0.06, 0.8, cz);
      b.ball('#e2483d', 0.035, cx - 0.12, 0.55, cz + 0.32, 1); b.box('#4a4f66', 0.5, 0.05, 0.14, cx, 0.46, cz + 0.3);
      this.solid(cx, cz, 0.66, 0.62, 1.2); this.spot('claw', cx, cz + 0.7, Math.PI);
    }
    this.pool(x, -2.9, 3.8);
  }

  bakery(b) {
    const x = 10.4, z = -5.1;
    b.model('city/building_A_withoutBase', x, -0.17, z, [2.5, 1.75, 1.75]);
    this.solid(x, z, 3.1, 2.5, 2.8);
    const name = sign('BAKERY', 1.5, 0.28, '#fff4dc', '#2f6f6d'); name.position.set(x, 1.6, z + 1.2); this.scene.add(name);
    for (const k of [-1, 1]) { b.model('food/crate_buns', x + k * 1.05, 0, -3.5, 0.28); this.solid(x + k * 1.05, -3.5, 0.55, 0.55, 0.25); this.spot('bakery', x + k * 1.05, -2.85, Math.PI); }
    this.plants.model('city/bush', x + 1.85, 0, -3.7, 1.7); this.solid(x + 1.85, -3.7, 0.3, 0.3, 0.6);
    this.pool(x, -2.9, 3.4);
  }

  // Tables with parasols
  terrace(b) {
    b.box('#d9b98c', 4.6, 0.02, 2.1, 10, 0, 1.15);
    for (let i = 0; i < 11; i++) b.box('#c9a677', 0.03, 0.024, 2.1, 7.9 + i * 0.42, 0, 1.15);
    [[8.9, 1.2, '#e2584d'], [11.1, 1.1, '#4aa3a2']].forEach(([x, z, c], n) => {
      b.model('food/table_round_A_small', x, 0.02, z, [0.4, 0.36, 0.4]); this.solid(x, z, 0.58, 0.58, 0.4);
      b.cyl('#ffffff', 0.02, 1.35, x, 0.3, z, 6);
      for (let i = 0; i < 8; i++) this.plants.add(new THREE.ConeGeometry(0.95, 0.34, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? '#ffffff' : c, x, 1.62, z);
      [-1, 1].forEach((k) => {
        const cx = x + k * 0.55, face = k * -Math.PI / 2;
        b.model('food/chair_stool', cx, 0.02, z, [0.42, 0.54, 0.42]); this.solid(cx, z, 0.28, 0.28, 0.28);
        b.model(n === (k > 0 ? 1 : 0) ? 'food/food_dinner' : 'food/food_burger', x + k * 0.15, 0.39, z, 0.17);
        this.spot('terrace', cx, z + 0.5, face, { seat: { x: cx, z, h: 0.28 } });
      });
      this.spot('terrace', x, z - 0.62, 0, { wheels: true });
    });
  }

  iceCream(b) {
    const x = -10, z = 1.3;
    b.box('#ffb7cf', 1.1, 0.42, 0.56, x, 0.16, z); b.box('#ffffff', 1.18, 0.05, 0.64, x, 0.58, z);
    for (const k of [-1, 1]) { const w = new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14); w.rotateX(Math.PI / 2); b.add(w, '#5b4a52', x + k * 0.36, 0.17, z + 0.3); b.box('#ffffff', 0.04, 0.85, 0.04, x + k * 0.5, 0.6, z - 0.2); }
    ['#ffe39a', '#ff9dbb', '#a5744f', '#b6ecc8'].forEach((c, i) => b.ball(c, 0.095, x - 0.32 + i * 0.21, 0.65, z + 0.05, 1));
    for (let i = 0; i < 6; i++) this.plants.box(i % 2 ? '#ffffff' : '#ff8fb3', 0.22, 0.035, 0.85, x - 0.55 + i * 0.22, 1.45, z);
    b.cyl('#e0a95f', 0.09, 0.3, x - 0.78, 0.55, z, 9, 0.16); b.ball('#ff9dbb', 0.17, x - 0.78, 0.96, z, 2); // a big cone to advertise
    this.solid(x - 0.1, z, 1.5, 0.75, 0.7);
    const name = sign('ICE CREAM', 1, 0.2, '#ffffff', '#e0608c'); name.position.set(x, 0.38, z + 0.29); this.scene.add(name);
    this.spot('ice', x - 0.3, z + 0.85, Math.PI); this.spot('ice', x + 0.4, z + 0.85, Math.PI);
  }

  bench(b, x, z, face) {
    const c = Math.cos(face), s = Math.sin(face);
    const at = (r, f) => [x + r * c + f * s, z - r * s + f * c];
    b.model('city/bench', x, 0, z, [3, 1.95, 2.5], face);
    const sideways = Math.abs(s) > 0.5;
    this.solid(x, z, sideways ? 0.4 : 1.2, sideways ? 1.2 : 0.4, 0.2);
    for (const r of [-0.32, 0.32]) {
      const [sx, sz] = at(r, 0.0), [ax, az] = at(r, 0.52);
      this.spot('bench', ax, az, face, { seat: { x: sx, z: sz, h: 0.21 } });
    }
    const [wx, wz] = at(1.0, 0.1);
    this.spot('bench', wx, wz, face, { wheels: true }); // room to park beside it
  }

  tree(b, x, z, s) {
    this.plants.model(x * z > 0 ? 'land/tree_single_A' : 'land/tree_single_B', x, 0.1, z, [2 * s, 1.75 * s, 2 * s], x * 3);
    this.solid(x, z, 0.3, 0.3, 1.8 * s);
  }

  lamp(b, x, z) {
    const side = x < 0 ? 1 : -1; // the arm reaches in over the path
    b.model('city/streetlight', x, 0, z, 1.75, side > 0 ? Math.PI : 0);
    this.solid(x, z, 0.15, 0.15, 0.4);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.08), new THREE.MeshBasicMaterial());
    bulb.position.set(x + side * 0.33, 1.6, z);
    this.scene.add(bulb);
    this.lamps.push(bulb.material);
    this.pool(x + side * 0.33, z, 2.6);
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
    for (const x of [-5.7, -4.9]) back.model('food/kitchencabinet', x, 0, -6.35, 0.4);
    back.model('home/pictureframe_medium', -2.45, 0.95, -6.34, 0.4);
    const left = new Builder();
    left.box('#fbeedd', 0.1, 1.9, 4.1, -7.0, 0, -4.4);
    left.box('#7fb8a4', 0.12, 0.6, 4.12, -7.0, 0, -4.4);
    left.box('#8d6644', 0.16, 0.08, 4.2, -7.0, 1.9, -4.4);
    left.box('#ffffff', 0.14, 0.75, 1.1, -7.0, 0.85, -4.7);
    left.box('#a9dcf0', 0.16, 0.63, 0.96, -7.0, 0.91, -4.7);
    left.model('home/shelf_B_large_decorated', -6.94, 1.1, -3.3, 0.45, Math.PI / 2);
    const backMesh = back.mesh(this.paint), leftMesh = left.mesh(this.paint);
    const name = sign('CAFÉ', 1.3, 0.42, '#2f5d50', '#fff4dc');
    name.position.set(-3.45, 1.45, -6.33);
    backMesh.add(name);
    this.scene.add(backMesh, leftMesh);
    this.walls.push({ mesh: backMesh, hidden: (p) => p.z < -6.4 }, { mesh: leftMesh, hidden: (p) => p.x < -7 });
    this.solid(-4.5, -6.4, 5, 0.2, 1.9); this.solid(-7, -4.4, 0.2, 4.1, 1.9);

    // Kitchen along the back, with a serving counter in front of it
    [['food/fridge_A_decorated', -6.5], ['food/kitchencounter_sink', -5.7], ['food/stove_multi_decorated', -4.9], ['food/kitchencounter_straight_decorated', -4.1], ['food/oven', -3.3]]
      .forEach(([n, x]) => b.model(n, x, 0.03, -5.92, 0.4));
    this.solid(-4.9, -5.92, 4, 0.85, 1);
    for (const x of [-6.1, -4.9]) b.model('food/kitchentable_B_large', x, 0.03, -5.05, [0.4, 0.42, 0.28]);
    this.solid(-5.5, -5.05, 2.4, 0.56, 0.5);
    b.model('food/menu', -5.5, 0.45, -5.0, 0.3);
    b.model('food/food_burger', -6.3, 0.45, -5.05, 0.2); b.model('food/food_dinner', -5.95, 0.45, -5.08, 0.2); b.model('food/food_burger', -5.05, 0.45, -5.05, 0.2);
    ['A', 'B', 'C'].forEach((n, i) => b.model(`food/jar_${n}_medium`, -4.72 + i * 0.17, 0.45, -5.08, 0.26));
    this.spot('counter', -5.9, -4.45, Math.PI); this.spot('counter', -4.7, -4.45, Math.PI);

    for (const [x, z, meals] of [[-4.85, -3.25, ['food_burger', 'food_stew']], [-2.95, -4.2, ['food_dinner', 'food_burger']]]) {
      b.model('food/table_round_A_small', x, 0.03, z, [0.44, 0.36, 0.44]);
      this.solid(x, z, 0.62, 0.62, 0.4);
      [-1, 1].forEach((side, i) => {
        b.model(`food/${meals[i]}`, x + side * 0.16, 0.39, z + side * 0.05, 0.17);
        const cx = x + side * 0.6, face = side * -Math.PI / 2;
        b.model('food/chair_A', cx, 0.03, z, 0.42, face);
        this.solid(cx, z, 0.3, 0.3, 0.45);
        this.spot('cafe', cx, z + 0.5, face, { seat: { x: cx - side * 0.05, z, h: 0.27 } });
      });
      this.spot('cafe', x, z + 0.65, Math.PI, { wheels: true });
    }

    // Sofa corner
    b.model('home/rug_oval_A', -6.35, 0.03, -3.3, [0.4, 0.2, 0.45], Math.PI / 2);
    b.model('home/couch_pillows', -6.62, 0.03, -3.3, 0.4, Math.PI / 2);
    this.solid(-6.6, -3.3, 0.64, 1.2, 0.5);
    for (const z of [-3.53, -3.07]) this.spot('sofa', -5.9, z, Math.PI / 2, { seat: { x: -6.36, z, h: 0.29 } });
    b.model('home/lamp_standing', -6.72, 0.03, -2.5, 0.46);
    this.solid(-6.72, -2.5, 0.2, 0.2, 1.1);
    b.model('home/cactus_medium_A', -2.3, 0.03, -6.0, 0.55);
    this.solid(-2.3, -6.0, 0.45, 0.45, 0.5);
    this.pool(-4.5, -4.2, 5);
  }

  shop(b) {
    b.model('city/building_E_withoutBase', 4.7, -0.14, -5.0, [2, 1.6, 1.75]);
    const name = sign('ANGEL MART', 2.2, 0.28, '#fff4dc', '#b3372e');
    name.position.set(4.7, 1.38, -3.84);
    this.scene.add(name);
    this.solid(4.7, -5.0, 4.05, 2.4, 3);
    // Fresh things out front, boxes and bins round the side
    ['tomatoes', 'carrots', 'lettuce', 'buns'].forEach((n, i) => {
      const x = i < 2 ? 3.05 + i * 0.6 : 5.75 + (i - 2) * 0.6;
      b.model(`food/crate_${n}`, x, 0, -3.62, 0.27);
      this.solid(x, -3.62, 0.54, 0.54, 0.25);
    });
    b.model('city/dumpster', 7.05, 0, -4.7, 1.5, -Math.PI / 2);
    b.model('city/box_A', 7.0, 0, -3.75, 1.5, 0.3);
    this.solid(7.05, -4.7, 0.55, 0.9, 0.5); this.solid(7, -3.75, 0.35, 0.35, 0.3);
    this.spot('shop', 3.35, -3.0, Math.PI); this.spot('shop', 6.05, -3.0, Math.PI);

    // Vending machines on the café-facing side of the shop
    [['#e2483d', 1.75], ['#3d7fe2', 1.0]].forEach(([c, x], i) => {
      const m = new Builder();
      m.box(c, 0.62, 1.15, 0.42, 0, 0, 0); m.box('#2c3350', 0.5, 0.09, 0.03, 0, 0.16, 0.21);
      for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) m.cyl(['#f2c14e', '#5cae58', '#ffffff', '#e58fb0'][(k + r + i) % 4], 0.04, 0.13, -0.17 + k * 0.115, 0.56 + r * 0.19, 0.23, 7);
      const mesh = m.mesh(this.paint), front = sign(i ? 'DRINKS' : 'COLA', 0.5, 0.16, '#ffffff', c);
      front.position.set(0, 1.02, 0.22); mesh.add(front); mesh.matrixAutoUpdate = true; mesh.position.set(x + 0.15, 0, -4);
      this.scene.add(mesh);
      if (i) this.machine = mesh;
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
    b.box('#8a93a3', 0.42, 0.34, 0.36, x + 0.02, 0, z - 0.6); b.model('food/pot_A_stew', x + 0.02, 0.35, z - 0.6, 0.26); b.model('food/pot_large', x - 0.65, 0.35, z - 0.6, 0.22);
    b.model('food/crate_carrots', x + 0.5, 0, z - 0.6, 0.2); b.model('land/barrel', x - 0.65, 0, z - 0.6, 1.7);
    const name = sign('RAMEN', 2, 0.3, '#fff4dc', '#b3372e');
    name.position.set(x, 1.34, z + 0.58);
    const reverse = name.clone();
    reverse.rotation.y = Math.PI; reverse.position.z -= 0.01;
    this.scene.add(name, reverse);
    this.solid(x, z, 2.3, 0.55, 0.5); this.solid(x, z - 0.95, 2.2, 0.1, 0.3);
    for (const sx of [-0.65, 0, 0.65]) {
      b.model('food/food_stew', x + sx, 0.5, z + 0.13, 0.24);
      if (sx > 0) { this.spot('ramen', x + sx + 0.1, z + 0.72, Math.PI, { wheels: true }); continue; } // no stool here, so a wheelchair fits
      b.model('food/chair_stool', x + sx, 0, z + 0.56, [0.42, 0.56, 0.42]);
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
      this.plants.box('#4d9a58', 0.02, h, 0.02, fx, 0.13, fz);
      this.plants.ball(petals[(i * 3) % 5], 0.055, fx, 0.15 + h, fz, 0);
    }
    b.model('land/bucket_water', x + 1.45, 0, z + 0.3, 1.5); b.model('land/barrel', x + 1.5, 0, z - 0.2, 1.7);
    this.solid(x + 1.48, z, 0.35, 0.8, 0.35);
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
    this.catHome = [3.9, 0, 4.7, -0.4];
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
    this.cols = Math.round((AREA.x1 - AREA.x0) / CELL); this.rows = Math.round((AREA.z1 - AREA.z0) / CELL);
    const grid = new Uint8Array(this.cols * this.rows);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const [x, z] = this.centre(c, r);
      const edge = x < AREA.x0 + 0.3 || x > AREA.x1 - 0.3 || z < AREA.z0 + 0.3 || z > AREA.z1 - 0.3;
      if (edge || this.solids.some((s) => Math.abs(x - s.x) < s.w / 2 + pad && Math.abs(z - s.z) < s.d / 2 + pad)) grid[r * this.cols + c] = 1;
    }
    return grid;
  }
  centre(c, r) { return [(c + 0.5) * CELL + AREA.x0, (r + 0.5) * CELL + AREA.z0]; }
  cell(x, z) {
    const c = THREE.MathUtils.clamp(Math.floor((x - AREA.x0) / CELL), 0, this.cols - 1);
    const r = THREE.MathUtils.clamp(Math.floor((z - AREA.z0) / CELL), 0, this.rows - 1);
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
      const x = THREE.MathUtils.randFloat(AREA.x0 + 1, AREA.x1 - 1), z = THREE.MathUtils.randFloat(AREA.z0 + 1, AREA.z1 - 1);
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
    this.lamps.forEach((m) => m.color.set(t.glow ? '#ffe9b0' : '#f4f1e6'));
    this.city.setTime(t.glow);
    this.lit.forEach((m) => { m.visible = t.glow > 0; m.material.opacity = t.glow * 0.5; });
  }

  cutaway(cameraPosition) { for (const w of this.walls) w.mesh.visible = !w.hidden(cameraPosition); }

  update(time, dt = 1 / 30, people = []) {
    this.wind.value = time;
    this.city.update(dt, time, people);
    const m = new THREE.Matrix4();
    for (let i = 0; i < this.drops.count; i++) {
      const t = (time * 0.9 + i * 0.37) % 1, a = i * 2.4;
      m.makeTranslation(Math.cos(a) * t * 0.6, 0.88 + t * 0.9 - t * t * 1.52, Math.sin(a) * t * 0.6);
      this.drops.setMatrixAt(i, m);
    }
    this.drops.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 15; i++) {
      const t = (time * 0.28 + i * 0.2) % 1, [x, y, z] = [[-5.28, 0.5, 1.4], [-5.95, 0.52, 1.4], [-4.9, 0.55, -5.85]][i % 3], k = Math.sin(t * Math.PI) * (0.5 + t);
      m.makeScale(k, k, k).setPosition(x + Math.sin(time * 1.5 + i) * 0.05 * t + t * 0.08, y + t * 0.6, z);
      this.steam.setMatrixAt(i, m);
    }
    this.steam.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 5; i++) {
      const t = time * 0.16 - i * 0.34, x = this.pondAt.x + Math.sin(t) * 1.15, z = this.pondAt.z + Math.sin(t * 2) * 0.5, k = i ? 0.7 : 1.15; // mother in front, four ducklings after her
      m.makeRotationY(Math.atan2(Math.cos(t) * 1.15, Math.cos(t * 2)) ).scale(new THREE.Vector3(k, k, k)).setPosition(x, 0.04 + Math.sin(time * 3 + i) * 0.008, z);
      this.ducks.setMatrixAt(i, m);
    }
    this.ducks.instanceMatrix.needsUpdate = true;
    this.swings.forEach((s, i) => {
      s.size = THREE.MathUtils.damp(s.size, s.used ? 0.62 : 0.05, 0.6, dt);
      s.angle = Math.sin(time * 2.6 + i * 1.3) * s.size; s.used = false;
      s.mesh.rotation.x = -s.angle;
    });
    this.cat.scale.y = 1 + Math.sin(time * 2.2) * 0.025;
  }
}
