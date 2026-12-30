// The harbour yard: collision boxes, dressing, light. Everything solid is an axis-aligned box.
import * as T from './vendor/three.module.min.js';
import { V, PI, Part, B, C, S, R, L, pix, emblem, WORLD } from './kit.js';
export const boxes = [];
const BRICK = '#c25a3c', BRICK2 = '#a34a34', CREAM = '#cbb58f', CREAM2 = '#e0cfa9', PAVE = '#8f8389', STEEL = '#2f6656', STEEL2 = '#1f4a42', WOOD = '#8a6440', DARK = '#23262e', ROCK = '#8a7a86';

export function ray(o, d, max, pad = 0) { // nearest box hit along a unit direction
  let best = max, n = null;
  for (const b of boxes) {
    let a = -1e9, z = 1e9, ax = 0;
    for (let i = 0; i < 3; i++) { const k = 'xyz'[i], lo = b.lo[k] - pad, hi = b.hi[k] + pad; if (Math.abs(d[k]) < 1e-7) { if (o[k] < lo || o[k] > hi) { a = 1e9; break; } continue; } let t0 = (lo - o[k]) / d[k], t1 = (hi - o[k]) / d[k]; if (t0 > t1) [t0, t1] = [t1, t0]; if (t0 > a) { a = t0; ax = i; } z = Math.min(z, t1); }
    if (a <= z && z > 0 && a < best && a > -.001) { best = Math.max(a, 0); n = V(); n['xyz'[ax]] = -Math.sign(d['xyz'[ax]]); }
  }
  return n && { t: best, n };
}
const over = (b, p, r, h) => p.x + r > b.lo.x && p.x - r < b.hi.x && p.z + r > b.lo.z && p.z - r < b.hi.z && p.y + h > b.lo.y && p.y < b.hi.y;
export function move(b, dt) { // body {p,v,r,h,ground}: slide along walls, climb small steps
  for (const k of ['x', 'z']) {
    b.p[k] += b.v[k] * dt;
    for (const q of boxes) if (over(q, b.p, b.r, b.h - .01) && q.hi.y - b.p.y > .02) {
      const up = q.hi.y - b.p.y; if (up <= .55 && b.ground) { const y = b.p.y; b.p.y = q.hi.y + .001; if (!boxes.some(w => w !== q && over(w, b.p, b.r, b.h - .01))) continue; b.p.y = y; }
      const mid = (q.lo[k] + q.hi[k]) / 2; b.p[k] = b.p[k] < mid ? q.lo[k] - b.r - .001 : q.hi[k] + b.r + .001; b.v[k] = 0; b.bump = true;
    }
  }
  b.p.y += b.v.y * dt; const was = b.ground; b.ground = false;
  for (const q of boxes) if (over(q, b.p, b.r - .02, b.h)) { if (b.v.y <= 0 && b.p.y > q.hi.y - .7) { b.p.y = q.hi.y; b.v.y = 0; b.ground = true; } else if (b.v.y > 0) { b.p.y = q.lo.y - b.h - .001; b.v.y = 0; } }
  if (!b.ground && was && b.v.y <= 0) { const d = floorAt(b.p, b.r); if (b.p.y - d < .5) { b.p.y = d; b.v.y = 0; b.ground = true; } }
}
export function floorAt(p, r = .05) { let y = -99; for (const q of boxes) if (p.x + r > q.lo.x && p.x - r < q.hi.x && p.z + r > q.lo.z && p.z - r < q.hi.z && q.hi.y <= p.y + .1) y = Math.max(y, q.hi.y); return y; }


