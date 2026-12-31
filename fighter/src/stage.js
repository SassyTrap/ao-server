// Mushroom glade at sunset. Everything here is scenery; nothing affects movement.
import * as THREE from 'three';
import { ball, mesh, toon } from './toon.js';

function seeded(n) { return () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646; }

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createStage(scene) {
  const rnd = seeded(77);
  const between = (a, b) => a + rnd() * (b - a);
  const put = (m, x, y, z, parent = scene) => { m.position.set(x, y, z); parent.add(m); return m; };
  const still = (m) => { m.traverse((o) => { o.castShadow = false; }); return m; };

  const sky = canvasTexture(1024, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#d9527a'); s.addColorStop(0.4, '#f98a5c'); s.addColorStop(0.72, '#ffc766'); s.addColorStop(1, '#fff0b0');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(640, 300, 62, 0, 7); g.fill();
    g.fillStyle = '#ffffff30'; g.beginPath(); g.arc(640, 300, 92, 0, 7); g.fill();
    for (let i = 0; i < 9; i++) {
      const x = between(0, w), y = between(70, 270), n = between(50, 120);
      g.fillStyle = '#ffd9a870';
      for (let j = 0; j < 4; j++) { g.beginPath(); g.ellipse(x + (j - 1.5) * n * 0.55, y + (j % 2) * 7, n * 0.5, n * 0.13, 0, 0, 7); g.fill(); }
    }
  });
  const backdrop = put(new THREE.Mesh(new THREE.PlaneGeometry(90, 45), new THREE.MeshBasicMaterial({ map: sky, fog: false })), 0, 13, -34);

  const hills = (color, z, base, amp, seed) => {
    const s = new THREE.Shape();
    s.moveTo(-45, -6);
    for (let x = -45; x <= 45; x++) s.lineTo(x, base + Math.sin(x * 0.21 + seed) * amp + Math.sin(x * 0.53 + seed * 2) * amp * 0.4);
    s.lineTo(45, -6);
    put(new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, fog: false })), 0, 0, z);
  };
  hills(0xe5735f, -30, 4.2, 1.3, 1);
  hills(0xb0506b, -25, 2.7, 0.9, 4);
  hills(0x743f6c, -19, 1.5, 0.6, 2);

  // Fighting floor: packed clay with a painted ring line, grass behind it.
  const clay = canvasTexture(2048, 512, (g, w, h) => {
    g.fillStyle = '#e39a5b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = rnd() < 0.5 ? '#d1834a80' : '#f2b37680';
      g.beginPath(); g.ellipse(rnd() * w, rnd() * h, between(3, 26), between(2, 6), 0, 0, 7); g.fill();
    }
    g.strokeStyle = '#fff0cf'; g.lineWidth = 13; g.globalAlpha = 0.85;
    g.strokeRect(100, 70, w - 200, h - 140);
    g.beginPath(); g.ellipse(w / 2, h / 2, 170, h / 2 - 70, 0, 0, 7); g.stroke();
  });
  const floor = put(new THREE.Mesh(new THREE.PlaneGeometry(22, 5.4).rotateX(-Math.PI / 2), toon(0xffffff, { map: clay })), 0, 0, 0.2);
  floor.receiveShadow = true;
  const grass = put(new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), toon(0x5f8f4e)), 0, -0.02, 0);
  grass.receiveShadow = true;

  // Boulders edging the ring.
  const rock = toon(0x8a5a78);
  for (let x = -11; x <= 11; x += 0.95) {
    const r = between(0.16, 0.3), m = mesh(new THREE.DodecahedronGeometry(r, 0), rock, 0.018);
    m.rotation.set(rnd() * 3, rnd() * 3, 0);
    put(m, x + between(-0.2, 0.2), r * 0.5, -2.65);
  }

  // Giant mushrooms.
  const stem = toon(0xffe6c2), caps = [0xe8433f, 0xf2a03a, 0xc94a8c].map((c) => toon(c)), spot = toon(0xfff3dc);
  const mushroom = (x, z, h, r, k) => {
    const g = new THREE.Group();
    put(mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.32, h, 12), stem, 0.03), 0, h / 2, 0, g);
    const cap = mesh(new THREE.SphereGeometry(r, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), caps[k], 0.03);
    put(cap, 0, h - 0.05, 0, g);
    put(mesh(new THREE.CylinderGeometry(r, r * 0.55, r * 0.13, 26), stem, 0.03), 0, h - 0.05 - r * 0.06, 0, g);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.95 + k - 0.2, e = 0.35 + (i % 3) * 0.33, q = r * (0.1 + (i % 2) * 0.06);
      put(mesh(ball(q, q, q, 10), spot), Math.sin(e) * Math.cos(a) * r * 0.97, h - 0.05 + Math.cos(e) * r * 0.69, Math.sin(e) * Math.sin(a) * r * 0.97, g);
    }
    g.rotation.z = between(-0.07, 0.07);
    put(still(g), x, 0, z);
  };
  [[-10.5, -7, 4.2, 2.3, 0], [-6.4, -9, 2.7, 1.6, 1], [-3.2, -12, 4.4, 2, 2], [3.6, -11, 3.4, 1.8, 1], [7.4, -7.5, 4.6, 2.4, 0], [11.6, -8.5, 3, 1.8, 2],
    [-13.6, -10, 3.2, 1.9, 2], [-8.2, -5, 0.9, 0.6, 1], [5.4, -5.6, 0.8, 0.55, 2], [9.7, -5, 1.1, 0.7, 1]].forEach((m) => mushroom(...m));

  // A crowd of little burrow folk who came to watch.
  const crowd = [], coats = [0xffc94d, 0x59b8a6, 0xf07f6a, 0xb98be0, 0xf6e0b5].map((c) => toon(c));
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xfffaf0 }), eyeB = new THREE.MeshBasicMaterial({ color: 0x2b1230 });
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group(), r = between(0.24, 0.38), coat = coats[i % 5];
    put(mesh(ball(r, r * 1.25, r, 14), coat, 0.018), 0, r, 0, g);
    for (const s of [1, -1]) {
      put(mesh(ball(r * 0.25, r * 0.3, 0.05, 10), eyeW), s * r * 0.34, r * 1.4, r * 0.84, g);
      put(mesh(ball(r * 0.11, r * 0.15, 0.04, 8), eyeB), s * r * 0.32, r * 1.38, r * 0.98, g);
      const nub = mesh(i % 2 ? new THREE.ConeGeometry(r * 0.2, r * 0.7, 8) : ball(r * 0.17, r * 0.42, r * 0.17, 10), coat, 0.015);
      nub.rotation.z = -s * 0.35;
      put(nub, s * r * 0.5, r * 2.25, 0, g);
    }
    const x = -11 + i * 0.88 + between(-0.2, 0.2);
    put(still(g), x, 0, i % 2 ? -3.5 : -4.2);
    g.rotation.y = -x * 0.05;
    crowd.push({ g, phase: rnd() * 6.3, rate: between(4, 7) });
  }

  // Bunting between two crooked poles.
  const wood = toon(0x7a4636), flags = [0xf2543d, 0xffcf3f, 0x59c2a8].map((c) => toon(c, { side: THREE.DoubleSide }));
  const pennants = [];
  for (const x of [-9, -3, 3, 9]) put(still(mesh(new THREE.CylinderGeometry(0.07, 0.1, 4, 8), wood, 0.02)), x, 2, -3);
  for (const x0 of [-9, -3, 3]) {
    const y = (u) => 3.85 - Math.sin(u * Math.PI) * 0.6;
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(x0 + (i / 8) * 6, y(i / 8), -3)));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(line, 24, 0.018, 5), wood));
    for (let i = 1; i < 11; i++) {
      const s = new THREE.Shape([new THREE.Vector2(-0.17, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0, -0.4)]);
      pennants.push(put(new THREE.Mesh(new THREE.ShapeGeometry(s), flags[i % 3]), x0 + (i / 11) * 6, y(i / 11), -2.98));
    }
  }

  // Drifting spores catch the light.
  const N = 70, pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) pts.set([between(-11, 11), between(0, 5), between(-6, 1.5)], i * 3);
  const spores = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)),
    new THREE.PointsMaterial({ color: 0xfff2b8, size: 0.05, transparent: true, opacity: 0.85 }));
  spores.frustumCulled = false;
  scene.add(spores);

  scene.add(new THREE.HemisphereLight(0xffe6d0, 0xa86a80, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.position.set(3, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 6, bottom: -4, near: 1, far: 22 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  return {
    update(t, cameraX) {
      backdrop.position.x = cameraX * 0.75;
      for (const c of crowd) c.g.position.y = Math.max(0, Math.sin(t * c.rate + c.phase)) * 0.1;
      pennants.forEach((p, i) => { p.rotation.x = Math.sin(t * 2.4 + i * 0.6) * 0.25; });
      for (let i = 0; i < N; i++) {
        pts[i * 3 + 1] = (pts[i * 3 + 1] + 0.003) % 5;
        pts[i * 3] += Math.sin(t * 0.6 + i) * 0.0015;
      }
      spores.geometry.attributes.position.needsUpdate = true;
    },
  };
}
