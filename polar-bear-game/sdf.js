// Signed-distance sculpting: describe a shape as a distance function, get a smooth mesh back.
import * as T from './vendor/three.module.min.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  x -= cx; y -= cy; z -= cz;
  const a = Math.hypot(x / rx, y / ry, z / rz), b = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return b < 1e-6 ? -Math.min(rx, ry, rz) : a * (a - 1) / b;
};
export const cap = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => {
  const vx = bx - ax, vy = by - ay, vz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  const h = clamp((px * vx + py * vy + pz * vz) / (vx * vx + vy * vy + vz * vz));
  return Math.hypot(px - vx * h, py - vy * h, pz - vz * h) - mix(r1, r2, h);
};
export const box = (x, y, z, cx, cy, cz, hx, hy, hz) => {
  const a = Math.abs(x - cx) - hx, b = Math.abs(y - cy) - hy, c = Math.abs(z - cz) - hz;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0);
};
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

// Naive surface nets. paint(x,y,z,nx,ny,nz) returns {c:[r,g,b], fur:0..1, met:0..1}.
export function sculpt(f, lo, hi, cell, paint) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), at = new Int32Array(nx * ny * nz).fill(-1);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++)
    v[q] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) if (v[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))] < 0) mask |= 1 << c;
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) {
      if (a & b) continue;
      const c = a | b; if ((mask >> a & 1) === (mask >> c & 1)) continue;
      const va = v[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], vc = v[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))];
      const t = va / (va - vc);
      sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); m++;
    }
    at[id(i, j, k)] = P.length / 3;
    P.push(lo[0] + (i + sx / m) * cell, lo[1] + (j + sy / m) * cell, lo[2] + (k + sz / m) * cell);
  }
  const quad = (a, b, c, d, flip) => flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[id(i, j, k)] < 0;
    if (s !== v[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s);
    if (s !== v[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s);
    if (s !== v[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s);
  }
  const c = P.length, N = new Float32Array(c), C = new Float32Array(c), F = new Float32Array(c / 3), M = new Float32Array(c / 3), e = cell * .5;
  for (let q = 0; q < c; q += 3) {
    const x = P[q], y = P[q + 1], z = P[q + 2];
    let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l;
    let ao = 0;
    for (let s = 1; s < 5; s++) { const h = s * .028; ao += (h - f(x + a * h, y + b * h, z + d * h)) / h / s; }
    ao = clamp(1 - ao * .55, .12, 1);
    const p = paint(x, y, z, a, b, d);
    N[q] = a; N[q + 1] = b; N[q + 2] = d;
    C[q] = p.c[0] * ao; C[q + 1] = p.c[1] * ao; C[q + 2] = p.c[2] * ao; F[q / 3] = p.fur; M[q / 3] = p.met || 0;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new T.BufferAttribute(N, 3));
  g.setAttribute('color', new T.BufferAttribute(C, 3));
  g.setAttribute('aFur', new T.BufferAttribute(F, 1));
  g.setAttribute('aMet', new T.BufferAttribute(M, 1));
  g.setIndex(I);
  return g;
}

// Tiling strand map: R is strand height, G is slow mottling for dirt and clumps.
function strands() {
  const s = 256, d = new Uint8Array(s * s * 4), h = new Float32Array(s * s);
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * s, y = rnd() * s, top = .45 + rnd() * .55, r = 2.4 + rnd() * 1.4;
    for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) {
      const X = Math.floor(x) + a, Y = Math.floor(y) + b, D = Math.hypot(X + .5 - x, Y + .5 - y) / r;
      if (D < 1) { const q = (X & 255) + (Y & 255) * s; h[q] = Math.max(h[q], top * (1 - D * D)); }
    }
  }
  const w = 2 * Math.PI / s;
  for (let q = 0; q < s * s; q++) {
    const x = q % s * w, y = (q / s | 0) * w;
    const g = Math.sin(x * 2 + Math.sin(y * 3) * 1.4) + Math.sin(y * 2 + Math.cos(x * 3) * 1.7) + Math.sin(x * 5 + y * 4) * .5;
    d[q * 4] = h[q] * 255; d[q * 4 + 1] = 128 + g * 48; d[q * 4 + 3] = 255;
  }
  const t = new T.DataTexture(d, s, s); t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
const uni = { uShells: { value: 18 }, uTex: { value: null } }, shells = [];

const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: .5 });
skin.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMet;varying float vMet;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMet=aMet;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMet;')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.42,vMet);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMet*.75;');
};

function furMaterial(len) {
  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => 'fur';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni, { uLen: { value: len } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute float aFur;uniform float uLen,uShells;varying float vH,vFur;varying vec3 vP,vO;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vH=1.-float(gl_InstanceID)/uShells;vFur=aFur;vP=position;vO=objectNormal;
      vec3 comb=vec3(0.,-.75,.12);comb-=objectNormal*dot(comb,objectNormal);
      transformed+=(objectNormal*vH*(1.-.25*vH)+comb*vH*vH)*uLen*aFur;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uTex;varying float vH,vFur;varying vec3 vP,vO;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(vFur<.06)discard;
      vec3 an=abs(vO);vec2 fuv=an.z>an.x&&an.z>an.y?vP.xy:an.x>an.y?vP.zy:vP.xz;
      float st=texture2D(uTex,fuv*6.5,-.8).r,mo=texture2D(uTex,fuv*1.3).g;
      if(st<vH*(.72+.5*(mo-.5)))discard;
      diffuseColor.rgb*=mix(.42,1.12,vH)*mix(vec3(1.,.95,.86),vec3(1.),smoothstep(.2,.6,mo));`);
  };
  return m;
}

// Skin at full detail plus a lighter copy for the fur layers, minus bald faces and the back the player never sees.
export function pelt(f, lo, hi, cell, paint, coarse) {
  const g = sculpt(f, lo, hi, cell, paint), s = sculpt(f, lo, hi, coarse, paint), i = s.index.array, F = s.attributes.aFur, N = s.attributes.normal, P = s.attributes.position, keep = [];
  const hidden = v => P.getZ(v) < -.08 && N.getZ(v) < -.35;
  for (let q = 0; q < i.length; q += 3) { const t = [i[q], i[q + 1], i[q + 2]]; if (t.some(v => F.getX(v) > .06) && !t.every(hidden)) keep.push(...t); }
  s.setIndex(keep); g.userData.shell = s; return g;
}

// A furry mesh is a solid skin plus one instanced draw of stacked shells.
export function furry(geo, len) {
  uni.uTex.value ||= strands();
  const skinMesh = new T.Mesh(geo, skin); skinMesh.castShadow = skinMesh.receiveShadow = true;
  const f = new T.InstancedMesh(geo.userData.shell || geo, furMaterial(len), 24), I = new T.Matrix4();
  for (let i = 0; i < 24; i++) f.setMatrixAt(i, I);
  f.frustumCulled = false; f.receiveShadow = true; f.raycast = () => {};
  shells.push(f); skinMesh.add(f);
  return skinMesh;
}
export function setShells(n) { uni.uShells.value = n; for (const f of shells) f.count = n; }