export function buildWorld(scene) {
  const st = new Part(), out = {};
  // solid(centre x, top y, centre z, size, colour, kind)
  const solid = (x, y, z, w, h, d, col, k = 0, cap) => { boxes.push({ lo: V(x - w / 2, y - h, z - d / 2), hi: V(x + w / 2, y, z + d / 2) }); if (!col) return; st.as(k).add(B(w, h, d, .04), col, [x, y - h / 2, z]); if (cap) st.as(2).add(B(w + .22, .34, d + .22, .04), cap, [x, y - .165, z]); };
  const box = (col, k, w, h, d, pos, rot) => st.as(k).add(B(w, h, d, .03), col, pos, rot);
  const beam = (a, b, t, col = STEEL) => { const p = V(...a), q = V(...b), m = p.clone().add(q).multiplyScalar(.5), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize())); st.as(4).add(B(t, p.distanceTo(q), t, .02), col, m.toArray(), [e.x, e.y, e.z]); };
  const rail = (a, b, h = .95) => { const n = Math.max(1, Math.round(V(...a).distanceTo(V(...b)) / 1.6)), at = (i, y) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n + y, a[2] + (b[2] - a[2]) * i / n]; for (let i = 0; i <= n; i++) beam(at(i, 0), at(i, h + .06), .13); beam(at(0, h), at(n, h), .14); beam(at(0, h * .5), at(n, h * .5), .08); };
  const decal = (tex, x, y, z, w, h, ry = 0, flat = false, o = {}) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new (o.glow ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ map: tex, alphaTest: .5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); flat ? m.rotation.set(-PI / 2, 0, ry) : m.rotation.set(0, ry, 0); m.receiveShadow = !o.glow; m.castShadow = !!o.cloth; scene.add(m); return m; };
  const crate = (x, z, s, y = 0) => { solid(x, y + s, z, s, s, s, WOOD, 3); const e = s / 2, t = s * .11; for (const a of [-e, e]) for (const b of [-e, e]) { box(STEEL, 4, t, s + .04, t, [x + a, y + e, z + b]); box(STEEL, 4, s + .04, t, t, [x, y + e + a, z + b]); box(STEEL, 4, t, t, s + .04, [x + a, y + e + b, z]); } for (const [dx, dz, ry] of [[0, e + .01, 0], [0, -e - .01, 0], [e + .01, 0, PI / 2], [-e - .01, 0, PI / 2]]) for (const q of [-1, 1]) st.as(4).add(B(s * 1.18, t * .8, .05, .01), STEEL, [x + dx, y + e, z + dz], [0, ry, q * PI / 4]); };

  // quay
  solid(0, 0, -10, 44, 5, 50, PAVE, 5); box(CREAM, 2, 44.4, .5, 50.4, [0, -.27, -10]);
  for (const [x, z] of [[-9, -34.5], [9, -34.5], [18, -34.5], [-20, -34.5]]) st.as(4).add(C(.22, .28, .8), DARK, [x, .4, z - .1]).add(C(.34, .3, .2), DARK, [x, .8, z - .1]);
  for (const s of [-1, 1]) { solid(s * 13.5, .55, -34.7, 17, .55, .5, CREAM, 2); rail([s * 5.2, .5, -34.7], [s * 21.8, .5, -34.7], .75); }

  // west hall: brick with an arched passage you can walk into
  const FACE = -18, wing = (z0, z1, h) => { const d = z0 - z1, z = (z0 + z1) / 2; solid(FACE - 4, h, z, 8, h, d, BRICK, 1); box(CREAM, 2, 8.24, 1.5, d + .06, [FACE - 4, .75, z]); box(CREAM, 2, 8.3, .4, d + .1, [FACE - 4, 5.2, z]); box(CREAM2, 2, 8.6, .5, d + .3, [FACE - 4, h, z]); };
  wing(14.4, 2.2, 8); wing(-2.6, -20, 8); solid(FACE - 4, 9.4, -.2, 8.4, 4.9, 4.8, BRICK, 1, CREAM2); solid(-22.6, 5, -.2, 1, 5, 4.8, '#4a4650', 2);
  for (let i = 0; i <= 8; i++) { const a = i / 8 * PI, y = 2.6 + Math.sin(a) * 2.05, z = -.2 + Math.cos(a) * 2.25; box(i % 2 ? CREAM2 : CREAM, 2, .5, .62, .95, [FACE + .02, y, z], [PI / 2 - a, 0, 0]); if (i && i < 8) box(BRICK2, 1, .9, 1.5, .95, [FACE - .5, 2.6 + Math.sin(a) * 3.05, -.2 + Math.cos(a) * 3.2], [PI / 2 - a, 0, 0]); }
  for (const z of [2.2, -2.6]) box(CREAM, 2, .5, 2.8, .7, [FACE + .02, 1.4, z]);
  const lamp = new T.MeshBasicMaterial({ color: '#ffcf6b' }); for (const [y, z] of [[3.6, 1], [3.2, -1.3], [2.1, .2]]) { const m = new T.Mesh(B(.08, .13, 1.1, .02), lamp); m.position.set(-22, y, z); scene.add(m); }
  const wind = (x, y, z, s) => { box(CREAM, 2, .24, 2.1, 1.5, [x, y, z]); box('#27414f', 0, .3, 1.7, 1.1, [x, y, z]); box(STEEL, 4, .36, .12, 1.2, [x, y, z]); box(STEEL, 4, .36, 1.8, .12, [x, y, z]); box(CREAM2, 2, .5, .18, 1.8, [x + s * .08, y - 1.1, z]); };
  for (const z of [11.5, 5, -6, -10, -14, -18]) wind(FACE, 6.6, z, 1); for (const z of [-8, -16]) wind(FACE, 3.2, z, 1);
  for (let z = 14; z > -20; z -= 2.4) { beam([FACE + .1, 7.5, z], [FACE + 1.1, 8.4, z], .18, STEEL); } box(STEEL, 4, 1.5, .22, 34.6, [FACE + .6, 8.5, -2.8]);
  // east hall
  const E = 18.6; solid(E + 4, 7.2, -1, 8, 7.2, 31, BRICK, 1); box(CREAM, 2, 8.24, 1.3, 31.1, [E + 4, .65, -1]); box(CREAM2, 2, 8.6, .5, 31.3, [E + 4, 7.2, -1]); for (const z of [14, 6.6, -1, -8.5, -16]) box(CREAM, 2, .5, 7, 1, [E, 3.5, z]); for (const z of [10.3, 2.8]) wind(E, 4.4, z, -1); for (let z = 13; z > -16; z -= 2.4) box(WOOD, 3, 1, .22, .22, [E - .4, 6.7, z]);
  // south wall behind the start
  solid(0, 6, 15, 44, 6, 1, BRICK, 1); box(CREAM, 2, 44, 1.3, 1.2, [0, .65, 15]); box(CREAM2, 2, 44, .5, 1.5, [0, 6, 15]); box(DARK, 3, 3.6, 3.6, .3, [0, 1.8, 14.45]); box(CREAM, 2, 4.6, .6, .5, [0, 3.8, 14.4]); for (const s of [-1, 1]) box(CREAM, 2, .6, 3.8, .5, [s * 2, 1.9, 14.4]);

  // lane walls and cover
  for (const [x, d] of [[-7.2, 13], [7.2, 11]]) { solid(x, 2.6, -5, .7, 2.6, d, BRICK, 1, CREAM2); for (const s of [-1, 1]) { solid(x, 3, -5 + s * d / 2, 1.05, 3, 1.05, CREAM, 2); st.as(2).add(B(1.3, .25, 1.3, .03), CREAM2, [x, 3.05, -5 + s * d / 2]); } }
  crate(-.75, -15.4, 1.45); crate(.8, -15.3, 1.45); crate(-3.8, 1, 1.35); crate(3.8, 1, 1.35); crate(16.6, 6.6, 1.5); crate(16.8, 8.2, 1.1); crate(-16.6, -17.4, 1.5); crate(-16.4, -19, 1.2); crate(7.4, -30.6, 1.3);
  // bastion 02: only a boost gets you up here
  solid(-14, 4.6, -26, 7, 4.6, 7, BRICK, 1); box(CREAM2, 2, 7.5, .55, 7.5, [-14, 4.32, -26]); box(CREAM, 2, 7.3, .7, 7.3, [-14, .35, -26]); for (const s of [-1, 1]) for (const q of [-1, 1]) st.as(1).add(C(.7, .8, 4.3, 8), BRICK2, [-14 + s * 3.4, 2.15, -26 + q * 3.4]);
  // staircase to the hover ledge
  for (let i = 0; i < 8; i++) solid(13, .5 * (i + 1), -16.2 - i * 1.05, 5.4, .5 * (i + 1), 1.1, '#7d737c', 2);
  solid(13, 4.4, -28.4, 7.4, 4.4, 9, BRICK, 1); box(CREAM2, 2, 7.8, .5, 9.4, [13, 4.14, -28.4]); for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) box(CREAM, 2, .5, .5 * (i + 1) + .3, 1.08, [13 + s * 2.95, (.5 * (i + 1) + .3) / 2, -16.2 - i * 1.05]); rail([13 + s * 2.95, .7, -15.8], [13 + s * 2.95, 4.3, -23.6], .9); rail([13 + s * 3.5, 4.4, -24.2], [13 + s * 3.5, 4.4, -32.6], .9); }

  // steel footbridge
  for (const s of [-1, 1]) { solid(s * 6.2, 3, -33.4, 1.9, 3, 1.9, CREAM, 2, CREAM2); for (const a of [-.55, .55]) for (const b of [-.55, .55]) beam([s * 6.2 + a, 3, -33.4 + b], [s * 6.2 + a, 9.6, -33.4 + b], .24); boxes.push({ lo: V(s * 6.2 - .7, 3, -34.1), hi: V(s * 6.2 + .7, 9, -32.7) }); box(CREAM2, 2, 2, .3, 2, [s * 6.2, 9.7, -33.4]); }
  boxes.push({ lo: V(-8, 6.3, -34.3), hi: V(8, 8.9, -32.5) });
  for (const z of [-34.2, -32.6]) { for (const y of [6.4, 8.6]) beam([-9, y, z], [9, y, z], .3); for (let i = -4; i < 4; i++) { beam([i * 2.1, i % 2 ? 6.4 : 8.6, z], [(i + 1) * 2.1, i % 2 ? 8.6 : 6.4, z], .2, STEEL); beam([i * 2.1, 6.4, z], [i * 2.1, 8.6, z], .16); } rail([-9, 8.7, z], [9, 8.7, z], .9); } box(STEEL2, 4, 18, .2, 1.8, [0, 8.7, -33.4]); box(STEEL2, 4, 18, .2, 1.8, [0, 6.35, -33.4]);

  // outer pier with the mooring tower
  solid(6, 0, -58, 20, 5, 16, PAVE, 5); box(CREAM, 2, 20.4, .5, 16.4, [6, -.27, -58]); solid(6, 2.6, -64, 12, 2.6, .8, BRICK, 1, CREAM2); solid(-1, 1.4, -56, 2.6, 1.4, 2.6, CREAM, 2, CREAM2); crate(14, -62, 1.6); crate(14.2, -53, 1.3);
  for (const a of [-1.6, 1.6]) for (const b of [-1.6, 1.6]) { beam([19.5 + a, -3, -66 + b], [19.5 + a * .5, 25, -66 + b * .5], .45); } for (let y = 0; y < 24; y += 4) for (const s of [-1, 1]) { const q = 1.6 - y / 25 * .8, r = 1.6 - (y + 4) / 25 * .8; beam([19.5 - q * s, y, -66 + q], [19.5 + r * s, y + 4, -66 + r], .22); beam([19.5 - q, y, -66 - q * s], [19.5 - r, y + 4, -66 + r * s], .22); beam([19.5 - q, y, -66 + q], [19.5 + q, y, -66 + q], .25); } solid(19.5, 0, -66, 5, 5, 5, CREAM, 2);
  box(STEEL2, 4, 4.5, .4, 4.5, [19.5, 25, -66]); beam([19.5, 24, -66], [13, 27, -62], .35);

  // far shore
  const far = new Part(), H = (x, y, z, w, h, c = CREAM2) => { far.as(0).add(B(w, h, w, .05), c, [x, y + h / 2, z]).add(new T.ConeGeometry(w * .85, w * .55, 4), BRICK, [x, y + h + w * .27, z], [0, PI / 4, 0]); };
  far.as(0); for (const [x, z, r, h, c] of [[-20, -150, 34, 20, ROCK], [2, -158, 30, 25, '#978692'], [26, -165, 34, 16, ROCK], [-52, -165, 36, 13, '#978692'], [-90, -150, 50, 24, ROCK], [90, -160, 60, 18, ROCK], [-36, -142, 16, 9, '#9d8d84'], [16, -140, 17, 10, '#9d8d84']]) far.add(new T.ConeGeometry(r, h, 9, 3), c, [x, -4 + h / 2, z], [0, x, 0]);
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const x = -34 + i * 2.4 + rnd() * 2, k = 1 - Math.abs(x + 3) / 45; H(x, 1 + k * 13 * rnd(), -134 - rnd() * 9, 2.4 + rnd() * 1.8, 2.6 + rnd() * 3, rnd() < .3 ? '#d8b88c' : CREAM2); } H(1, 17, -146, 4.4, 9); H(1, 27, -146, 2.8, 4, CREAM);
  const fm = new T.Mesh(far.geometry(), WORLD); scene.add(fm);

  const w = new T.Mesh(st.geometry(), WORLD); w.castShadow = w.receiveShadow = true; scene.add(w);

  // paint, banners and signs
  const word = (t, col, W = 80, Hh = 20) => pix(W, Hh, (c, a, b) => { c.fillStyle = col; c.font = `italic 700 ${b * .86}px "Chakra Petch",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, a / 2, b * .54, a - 2); });
  const floor = (t, x, z, wd = 5, dp = 1.25, y = .012, col = '#d8b04a') => decal(word(t, col), x, y, z, wd, dp, 0, true);
  const dash = pix(64, 8, (c, W, h) => { c.fillStyle = '#d8b04a'; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(i * 13 + 3, h); c.lineTo(i * 13 + 6, 0); c.lineTo(i * 13 + 13, 0); c.lineTo(i * 13 + 10, h); c.fill(); } });
  const line = (x, z, wd) => decal(dash, x, .011, z, wd, .5, 0, true);
  floor('RANGE', -12.6, 8.2); line(-12.6, 7, 9); for (const d of [5, 10, 15, 20]) { floor(`${d} M`, -9.6, 7 - d + .55, 2.2, .8); line(-13.6, 7 - d, 6); }
  floor('MOVING', 0, -2.4); line(0, -7.6, 10); line(0, -12.4, 10); floor('TORNADO', 13, 1.7, 5.6); floor('MELEE', 9.6, 10.6, 4, 1.1); floor('BOOST UP', -14, -21, 5.4); floor('HOVER', 13, -30.6, 4, 1.1, 4.412);
  decal(pix(80, 80, (c, W) => { c.strokeStyle = '#d8b04a'; c.lineWidth = 2; c.setLineDash([9, 5]); c.beginPath(); c.arc(W / 2, W / 2, 37, 0, 7); c.stroke(); }), 13.3, .011, -4, 7.4, 7.4, 0, true);
  const chev = pix(90, 40, (c, W, h) => { c.fillStyle = CREAM2; for (let i = 0; i < 3; i++) { const x = i * 27 + 4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 13, 0); c.lineTo(x + 28, h / 2); c.lineTo(x + 13, h); c.lineTo(x, h); c.lineTo(x + 15, h / 2); c.fill(); } }); decal(chev, FACE + .03, 3.2, 7.4, 5.4, 2.4, PI / 2);
  const num = (t, x, y, z, ry, s = 1) => { decal(word(t, CREAM2, 40, 28), x, y, z, 2.7 * s, 1.9 * s, ry); decal(pix(64, 8, (c, W, h) => { c.fillStyle = CREAM2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(i * 10 + 1, h); c.lineTo(i * 10 + 6, 0); c.lineTo(i * 10 + 11, 0); c.lineTo(i * 10 + 6, h); c.fill(); } }), x, y - 1.25 * s, z, 2.7 * s, .34 * s, ry); }; num('02', -14, 2.7, -22.46, 0, 1.15); num('01', 9.24, 2.5, -28.4, -PI / 2);
  const flag = (bg, fg) => pix(28, 64, (c, W, h) => { c.fillStyle = bg; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, h - 9); c.lineTo(W * .72, h - 3); c.lineTo(W * .5, h - 10); c.lineTo(W * .26, h); c.lineTo(0, h - 8); c.fill(); c.fillStyle = '#0002'; for (let i = 0; i < 40; i++) c.fillRect(i * 7 % W, i * 11 % h, 2, 3); c.fillStyle = fg; c.fillRect(0, h - 14, W, 2); c.fillRect(0, 2, W, 2); emblem(c, W / 2, h * .42, 9, fg); }); const F1 = flag(BRICK, CREAM2), F2 = flag(CREAM2, BRICK);
  out.flags = [[-3, 4.6, -32.35, 1.8, 3.6, 0, F1], [3, 4.6, -32.35, 1.8, 3.6, 0, F1], [E - .4, 4.6, -4.8, 2.1, 4.3, -PI / 2, F2], [E - .4, 4.6, -12.2, 2.1, 4.3, -PI / 2, F2], [FACE + .9, 5.9, -12, 1.6, 3.2, PI / 2, F1], [-7, 4, 14.35, 1.7, 3.4, PI, F2], [7, 4, 14.35, 1.7, 3.4, PI, F2]].map(([x, y, z, a, b, ry, t]) => decal(t, x, y, z, a, b, ry, false, { cloth: 1 }));
  const sign = pix(96, 60, (c, W, h) => { c.fillStyle = '#132c3a'; c.fillRect(0, 0, W, h); c.fillStyle = '#1c4050'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, W, 1); c.strokeStyle = '#3fe8ea'; c.lineWidth = 3; c.beginPath(); c.ellipse(38, 22, 27, 10, .08, 0, 7); c.stroke(); c.strokeRect(27, 36, 20, 6); c.beginPath(); c.moveTo(29, 31); c.lineTo(30, 36); c.moveTo(45, 31); c.lineTo(44, 36); c.moveTo(56, 48); c.lineTo(86, 48); c.moveTo(77, 39); c.lineTo(87, 48); c.lineTo(77, 57); c.stroke(); });
  const sg = new T.Group(); sg.position.set(FACE + 1.1, 5.9, -4.8); sg.rotation.y = PI / 2 - .5; const fr = new Part().as(4).add(B(5, 3.3, .3, .05), STEEL2).add(B(5.3, .25, .45, .03), STEEL, [0, 1.65, 0]).add(B(5.3, .25, .45, .03), STEEL, [0, -1.65, 0]).add(B(.25, 3.4, .45, .03), STEEL, [2.55, 0, 0]).add(B(.25, 3.4, .45, .03), STEEL, [-2.55, 0, 0]); sg.add(fr.mesh(WORLD)); const face = new T.Mesh(new T.PlaneGeometry(4.7, 2.95), new T.MeshBasicMaterial({ map: sign })); face.position.z = .17; sg.add(face); scene.add(sg);

  // airship
  const ship = out.ship = new T.Group(), sp = new Part(), prof = [[-13, .2], [-11, 1.7], [-8.4, 3], [-4.5, 4], [0, 4.3], [4.5, 4], [8.4, 3], [11.4, 1.7], [13.4, .2]], sc = [BRICK, CREAM2, BRICK, CREAM2, CREAM2, BRICK, CREAM2, BRICK];
  for (let i = 0; i < 8; i++) { sp.as(3).add(new T.CylinderGeometry(prof[i + 1][1], prof[i][1], prof[i + 1][0] - prof[i][0], 12, 1, true), sc[i], [(prof[i][0] + prof[i + 1][0]) / 2, 0, 0], [0, 0, -PI / 2]); if (i) sp.as(4).add(new T.TorusGeometry(prof[i][1] + .04, .1, 4, 12), '#4b4a58', [prof[i][0], 0, 0], [0, PI / 2, 0]); }
  sp.as(4).add(new T.ConeGeometry(.7, 3.4, 8), '#4b4a58', [-14.2, 0, 0], [0, 0, PI / 2]); for (let i = 0; i < 4; i++) { const a = i * PI / 2; sp.as(3).add(B(4, 3.4, .2, .04), BRICK2, [10.6, Math.cos(a) * 3, Math.sin(a) * 3], [a, 0, 0]); } sp.as(3).add(B(8, 1.5, 2, .2), WOOD, [-.5, -5.4, 0]).as(4).add(B(8.6, .3, 2.4, .05), STEEL, [-.5, -4.6, 0]).add(B(8.6, .3, 2.4, .05), STEEL, [-.5, -6.1, 0]); for (const x of [-4, -1.5, 1, 3.4]) sp.add(B(.2, 1.4, 1.8, .03), STEEL2, [x, -4.3, 0]).as(0).add(B(1.1, .6, 2.1, .03), '#ffcf6b', [x + .3, -5.3, 0]).as(4);
  const em = pix(40, 40, (c, W) => emblem(c, W / 2, W / 2, 14, BRICK)); ship.add(sp.mesh(WORLD)); for (const s of [-1, 1]) { const e = new T.Mesh(new T.PlaneGeometry(5, 5), new T.MeshLambertMaterial({ map: em, alphaTest: .5, side: T.DoubleSide })); e.position.set(-.4, .4, s * 4.42); if (s < 0) e.rotation.y = PI; ship.add(e); } ship.position.set(9, 24, -60); ship.rotation.y = -.22; ship.scale.setScalar(1.15); scene.add(ship);

  // sky with pixel clouds, and the sea
  scene.fog = new T.Fog('#8fb6e6', 70, 330);
  const noise = 'float hs(vec2 p){p=mod(p,512.);return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);}', time = out.time = { value: 0 };
  const sky = out.sky = new T.Mesh(S(420, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { tm: time }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float tm;varying vec3 d;${noise}void main(){vec3 n=normalize(d);vec2 q=floor(vec2(atan(n.x,-n.z),asin(n.y))*150.)/150.;float e=q.y;
    vec3 c=mix(vec3(.30,.55,.92),vec3(.05,.17,.62),clamp(floor(sqrt(max(e,0.))*14.)/14.*1.15,0.,1.));vec2 p=vec2(q.x*5.+tm*.004,e*13.);float base=vn(p)*.55+vn(p*2.3+7.)*.3+vn(p*5.1)*.15;float band=smoothstep(.03,.12,e)*smoothstep(.62,.2,e);float m=base+band*.2-.02;float up=vn((p+vec2(-.12,.3)))*.55+vn((p+vec2(-.12,.3))*2.3+7.)*.3+vn((p+vec2(-.12,.3))*5.1)*.15;
    if(m>.7&&e>.02){float l=clamp((base-up)*5.+.55,0.,1.);l=floor(l*4.)/4.;c=mix(vec3(.52,.62,.88),vec3(.97,.95,.94),l);}gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); sky.renderOrder = -1; scene.add(sky);
  const sea = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShaderMaterial({ uniforms: { tm: time }, vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: `uniform float tm;varying vec3 w;${noise}void main(){vec2 u=floor(w.xz*vec2(2.,3.));float d=length(w-cameraPosition),f=clamp(1.5-d/130.,0.,1.);float t=floor(tm*3.);float n=vn(vec2(w.x*.35,w.z*1.1+tm*.5)),k=vn(vec2(u.x*.3+t*.2,u.y*.55-t*.3));vec3 c=mix(vec3(.03,.16,.46),vec3(.05,.28,.62),floor(n*4.)/3.);c=mix(c,vec3(.32,.62,.9),step(.74,k)*f*.8);c=mix(c,vec3(.75,.9,1.),step(.86,k)*f);c=mix(c,vec3(.22,.43,.78),clamp(d/330.,0.,1.)*.8);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` })); sea.rotation.x = -PI / 2; sea.position.y = -3.4; scene.add(sea);
  scene.add(new T.HemisphereLight('#bccaff', '#9c766a', 2.35)); const sun = out.sun = new T.DirectionalLight('#ffe2b4', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 95 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
  out.update = (dt, p) => { time.value += dt; const t = time.value; out.flags.forEach((f, i) => { f.rotation.x = Math.sin(t * 1.3 + i) * .04; }); ship.position.y = 24 + Math.sin(t * .4) * .5; ship.rotation.z = Math.sin(t * .3) * .012; sky.position.set(p.x, 0, p.z); const x = Math.round(p.x), z = Math.round(p.z) - 8; sun.target.position.set(x, 0, z); sun.position.set(x - 16, 34, z + 24); };
  return out;
}
