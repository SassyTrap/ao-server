import * as THREE from 'three';
import { at, LAP, buildTrack } from './track.js';

// Everything outside the part of town people walk in: streets, traffic, neighbours,
// skyline, birds and clouds. It is only there to be looked at.
const ROAD = 2.2, LANE = 0.52;
const ACROSS = [-8.3, 13], DOWN = [-14.8, 14.8]; // road centre lines: z of the first two, x of the others
const REACH = 62, STROLLERS = 30, CROWD = 84;

const smooth = THREE.MathUtils.smoothstep;
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
const hide = m.clone().makeScale(0, 0, 0);
function place(mesh, i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) {
  mesh.setMatrixAt(i, new THREE.Matrix4().compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(sx, sy, sz)));
}
function randomFrom(seed) { let a = seed; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; } // same town every time

function windows(lit) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d'), random = randomFrom(77);
  c.fillStyle = lit ? '#000' : '#fff'; c.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const on = random() < 0.5;
    c.fillStyle = lit ? (on ? ['#ffdf9a', '#ffc870', '#cfe6ff'][Math.floor(random() * 3)] : '#000') : '#8ba3bd';
    c.fillRect(x * 32 + 8, y * 32 + 7, 16, 19);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class City {
  constructor(world, Builder, merge, sign) {
    this.world = world; this.scene = world.scene;
    this.ground(Builder); this.neighbours(Builder); this.skyline(merge); this.traffic(Builder);
    this.walkers(Builder, merge); this.air(Builder);
    this.track = buildTrack(world, Builder, sign);
  }

  // Race day: no traffic, and the passers-by line the track and cheer.
  setRace(on) {
    this.race = on; this.track.visible = on;
    this.cars.forEach((c) => { c.mesh.visible = !on; });
    for (const mesh of [this.walkBody, this.walkHead, this.walkHair]) mesh.count = on ? CROWD : STROLLERS;
  }

  add(mesh) { mesh.frustumCulled = false; this.scene.add(mesh); return mesh; }

  ground(Builder) {
    const b = new Builder(), far = REACH * 2;
    b.box('#bcc4ce', far, 0.1, far, 0, -0.16, 0);
    for (const z of ACROSS) {
      b.box('#d9dee5', far, 0.05, ROAD + 1.4, 0, -0.06, z);
      b.box('#69727f', far, 0.05, ROAD, 0, -0.045, z);
      for (let x = -48; x <= 48; x += 1.6) if (DOWN.every((d) => Math.abs(x - d) > 1.8)) b.box('#f4f6f8', 0.7, 0.01, 0.06, x, 0, z);
    }
    for (const x of DOWN) {
      b.box('#d9dee5', ROAD + 1.4, 0.05, far, x, -0.062, 0);
      b.box('#69727f', ROAD, 0.05, far, x, -0.043, 0);
      for (let z = -48; z <= 48; z += 1.6) if (ACROSS.every((a) => Math.abs(z - a) > 1.8)) b.box('#f4f6f8', 0.06, 0.012, 0.7, x, 0, z);
      // Zebra crossings at every corner
      for (const z of ACROSS) for (let i = -4; i <= 4; i++) {
        for (const k of [-1, 1]) { b.box('#f4f6f8', 0.13, 0.013, 0.5, x + i * 0.24, 0, z + k * 1.45); b.box('#f4f6f8', 0.5, 0.013, 0.13, x + k * 1.45, 0, z + i * 0.24); }
      }
      for (const z of ACROSS) for (const k of [-1, 1]) b.model('city/trafficlight_A', x + k * 1.4, 0, z + k * 1.4, 1.7, k > 0 ? 0 : Math.PI);
    }
    for (const x of [-9, -3, 3, 9]) { b.model('city/streetlight', x, 0, -9.6, 1.75, -Math.PI / 2); b.model('city/streetlight', x, 0, 14.3, 1.75, Math.PI / 2); }
    for (const z of [-3, 3, 9]) { b.model('city/streetlight', -16.1, 0, z, 1.75, Math.PI); b.model('city/streetlight', 16.1, 0, z, 1.75); }
    b.model('city/firehydrant', 0.6, 0, -6.9, 1.6); b.model('city/firehydrant', -16.2, 0, 5, 1.6);
    const mesh = b.mesh(this.world.paint);
    mesh.castShadow = false;
    this.add(mesh);
    for (const [x, z] of [[-9, -8.6], [-3, -8.6], [3, -8.6], [9, -8.6], [-9, 13.4], [9, 13.4], [-15.2, 3], [15.2, 3]]) this.world.pool(x, z, 4);
  }

  // Rows of buildings along the streets. Each side disappears when the camera gets behind it.
  neighbours(Builder) {
    const kinds = [['A', 1.21], ['F', 2.01], ['D', 1.61], ['H', 2.01], ['B', 1.61], ['E', 2.01], ['C', 1.21], ['G', 2.01]], scale = 1.85, random = randomFrom(4242);
    const sides = { back: new Builder(), front: new Builder(), left: new Builder(), right: new Builder() };
    const row = (side, from, to, at) => {
      let along = from, i = Math.floor(random() * 8);
      for (;;) {
        const [n, w] = kinds[i++ % 8], width = w * scale;
        if (along + width > to) break;
        const [x, z, ry] = at(along + width / 2), tall = scale * (1 + random() * 0.18);
        sides[side].model(`city/building_${n}_withoutBase`, x, -0.17 * scale / 1.85, z, [scale, tall, scale], ry);
        if (random() < 0.22) sides[side].model('city/watertower', x, 2.2 * tall, z, 1.4, 1);
        along += width + (random() < 0.2 ? 0.7 : 0.04);
      }
    };
    const edge = 1.85, end = 34;
    for (const [from, to] of [[-end, DOWN[0] - edge], [DOWN[0] + edge, DOWN[1] - edge], [DOWN[1] + edge, end]]) {
      row('back', from, to, (a) => [a, ACROSS[0] - 3.2, 0]);
      row('front', from, to, (a) => [a, ACROSS[1] + 3.2, Math.PI]);
    }
    row('left', ACROSS[0] + edge, ACROSS[1] - edge, (a) => [DOWN[0] - 3.2, a, Math.PI / 2]);
    row('right', ACROSS[0] + edge, ACROSS[1] - edge, (a) => [DOWN[1] + 3.2, a, -Math.PI / 2]);
    for (const x of DOWN) for (const k of [-1, 1]) {
      row('back', -end, ACROSS[0] - 4.8, (a) => [x + k * 3.2, a, -k * Math.PI / 2]);
      row('front', ACROSS[1] + 4.8, end, (a) => [x + k * 3.2, a, -k * Math.PI / 2]);
    }
    this.hides = { back: (c) => c.z < ACROSS[0] - 1.6, front: (c) => c.z > ACROSS[1] + 1.6, left: (c) => c.x < DOWN[0] - 1.6, right: (c) => c.x > DOWN[1] + 1.6 };
    for (const [side, b] of Object.entries(sides)) {
      const mesh = b.mesh(this.world.paint);
      mesh.castShadow = false;
      this.scene.add(mesh);
      this.world.walls.push({ mesh, hidden: this.hides[side] });
    }
  }

  // Plain towers further out, fading into the haze.
  skyline(merge) {
    const random = randomFrom(99), sides = { back: [], front: [], left: [], right: [] }, colours = ['#e8d9c6', '#c9d6e4', '#d9b8a6', '#b9c9c0', '#d8d3e3', '#efe6d2', '#a9bccf'];
    for (let gx = -56; gx <= 56; gx += 5.4) for (let gz = -56; gz <= 56; gz += 5.4) {
      const x = gx + random() * 1.4, z = gz + random() * 1.4, out = Math.max(Math.abs(x) - 18, z > 0 ? z - 17 : -z - 13);
      const w = 2.6 + random() * 1.4, d = 2.6 + random() * 1.4, h = 4 + random() * 4 + Math.min(out, 26) * 0.24 + (random() < 0.12 ? 5 : 0), tint = random();
      if (out < 4.5 || random() < 0.06) continue;
      if (DOWN.some((r) => Math.abs(x - r) < 3.2 || (Math.abs(x - r) < 6 && Math.abs(z) < 36)) || ACROSS.some((r) => Math.abs(z - r) < 3.2 || (Math.abs(z - r) < 6 && Math.abs(x) < 36))) continue;
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv, n = g.attributes.normal, c = new THREE.Color(colours[Math.floor(tint * 7)]), color = [];
      for (let i = 0; i < uv.count; i++) {
        if (n.getY(i)) uv.setXY(i, 0.01, 0.01); // no windows on the roof
        else uv.setXY(i, Math.round(uv.getX(i)) * Math.round((n.getX(i) ? d : w) / 0.8) / 4, Math.round(uv.getY(i)) * Math.round(h / 0.9) / 4);
        color.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      g.translate(x, h / 2 - 0.1, z);
      const zz = z - 2;
      sides[Math.abs(zz) >= Math.abs(x) ? (zz < 0 ? 'back' : 'front') : x < 0 ? 'left' : 'right'].push(g);
    }
    this.towers = new THREE.MeshLambertMaterial({ vertexColors: true, map: windows(false), emissiveMap: windows(true), emissive: '#ffffff', emissiveIntensity: 0 });
    for (const [side, list] of Object.entries(sides)) {
      const mesh = new THREE.Mesh(merge(list), this.towers);
      list.forEach((g) => g.dispose());
      this.scene.add(mesh);
      this.world.walls.push({ mesh, hidden: this.hides[side] });
    }
  }

  traffic(Builder) {
    this.cars = ['taxi', 'sedan', 'hatchback', 'police', 'stationwagon', 'sedan', 'taxi', 'hatchback'].map((kind, i) => {
      const b = new Builder();
      b.model(`city/car_${kind}`, 0, 0.1, 0, 1.55);
      const mesh = b.mesh(this.world.paint);
      mesh.matrixAutoUpdate = true; mesh.castShadow = false;
      this.scene.add(mesh);
      const across = i % 2 === 0, way = i % 4 < 2 ? 1 : -1, road = (i >> 1) % 2;
      const car = { mesh, across, way, road, lane: i < 4 ? road : 1 - road, at: -46 + ((i * 29) % 84), speed: 2.4, top: 2.3 + (i % 3) * 0.35 };
      mesh.rotation.y = across ? (way * Math.PI) / 2 : way > 0 ? 0 : Math.PI;
      return car;
    });
  }

  moveCars(dt, time) {
    const phase = time % 22;
    for (const c of this.cars) {
      const go = c.across ? phase < 8.5 : phase > 11 && phase < 19.5;
      let want = c.top;
      for (const line of c.across ? DOWN : ACROSS) {
        const gap = line * c.way - 2.6 - c.at;
        if (!go && gap > -0.1 && gap < 6) want = Math.min(want, Math.max(0, gap) * 1.1);
      }
      for (const o of this.cars) if (o !== c && o.across === c.across && o.way === c.way && o.lane === c.lane && o.at > c.at) want = Math.min(want, Math.max(0, o.at - c.at - 2) * 1.2);
      c.speed = THREE.MathUtils.damp(c.speed, want, 5, dt);
      c.at += c.speed * dt;
      if (c.at > 52) { c.at = -52; }
      const lane = (c.across ? ACROSS : DOWN)[c.lane] + LANE * (c.across ? c.way : -c.way);
      if (c.across) c.mesh.position.set(c.at * c.way, 0, lane); else c.mesh.position.set(lane, 0, c.at * c.way);
      c.mesh.scale.setScalar(Math.max(0.001, smooth(52 - Math.abs(c.at), 0, 5)));
      c.mesh.position.y = Math.sin(time * 9 + c.at) * 0.004 * c.speed;
    }
  }

  // Passers-by on the far pavements: three instanced shapes, about as cheap as one tree.
  walkers(Builder, merge) {
    const routes = [[ACROSS[0] + 1.45, true, 40], [ACROSS[0] - 1.45, true, 40], [ACROSS[1] + 1.45, true, 40], [DOWN[0] - 1.45, false, 30], [DOWN[1] + 1.45, false, 30]];
    const n = CROWD, random = randomFrom(31), shape = (parts) => { const b = new Builder(); parts(b); const g = merge(b.parts); b.parts.forEach((x) => x.dispose()); return g; };
    const make = (g) => this.add(new THREE.InstancedMesh(g, this.world.paint, n));
    this.walkBody = make(shape((b) => { b.cyl('#ffffff', 0.13, 0.3, 0, 0.2, 0, 9, 0.075); for (const k of [-1, 1]) b.cyl('#ffffff', 0.028, 0.2, k * 0.115, 0.27, 0, 6); }));
    this.walkHead = make(shape((b) => { b.ball('#ffdcc4', 0.17, 0, 0.63, 0.01, 2); for (const k of [-1, 1]) { b.cyl('#4a4452', 0.035, 0.2, k * 0.055, 0, 0, 7); b.box('#3a3240', 0.026, 0.05, 0.01, k * 0.06, 0.6, 0.165); } }));
    this.walkHair = make(shape((b) => {
      const g = new THREE.SphereGeometry(0.195, 12, 8, 0, Math.PI * 2, 0, 1.75); g.rotateX(-0.42);
      b.add(g, '#ffffff', 0, 0.655, -0.012); b.cyl('#ffffff', 0.1, 0.26, 0, 0.38, -0.13, 8, 0.14);
    }));
    const c = new THREE.Color();
    this.walk = Array.from({ length: n }, (_, i) => {
      const [line, across, reach] = routes[i % routes.length];
      this.walkBody.setColorAt(i, c.set(['#4f7cac', '#e2725b', '#f2c14e', '#7fb8a4', '#8a6fb0', '#f4f1ea', '#d0607e', '#3f4a63'][Math.floor(random() * 8)]));
      this.walkHair.setColorAt(i, c.set(['#4a3b36', '#2e2c38', '#c9a26b', '#e6e1ea', '#d98aa5', '#7a93c4', '#8c5a3c'][Math.floor(random() * 7)]));
      return { line: line + (random() - 0.5) * 0.35, across, reach, at: (random() * 2 - 1) * reach, way: random() < 0.5 ? 1 : -1, speed: 0.5 + random() * 0.35, size: 1 + random() * 0.16 };
    });
  }

  moveWalkers(dt, time) {
    if (this.race) {
      for (let i = 0; i < CROWD; i++) {
        // Thickest around the finish line
        const s = i < 34 ? ((i >> 1) - 8) * 0.52 : 9 + ((i - 34) / 50) * (LAP - 18), side = i % 2 && i < 34 ? -1 : 1, q = at(s, side * (1.5 + (i % 3) * 0.12)), jump = Math.abs(Math.sin(time * (5 + (i % 4)) + i)) * 0.13;
        for (const mesh of [this.walkBody, this.walkHead, this.walkHair]) place(mesh, i, q.x, jump, q.z, q.h + (side * Math.PI) / 2, this.walk[i].size, this.walk[i].size, this.walk[i].size, 0, Math.sin(time * 4 + i) * 0.07);
      }
      for (const mesh of [this.walkBody, this.walkHead, this.walkHair]) mesh.instanceMatrix.needsUpdate = true;
      return;
    }
    const phase = time % 22;
    this.walk.slice(0, STROLLERS).forEach((w, i) => {
      // They wait at the kerb while traffic crosses their path.
      const go = w.across ? phase < 7 : phase > 11 && phase < 18, along = w.at * w.way;
      const wait = !go && (w.across ? DOWN : ACROSS).some((r) => { const gap = r * w.way - 1.4 - along; return gap > 0 && gap < 0.35; });
      if (!wait) w.at += w.way * w.speed * dt * ((w.across ? DOWN : ACROSS).some((r) => Math.abs(w.at - r) < 1.4) ? 1.7 : 1);
      if (Math.abs(w.at) > w.reach) w.at = -w.way * w.reach;
      const step = wait ? 0 : time * 9 * w.speed + i, y = Math.abs(Math.sin(step)) * 0.035, k = w.size * smooth(w.reach - Math.abs(w.at), 0, 1.5) || 0.001;
      const x = w.across ? w.at : w.line, z = w.across ? w.line : w.at, ry = w.across ? (w.way * Math.PI) / 2 : w.way > 0 ? 0 : Math.PI;
      for (const mesh of [this.walkBody, this.walkHead, this.walkHair]) place(mesh, i, x, y, z, ry, k, k, k, 0, Math.sin(step) * 0.05);
    });
    for (const mesh of [this.walkBody, this.walkHead, this.walkHair]) mesh.instanceMatrix.needsUpdate = true;
  }

  // Gulls, pigeons and butterflies share one flapping pair of wings.
  air(Builder) {
    const b = new Builder(), sky = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }), random = randomFrom(8);
    for (let i = 0; i < 11; i++) { const a = i * 0.57 + random() * 0.3, r = 38 + random() * 14; b.model(random() < 0.6 ? 'land/cloud_big' : 'land/cloud_small', Math.sin(a) * r, 13 + random() * 9, Math.cos(a) * r, 2.2 + random() * 1.6, a); }
    this.clouds = b.mesh(sky); this.clouds.castShadow = this.clouds.receiveShadow = false; this.clouds.matrixAutoUpdate = true;
    this.add(this.clouds);

    const balloon = new Builder(), stripes = ['#e2584d', '#fff3dc', '#f2b63c', '#fff3dc'];
    for (let i = 0; i < 12; i++) balloon.add(new THREE.SphereGeometry(1.5, 2, 9, (i * Math.PI) / 6, Math.PI / 6, 0, 2.55), stripes[i % 4], 0, 2.5, 0);
    balloon.box('#8d6644', 0.5, 0.4, 0.5, 0, 0, 0);
    for (const x of [-0.22, 0.22]) for (const z of [-0.22, 0.22]) balloon.box('#6b4a34', 0.025, 0.95, 0.025, x, 0.38, z);
    this.balloon = balloon.mesh(this.world.paint); this.balloon.castShadow = this.balloon.receiveShadow = false; this.balloon.matrixAutoUpdate = true;
    this.add(this.balloon);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.12, 0, 0, -0.1, 0.42, 0.2, -0.06, 0, 0, 0.12, -0.42, 0.2, -0.06, 0, 0, -0.1], 3));
    this.flap = 9 + 7 + 5;
    this.wings = this.add(new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), this.flap));
    const body = new Builder();
    body.ball('#ffffff', 0.06, 0, 0.07, 0, 1); body.ball('#c9cede', 0.036, 0, 0.145, 0.055, 1); body.box('#e8a04a', 0.015, 0.012, 0.03, 0, 0.138, 0.09); body.box('#9aa3b5', 0.05, 0.015, 0.09, 0, 0.07, -0.085);
    this.pigeonBody = body.mesh(this.world.paint.clone());
    const c = new THREE.Color();
    this.pigeons = Array.from({ length: 7 }, (_, i) => ({ x: -2 + random() * 4, z: 1.6 + random() * 1.2, face: random() * 6, up: 0, i, away: 0, next: random() * 3 }));
    this.birds = this.add(new THREE.InstancedMesh(this.pigeonBody.geometry, this.pigeonBody.material, 7));
    for (let i = 0; i < this.flap; i++) this.wings.setColorAt(i, c.set(i < 9 ? '#ffffff' : i < 16 ? '#b5bccd' : ['#ffb3d1', '#fff07a', '#b9a4ff', '#ffffff', '#ffcf6b'][i - 16]));
    for (let i = 0; i < 7; i++) this.birds.setColorAt(i, c.set(['#aab2c6', '#d8dce8', '#8f98b0'][i % 3]));
  }

  moveAir(dt, time, people) {
    this.clouds.rotation.y = time * 0.004;
    const a = time * 0.018 + 2.6;
    this.balloon.position.set(Math.sin(a) * 21, 10 + Math.sin(time * 0.3) * 0.5, Math.cos(a) * 21 + 2); this.balloon.rotation.y = time * 0.05;
    for (let i = 0; i < 9; i++) {
      const flock = i < 5 ? 0 : 1, t = time * (flock ? -0.13 : 0.16) - i * 0.055 * (flock ? -1 : 1), r = flock ? 13 : 17, lag = i * 0.7;
      place(this.wings, i, Math.sin(t) * r + (i % 2) * 0.8, 7.5 + flock * 2 + Math.sin(time * 0.7 + lag) * 0.4, Math.cos(t) * r * 0.8, t + (flock ? -1 : 1) * Math.PI / 2, 1.1, 1.1 * Math.sin(time * 7 + lag) * (Math.sin(time * 0.6 + lag) > 0.1 ? 1 : 0.35));
    }
    for (const b of this.pigeons) {
      b.next -= dt;
      if (b.up <= 0) {
        if (people.some((o) => Math.hypot(o.group.position.x - b.x, o.group.position.z - b.z) < 0.6)) this.scatter(b);
        else if (b.next < 0) { b.face += (Math.random() - 0.5) * 2.4; b.next = 0.5 + Math.random() * 2; const nx = b.x + Math.sin(b.face) * 0.16, nz = b.z + Math.cos(b.face) * 0.16; if (!this.world.blocked[this.world.cell(nx, nz)] && Math.hypot(nx, nz) < 3.2) { b.x = nx; b.z = nz; } }
      } else {
        b.up -= dt / 7;
        if (b.up <= 0) { b.x = b.tx; b.z = b.tz; b.next = 1; }
      }
      const f = b.up > 0 ? 1 - b.up : 0, high = Math.sin(f * Math.PI) ** 0.7 * 4.6, turnRound = f * Math.PI * 2 + b.i;
      const wide = Math.sin(f * Math.PI) * 4, x = b.up > 0 ? THREE.MathUtils.lerp(b.x, b.tx, f) + Math.sin(turnRound) * wide : b.x, z = b.up > 0 ? THREE.MathUtils.lerp(b.z, b.tz, f) + Math.cos(turnRound) * wide : b.z;
      const face = b.up > 0 ? turnRound + Math.PI / 2 : b.face, peck = b.up <= 0 && Math.sin(time * 1.3 + b.i * 2) > 0.5 ? Math.abs(Math.sin(time * 7)) * 0.6 : 0;
      place(this.birds, b.i, x, high, z, face, 1, 1, 1, peck);
      if (b.up > 0) place(this.wings, 9 + b.i, x, high + 0.08, z, face, 0.5, 0.6 * Math.sin(time * 26 + b.i)); else this.wings.setMatrixAt(9 + b.i, hide);
    }
    for (let i = 0; i < 5; i++) {
      const t = time * 0.5 + i * 1.9;
      place(this.wings, 16 + i, 5.2 + Math.sin(t) * 1.3 + Math.sin(t * 2.7) * 0.2, 0.5 + Math.sin(t * 3.1) * 0.16, 1.6 + Math.cos(t * 0.8) * 0.7, t * 1.6, 0.14, 0.2 * Math.sin(time * 15 + i));
    }
    this.wings.instanceMatrix.needsUpdate = this.birds.instanceMatrix.needsUpdate = true;
  }
  scatter(b) { b.up = 1; do { b.tx = (Math.random() * 2 - 1) * 2.4; b.tz = 1.4 + Math.random() * 1.3; } while (this.world.blocked[this.world.cell(b.tx, b.tz)]); }

  setTime(glow) { this.towers.emissiveIntensity = glow * 0.95; }
  update(dt, time, people) { if (!this.race) this.moveCars(dt, time); this.moveWalkers(dt, time); this.moveAir(dt, time, people); }
}
