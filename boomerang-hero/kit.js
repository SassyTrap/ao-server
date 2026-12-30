// Small modelling kit: colour shapes, bake them into one mesh, add an ink outline.
import * as T from './vendor/three.module.min.js';
export const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
export const S = (r, w = 20, h = 14) => new T.SphereGeometry(r, w, h), C = (a, b, h, s = 20) => new T.CylinderGeometry(a, b, h, s), K = (r, h) => new T.CapsuleGeometry(r, h, 5, 14), R = (r, t, a = 2 * PI) => new T.TorusGeometry(r, t, 8, 28, a);
export const L = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 22);
export function B(w, h, d, b = .02) { // bevelled box
  const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(d - 2 * b, .001), bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -d / 2 + b); return g;
}
const ramp = new T.DataTexture(new Uint8Array([105, 175, 255, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
export const toon = o => new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...o });
export const TOON = toon();
const ink = new T.MeshBasicMaterial({ color: '#17212f', side: T.BackSide });
ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 sn;').replace('#include <project_vertex>', '#include <project_vertex>\nvec3 on=normalize(normalMatrix*sn);gl_Position.xy+=on.xy*projectionMatrix[1][1]*.0032*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*min(gl_Position.w,9.);'); };

export class Part {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, col, pos = [0, 0, 0], rot = [0, 0, 0], sc = 1) {
    g = g.index ? g.toNonIndexed() : g; const m = new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(sc) ? V(...sc) : V(sc, sc, sc)); g.applyMatrix4(m);
    const c = new T.Color(col), P = g.attributes.position.array, N = g.attributes.normal.array, flip = m.determinant() < 0;
    for (let i = 0; i < P.length; i += 9) for (const k of flip ? [0, 6, 3] : [0, 3, 6]) { this.p.push(P[i + k], P[i + k + 1], P[i + k + 2]); this.n.push(N[i + k], N[i + k + 1], N[i + k + 2]); this.c.push(c.r, c.g, c.b); }
    return this;
  }
  geometry(smooth) {
    const g = new T.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3));
    if (smooth) { const m = new Map(), key = i => `${Math.round(this.p[i] * 500)},${Math.round(this.p[i + 1] * 500)},${Math.round(this.p[i + 2] * 500)}`, o = [];
      for (let i = 0; i < this.p.length; i += 3) { const k = key(i), a = m.get(k) || [0, 0, 0]; for (let j = 0; j < 3; j++) a[j] += this.n[i + j]; m.set(k, a); }
      for (let i = 0; i < this.p.length; i += 3) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; o.push(a[0] / l, a[1] / l, a[2] / l); } g.setAttribute('sn', new T.Float32BufferAttribute(o, 3)); }
    return g;
  }
  mesh(mat = TOON) { return inked(this.geometry(true), mat); }
}
export function inked(g, mat = TOON) { const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.add(new T.Mesh(g, ink)); return m; }
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
