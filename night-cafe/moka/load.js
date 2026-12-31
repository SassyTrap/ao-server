// Reads data.js (made by prep.mjs) into one geometry per working part, in the sculpt's own units.
import * as T from '../vendor/three.module.min.js';
let once; export const loadMoka = () => once ||= (async () => {
  const text = (await import('./data.js')).default, B = Uint8Array.from(atob(text), c => c.charCodeAt(0)).buffer, hl = new Uint32Array(B, 0, 1)[0], M = JSON.parse(new TextDecoder().decode(new Uint8Array(B, 4, hl))), o = 4 + hl, out = {};
  for (const p of M.parts) { const g = new T.BufferGeometry(), P = new Int16Array(B, o + p.p, p.k * 4), N = new Int8Array(B, o + p.m, p.k * 4), c = new Uint16Array(B, o + p.c, p.k * 2), pos = new Float32Array(p.k * 3), nor = new Float32Array(p.k * 3), col = new Float32Array(p.k * 3), uv = new Float32Array(p.k * 2);
    for (let i = 0; i < p.k; i++) { const a = .45 + .55 * Math.min(1, N[i * 4 + 3] / 127 * 1.15); for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] / 32767; nor[i * 3 + k] = N[i * 4 + k] / 127; col[i * 3 + k] = a; } uv[i * 2] = c[i * 2] / 65535; uv[i * 2 + 1] = c[i * 2 + 1] / 65535; }
    for (const [n, d] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(n, new T.BufferAttribute(d, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(new T.BufferAttribute(p.k > 65535 ? new Uint32Array(B, o + p.x, p.i) : new Uint16Array(B, o + p.x, p.i), 1)); g.computeBoundingSphere(); out[p.n] = g; }
  const map = out.map = await new T.TextureLoader().loadAsync('moka/moka.jpg'); map.flipY = false; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return out;
})();
// The machinery inside him (works.js, made by works.mjs): one group per moving piece, one mesh per material.
export async function loadWorks(mats) {
  const B = Uint8Array.from(atob((await import('./works.js')).default), c => c.charCodeAt(0)).buffer, hl = new Uint32Array(B, 0, 1)[0], L = JSON.parse(new TextDecoder().decode(new Uint8Array(B, 4, hl))), o = 4 + hl, out = {};
  for (const p of L) { const P = new Int16Array(B, o + p.p, p.k * 4), N = new Int8Array(B, o + p.m, p.k * 4), pos = new Float32Array(p.k * 3), nor = new Float32Array(p.k * 3), col = new Float32Array(p.k * 3); for (let i = 0; i < p.k; i++) { const a = Math.min(1, N[i * 4 + 3] / 127 * 1.25) ** 1.35; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] / 32767 * .25; nor[i * 3 + k] = N[i * 4 + k] / 127; col[i * 3 + k] = a; } }
    const g = new T.BufferGeometry(); for (const [n, d] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(n, new T.BufferAttribute(d, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(B, o + p.x, p.i), 1)); const m = new T.Mesh(g, mats[p.t]); m.castShadow = m.receiveShadow = true; const q = out[p.n] ||= new T.Group(); q.position.set(...p.at); q.home = q.position.clone(); q.add(m); }
  return out;
}
