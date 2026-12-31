import * as THREE from 'three';

// The street circuit: one lap of the road around town. Places on it are given as
// s (distance from the start line) and lat (sideways, + is the outside of the loop).
const X = 14.8, NEAR = 13, FAR = -8.3, R = 1.7, START = -1, ARC = (Math.PI / 2) * R;
const across = X * 2 - R * 2, down = NEAR - FAR - R * 2;
export const LAP = 2 * across + 2 * down + 4 * ARC;
const PARTS = [
  { size: X - R - START, x: START, z: NEAR, h: Math.PI / 2 }, { size: ARC, x: X - R, z: NEAR - R, h: Math.PI / 2, bend: true },
  { size: down, x: X, z: NEAR - R, h: Math.PI }, { size: ARC, x: X - R, z: FAR + R, h: Math.PI, bend: true },
  { size: across, x: X - R, z: FAR, h: Math.PI * 1.5 }, { size: ARC, x: R - X, z: FAR + R, h: Math.PI * 1.5, bend: true },
  { size: down, x: -X, z: FAR + R, h: Math.PI * 2 }, { size: ARC, x: R - X, z: NEAR - R, h: Math.PI * 2, bend: true },
  { size: START + X - R, x: R - X, z: NEAR, h: Math.PI * 2.5 },
];
export function at(s, lat = 0) {
  let left = ((s % LAP) + LAP) % LAP, i = 0;
  while (i < PARTS.length - 1 && left > PARTS[i].size) left -= PARTS[i++].size;
  const p = PARTS[i], h = p.bend ? p.h + left / R : p.h, out = lat + (p.bend ? R : 0), go = p.bend ? 0 : left;
  return { x: p.x + Math.sin(h) * go - Math.cos(h) * out, z: p.z + Math.cos(h) * go + Math.sin(h) * out, h };
}

function ribbon(from, to, a, b, y, step = 0.4) { // a strip of road between two sideways positions
  const v = [], n = Math.max(1, Math.ceil((to - from) / step)), put = (s, lat) => { const p = at(s, lat); v.push(p.x, y, p.z); };
  for (let i = 0; i < n; i++) {
    const s = from + ((to - from) * i) / n, e = from + ((to - from) * (i + 1)) / n;
    put(s, a); put(s, b); put(e, a); put(e, a); put(s, b); put(e, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}

export function buildTrack(world, Builder, sign) {
  const b = new Builder(), group = new THREE.Group();
  b.add(ribbon(0, LAP, -1.08, 1.08, 0.02), '#565e6e');
  for (const k of [-1, 1]) for (let i = 0, n = 124; i < n; i++) b.add(ribbon((i * LAP) / n, ((i + 1) * LAP) / n, k * 1.13 - 0.06, k * 1.13 + 0.06, 0.03), i % 2 ? '#ffffff' : '#e2483d');
  for (const lat of [-0.54, 0, 0.54]) for (let s = 0.8; s < LAP - 0.6; s += 1.5) b.add(ribbon(s, s + 0.6, lat - 0.015, lat + 0.015, 0.024), '#aab2c2');
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) b.add(ribbon(r * 0.18 - 0.27, r * 0.18 - 0.09, -1.08 + c * 0.27, -0.81 + c * 0.27, 0.027), (r + c) % 2 ? '#ffffff' : '#20242f');
  // Chevrons on the way into each bend
  for (const s of [X - R - START, X - R - START + ARC + down, X - R - START + 2 * ARC + down + across, X - R - START + 3 * ARC + 2 * down + across]) for (let i = 0; i < 5; i++) {
    const p = at(s + 0.2 + i * 0.52, 1.24); b.box(i % 2 ? '#ffffff' : '#e2483d', 0.34, 0.3, 0.05, p.x, 0, p.z, p.h + Math.PI / 2);
  }
  // Start and finish arch
  const a = at(0);
  for (const k of [-1, 1]) { b.box('#e2483d', 0.12, 2.3, 0.12, a.x, 0, a.z + k * 1.28); b.box('#ffffff', 0.16, 0.12, 0.16, a.x, 0.9, a.z + k * 1.28); }
  b.box('#20242f', 0.14, 0.46, 2.7, a.x, 2.1, a.z);
  const mesh = b.mesh(world.paint); mesh.castShadow = false; group.add(mesh);
  for (const k of [-1, 1]) { const name = sign('FINISH', 2.3, 0.4, '#20242f', '#ffd34d'); name.position.set(a.x + k * 0.08, 2.33, a.z); name.rotation.y = (k * Math.PI) / 2; group.add(name); }
  group.visible = false; world.scene.add(group);
  return group;
}
