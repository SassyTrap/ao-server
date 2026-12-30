// Bjorn: sculpted fur body over a mechanical frame, a removable voice box and everything you can touch.
import * as T from './vendor/three.module.min.js';
import { ell, cap, box, smin, mix, smooth, pelt, furry } from './sdf.js';

const { hypot, max, min, abs, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
export const metal = (c = '#8d949c', r = .38, m = .9) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
export const paint = (c, r = .55, m = .05) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const steel = metal(), dark = metal('#3c4147', .5), brass = metal('#b08a45', .35), black = paint('#121316', .45);

export function put(p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; p.add(m); return m;
}
export const B = (x, y, z) => new T.BoxGeometry(x, y, z), Y = (a, b, h, s = 20) => new T.CylinderGeometry(a, b, h, s), S = (r, s = 24) => new T.SphereGeometry(r, s, s * .7 | 0);
export const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p.add(g); return g; };
// Bevelled plate, so machined parts catch the light on their edges.
export function plate(w, h, d, r = .008, b = .003) {
  const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b; r = min(r, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new T.ExtrudeGeometry(s, { depth: max(d - 2 * b, .001), bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d / 2 + b); return g;
}
export const tube = (pts, r, seg = 24) => new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, 8);
export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

const WHITE = [.64, .635, .615], SKIN = [.035, .032, .034], STEEL = [.2, .21, .225], CAV = [.07, .073, .082];

// ---- distance fields ----
const DOOR = [0, 1.11, .28], DH = [.17, .18, .26];
const torso = (x, y, z) => {
  const X = abs(x);
  let d = smin(ell(x, y, z, 0, .93, -.02, .41, .42, .36), ell(x, y, z, 0, 1.25, -.01, .34, .31, .29), .16);
  d = smin(d, ell(X, y, z, .29, 1.38, -.02, .15, .13, .15), .1);
  return smin(d, ell(X, y, z, .2, .7, .04, .23, .2, .23), .12);
};
const body = (x, y, z) => {
  const X = abs(x);
  let d = torso(x, y, z);
  d = smin(d, cap(X, y, z, .2, .7, .08, .3, .68, .47, .185, .15), .1);
  d = smin(d, cap(X, y, z, .3, .64, .5, .3, .2, .5, .145, .13), .07);
  let f = ell(X, y, z, .3, .13, .6, .145, .1, .2);
  for (let i = -1; i < 2; i++) f = smin(f, ell(X, y, z, .3 + i * .08, .1, .77 - abs(i) * .03, .05, .06, .07), .03);
  d = smin(d, f, .08);
  d = max(d, .03 - y);
  d = max(d, -cap(x, y, z, 0, 1.42, .01, 0, 1.75, .03, .125, .125));
  return max(d, -box(x, y, z, ...DOOR, ...DH));
};
const door = (x, y, z) => { const t = torso(x, y, z); return max(t, -(t + .03), box(x, y, z, ...DOOR, DH[0] - .005, DH[1] - .005, DH[2])); };
const jawF = (x, y, z) => max(cap(x, y, z, 0, .07, .07, 0, .066, .27, .078, .05), y - .086);
const headF = (x, y, z) => {
  const X = abs(x);
  let d = ell(x, y, z, 0, .2, 0, .187, .172, .19);
  d = smin(d, cap(x, y, z, 0, .165, .1, 0, .15, .295, .108, .064), .09);
  d = smin(d, ell(X, y, z, .1, .12, .04, .1, .095, .11), .08);
  d = smin(d, ell(X, y, z, .078, .268, .125, .056, .028, .048), .045);
  d = smin(d, max(ell(X, y, z, .142, .357, -.025, .064, .064, .036), -ell(X, y, z, .144, .362, .016, .041, .043, .034)), .03);
  d = max(d, -box(x, y, z, 0, .02, .27, .088 - smooth(.1, .3, z) * .02, .08, .21));
  return max(d, -(hypot(X - .08, y - .215, z - .172) - .037));
};
const upper = (x, y, z) => cap(x, y, z, 0, 0, 0, .13, -.27, .05, .125, .092);
const fore = (x, y, z) => {
  let d = cap(x, y, z, -.02, -.022, .05, -.16, -.145, .31, .088, .072);
  let p = ell(x, y, z, -.18, -.155, .4, .1, .055, .115);
  for (let i = 0; i < 4; i++) p = smin(p, ell(x, y, z, -.252 + i * .048, -.145, .5 - abs(i - 1.5) * .012, .03, .034, .042), .02);
  return smin(d, p, .06);
};

export const surfaceZ = (x, y) => { let z = .7; for (let i = 0; i < 60; i++) z -= torso(x, y, z) * .8; return z; };
const latchAt = { latchT: [.19, 1.215], latchB: [.19, 1.0] };

function furBody(x, y, z) {
  const t = body(x, y, z), inside = abs(torso(x, y, z)) > .012 && box(x, y, z, ...DOOR, ...DH) < .012;
  if (inside) return { c: CAV, fur: 0, met: .7 };
  if (y > 1.4 && hypot(x, z - .01) < .135) return { c: CAV, fur: 0, met: .5 };
  let f = 1; f *= smooth(-.004, .03, box(x, y, z, ...DOOR, ...DH)) * .6 + .4;
  for (const k in latchAt) f *= smooth(.028, .05, hypot((x - latchAt[k][0]) * .8, y - latchAt[k][1]));
  if (y < .1) f *= .5;
  if (z > .72 && y < .13 && abs(t) < .02) f *= .7;
  return { c: f < .1 ? STEEL : WHITE, fur: f, met: f < .1 ? 1 : 0 };
}
function furHead(x, y, z, nx, ny, nz) {
  const X = abs(x);
  if (hypot(X - .08, y - .215, z - .172) < .0395) return { c: [.03, .03, .035], fur: 0 };
  if (z > .055 && X < .09 && y < .108 && (ny < -.5 || abs(nx) > .8 && y < .09)) return { c: [.12, .03, .035], fur: 0 };
  if (y < .05 && hypot(x, z) < .12) return { c: CAV, fur: 0, met: .6 };
  let f = mix(1, .3, smooth(.08, .25, z)), c = WHITE;
  f *= smooth(.036, .062, hypot(X - .08, y - .215, z - .172)) * .9 + .05;
  if (z > .3) f *= smooth(.05, .075, hypot(x, y - .175, z - .355));
  if (y > .31 && X > .1) { const e = smooth(.05, .03, hypot(X - .144, y - .362)); if (nz > .2) { f *= mix(.7, .25, e); c = WHITE.map((v, i) => mix(v, [.35, .24, .22][i], e)); } }
  const d = hypot(x + .125, y - .125, (z - .1) * .8) + Math.sin(y * 160 + x * 90) * .004; // torn cheek
  if (d < .046) return { c: STEEL, fur: 0, met: 1 };
  const s = smooth(.16, .3, z) * .25; c = c.map(v => v * (1 - s));
  return { c, fur: max(f, .1) };
}
const furArm = tip => (x, y, z, nx, ny) => {
  if (tip && z > .27 && ny > .35) {
    const pad = min(ell(x, y, z, -.18, -.1, .39, .066, .05, .056), ...[0, 1, 2, 3].map(i => ell(x, y, z, -.252 + i * .048, -.12, .503 - abs(i - 1.5) * .012, .021, .035, .025)));
    if (pad < 0) return { c: SKIN, fur: 0 };
    return { c: WHITE, fur: .25 + .4 * smooth(0, .03, pad) };
  }
  return { c: WHITE, fur: tip && z > .34 ? .6 : .95 };
};

// ---- label art ----
function snow(g, x, y, r, c = '#fff') {
  g.save(); g.translate(x, y); g.strokeStyle = c; g.lineWidth = r * .13; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const s of [-1, 1]) { g.moveTo(0, -r * .5); g.lineTo(s * r * .26, -r * .76); } g.stroke(); g.rotate(PI / 3); }
  g.restore();
}
function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * PI / 5 - PI / 2, q = i % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
function moon(g, x, y, r, c, bg) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = bg; g.beginPath(); g.arc(x + r * .42, y - r * .2, r * .82, 0, 7); g.fill(); }
export const art = { snow, star, moon };

// A voice box: chassis, speaker cloth, label, test button, two sockets on top.
export function voiceBox(kind) {
  const g = new T.Group(), old = kind === 'old', col = { old: '#6a5a45', snow: '#2f7fa8', star: '#a8443c', moon: '#5d5a86' }[kind];
  const shell = new T.MeshStandardMaterial({ color: col, roughness: old ? .75 : .35, metalness: old ? .55 : .25 });
  put(g, plate(.17, .128, .075, .012, .005), shell, 0, 0, .04);
  put(g, plate(.232, .152, .008, .012), old ? metal('#7a6d5c', .7) : steel, 0, 0, 0);
  put(g, new T.CylinderGeometry(.043, .043, .008, 32), dark, -.033, -.002, .079, PI / 2);
  const cloth = canvas(128, 128, (c, w) => { c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, w, w); c.fillStyle = old ? '#5a5146' : '#8b929a'; for (let y = 4; y < w; y += 9) for (let x = 4 + (y / 9 & 1) * 4; x < w; x += 9) { c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill(); } if (old) { c.strokeStyle = '#000'; c.lineWidth = 5; c.beginPath(); c.moveTo(30, 20); c.lineTo(62, 58); c.lineTo(54, 74); c.lineTo(96, 112); c.stroke(); } });
  put(g, new T.CircleGeometry(.037, 32), new T.MeshStandardMaterial({ map: cloth, roughness: .8 }), -.033, -.002, .0836);
  put(g, new T.TorusGeometry(.041, .0035, 8, 32), old ? dark : steel, -.033, -.002, .083);
  const lab = canvas(128, 128, (c, w) => {
    c.fillStyle = old ? '#a89a7c' : '#eef3f5'; c.fillRect(0, 0, w, w);
    if (old) { snow(c, 64, 52, 34, '#6d6350'); c.fillStyle = '#5a3c20aa'; for (let i = 0; i < 30; i++) c.fillRect(Math.random() * w, Math.random() * w, Math.random() * 26, Math.random() * 14); }
    else if (kind === 'snow') snow(c, 64, 52, 46, '#0b4f86'); else if (kind === 'star') star(c, 64, 54, 42, '#a8332b'); else moon(c, 60, 54, 38, '#4a4678', '#eef3f5');
    c.fillStyle = '#26282c'; c.font = '600 19px sans-serif'; c.textAlign = 'center'; c.fillText({ old: 'UNIT 4', snow: 'UNIT 4', star: 'UNIT 2', moon: 'UNIT 7' }[kind], 64, 118);
  });
  put(g, new T.PlaneGeometry(.052, .052), new T.MeshStandardMaterial({ map: lab, roughness: .7 }), .046, .018, .0782);
  const btn = new T.Mesh(new T.CylinderGeometry(.012, .012, .014, 24), new T.MeshStandardMaterial({ color: old ? '#4a4a40' : '#1fae5a', emissive: '#0b7a38', emissiveIntensity: old ? 0 : .35, roughness: .3 }));
  btn.rotation.x = PI / 2; btn.position.set(.046, -.036, .082); g.add(btn); put(g, new T.TorusGeometry(.0145, .003, 8, 24), steel, .046, -.036, .079);
  for (const x of [-.072, .072]) put(g, Y(.012, .014, .012), black, x, .069, .045);
  if (!old) for (const x of [-.1, .1]) put(g, plate(.014, .05, .018, .004), black, x, 0, .01);
  g.userData.btn = btn; return g;
}

const eyeTex = () => canvas(256, 128, (c, w, h) => {
  c.fillStyle = '#a89f8c'; c.fillRect(0, 0, w, h);
  const x = 64, y = 64, g = c.createRadialGradient(x, y, 5, x, y, 36); // u=.25 faces +z on a three.js sphere
  g.addColorStop(0, '#04070c'); g.addColorStop(.4, '#04070c'); g.addColorStop(.45, '#8fd0ee'); g.addColorStop(.85, '#2b6d95'); g.addColorStop(1, '#0c1f2e');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, 36, 0, 7); c.fill();
  c.strokeStyle = '#0b2433'; for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; c.globalAlpha = .35; c.beginPath(); c.moveTo(x + Math.cos(a) * 17, y + Math.sin(a) * 17); c.lineTo(x + Math.cos(a) * 33, y + Math.sin(a) * 33); c.stroke(); }
});

export async function buildBear(scene, step) {
  const root = group(scene), R = { root, ids: {} }, pick = (id, o) => { o.userData.id = id; R.ids[id] = o; return o; };
  const bodyMesh = furry(pelt(body, [-.62, 0, -.44], [.62, 1.56, .9], .0145, furBody, .021), .03); root.add(pick('bear', bodyMesh)); await step();

  // chest door, hinged on its left edge as you face him
  const hz = surfaceZ(-.165, 1.11), hinge = group(root, -.168, 0, hz), dg = pelt(door, [-.2, .9, 0], [.2, 1.33, .42], .0085, (x, y, z) => torso(x, y, z) > -.007
    ? { c: WHITE, fur: .5 + .5 * smooth(.0, -.035, box(x, y, z, ...DOOR, ...DH)) } : { c: STEEL, fur: 0, met: 1 }, .012);
  const dm = furry(dg, .03); dm.position.set(.168, 0, -hz); hinge.add(dm); pick('door', hinge); R.door = hinge;
  for (const y of [1.0, 1.22]) put(root, Y(.011, .011, .06), steel, -.176, y, surfaceZ(-.176, y) + .002);
  await step();

  for (const id in latchAt) {
    const [x, y] = latchAt[id], z = surfaceZ(x, y), e = .01, n = V(torso(x + e, y, z) - torso(x - e, y, z), torso(x, y + e, z) - torso(x, y - e, z), torso(x, y, z + e) - torso(x, y, z - e)).normalize();
    const l = group(root, x, y, z); l.lookAt(V(x, y, z).add(n)); l.position.addScaledVector(n, .004);
    put(l, plate(.05, .062, .008), dark); for (const s of [-1, 1]) put(l, Y(.005, .005, .006, 6), steel, .012, s * .022, .006, PI / 2);
    const lev = group(l, .004, 0, .014); put(lev, plate(.095, .03, .012, .01), brass, -.036, 0, .002); put(lev, Y(.011, .011, .026), steel, 0, 0, 0, PI / 2); put(lev, plate(.016, .034, .02, .005), steel, -.08, 0, .008);
    pick(id, l); R[id] = lev;
  }

  // neck column and hoses under the scarf
  put(root, Y(.045, .055, .3), dark, 0, 1.56, .01); for (let i = 0; i < 5; i++) put(root, new T.TorusGeometry(.056, .008, 8, 24), steel, 0, 1.46 + i * .035, .01, PI / 2);
  for (const s of [-1, 1]) { put(root, Y(.011, .011, .28), steel, s * .085, 1.55, .04, 0, 0, s * .1); put(root, tube([V(s * .05, 1.4, .09), V(s * .1, 1.5, .1), V(s * .05, 1.62, .1), V(s * .06, 1.7, .04)], .01), black); }

  // head
  const head = R.head = group(root, 0, 1.565, .02);
  const hm = furry(pelt(headF, [-.24, -.02, -.23], [.24, .45, .4], .0078, furHead, .0108), .021); head.add(hm); await step();
  R.headGeo = hm.geometry;
  const jaw = R.jaw = group(head, 0, .09, .03), jm = furry(pelt(jawF, [-.1, -.03, -.03], [.1, .11, .35], .0078, (x, y, z, nx, ny) => y > .078 && ny > .5 ? { c: [.16, .035, .04], fur: 0 } : { c: WHITE.map(v => v * .85), fur: .35 }, .011), .016);
  jm.position.set(0, -.09, -.03); jaw.add(jm);
  put(jaw, S(.032), paint('#6d2a30', .4), 0, -.004, .13).scale.set(1, .35, 2.6);
  const tooth = paint('#d8cba6', .3);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const t = i / 5, big = i === 4; put(head, new T.ConeGeometry(big ? .0095 : .006, big ? .042 : .019, 8), tooth, s * mix(.062, .02 + (big ? .014 : 0), t * t), .094 - (big ? .012 : 0), mix(.14, .315, t), PI);
      put(jaw, new T.ConeGeometry(big ? .0085 : .0055, big ? .034 : .016, 8), tooth, s * mix(.05, .014 + (big ? .012 : 0), t * t), big ? .008 : 0, mix(.1, .255, t));
    }
    put(jaw, Y(.018, .018, .02), steel, s * .088, .005, .0, 0, 0, PI / 2);
  }
  const nose = put(head, S(.034), paint('#0b0b0d', .18), 0, .178, .352); nose.scale.set(1.15, .72, .7);
  for (const s of [-1, 1]) put(head, S(.008, 10), paint('#000', .9), s * .016, .172, .374);
  const tex = eyeTex(); R.eyes = []; R.lids = [];
  R.eyeMat = new T.MeshStandardMaterial({ map: tex, roughness: .06, metalness: 0, emissive: '#9fe0ff', emissiveMap: tex, emissiveIntensity: 0 });
  const lidM = paint('#2c2724', .8); lidM.side = T.DoubleSide;
  for (const s of [-1, 1]) {
    const e = group(head, s * .08, .215, .165), ball = put(e, S(.031, 32), R.eyeMat); ball.rotation.y = -PI / 2 + PI / 2; R.eyes.push(e);
    const lid = group(head, s * .08, .215, .165); put(lid, new T.SphereGeometry(.0335, 28, 12, 0, 2 * PI, 0, PI / 2), lidM); R.lids.push(lid);
  }
  const glow = canvas(64, 64, (c, w) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffffff66'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  R.glowTex = glow; R.halo = [-1, 1].map(s => { const p = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); p.position.set(s * .08, .215, .21); p.scale.setScalar(.16); head.add(p); return p; });
  for (const [id, s] of [['earR', -1], ['earL', 1]]) {
    const e = group(head, s * .142, .36, -.01); pick(id, e);
    const hit = put(e, S(.062, 12), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); hit.castShadow = false;
    put(e, new T.TorusGeometry(.02, .0035, 8, 24), brass, s * .035, .03, .02, 0, .3);
  }
  const plateM = metal('#777d84', .45); put(head, S(.006, 10), plateM, -.155, .15, .11); put(head, S(.006, 10), plateM, -.14, .098, .12);

  // arms, built once and mirrored
  const ug = pelt(upper, [-.15, -.4, -.15], [.27, .15, .18], .0135, furArm(false), .018); await step();
  const fg = pelt(fore, [-.33, -.27, -.07], [.11, .1, .58], .0088, furArm(true), .0125); await step();
  R.arms = [-1, 1].map(s => {
    const a = group(root, s * .37, 1.37, 0); a.scale.x = s; const u = furry(ug, .026); u.userData.id = 'bear'; a.add(u);
    put(a, S(.075), dark, .15, -.315, .06); put(a, Y(.05, .05, .17), steel, .15, -.315, .06, 0, 0, PI / 2);
    const led = put(a, S(.011, 12), new T.MeshStandardMaterial({ color: '#111', emissive: '#28e070', emissiveIntensity: 0 }), .15, -.262, .135);
    const f = group(a, .15, -.315, .06), m = furry(fg, .02); f.add(m); pick(s < 0 ? 'pawR' : 'pawL', m);
    for (let i = 0; i < 4; i++) { const c = put(f, new T.ConeGeometry(.0095, .06, 10), black, -.254 + i * .049, -.128, .555 - abs(i - 1.5) * .014, 1.15); c.userData.id = 'bear'; }
    return { a, f, led };
  });

  // ---- chest cavity ----
  const cav = group(root, 0, 0, 0); pick('cavity', cav); R.cav = cav;
  put(cav, plate(.33, .35, .012), metal('#4b5057', .55), 0, 1.11, .034);
  for (const y of [.96, 1.27]) put(cav, plate(.33, .014, .05, .004), steel, 0, y, .06);
  for (const x of [-.15, .15]) { put(cav, Y(.008, .008, .34), steel, x, 1.11, .1); for (let i = 0; i < 6; i++) put(cav, new T.TorusGeometry(.0115, .0032, 6, 16), brass, x, 1.0 + i * .045, .1, PI / 2); }
  R.gears = [[-.115, .965, .03, 10], [-.068, .953, .022, 8], [.118, .965, .032, 11]].map(([x, y, r, n], i) => {
    const s = new T.Shape(); for (let q = 0; q < n * 4; q++) { const a = q / n / 4 * 2 * PI, k = q % 4 < 2 ? r : r * .8; s.lineTo(Math.cos(a) * k, Math.sin(a) * k); } s.closePath();
    const h = new T.Path(); h.absarc(0, 0, r * .25, 0, 7); s.holes.push(h);
    const g = put(cav, new T.ExtrudeGeometry(s, { depth: .009, bevelSize: .001, bevelThickness: .001, bevelSegments: 1 }), i % 2 ? steel : brass, x, y, .1); return g;
  });
  R.led = put(cav, S(.007, 12), new T.MeshStandardMaterial({ color: '#200', emissive: '#ff2a18', emissiveIntensity: 2 }), .02, .952, .14);
  put(cav, plate(.1, .02, .05, .004), dark, .02, .945, .115);
  put(cav, plate(.075, .022, .055, .005), dark, 0, 1.176, .082); // ledge the red lead plugs into
  for (let i = 0; i < 4; i++) put(cav, tube([V(-.13 + i * .012, .95, .07), V(-.14 + i * .01, 1.08, .06 + i * .008), V(-.1 + i * .02, 1.2, .055), V(-.12 + i * .05, 1.285, .06)], .0045), paint(['#26313a', '#4a2430', '#39402a', '#222'][i], .6));

  R.old = voiceBox('old'); pick('oldbox', R.old); cav.add(R.old);
  R.screws = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b], i) => {
    const s = group(cav, a * .104, 1.078 + b * .062, .138); put(s, Y(.0085, .0085, .007), steel, 0, 0, 0, PI / 2); put(s, B(.013, .0024, .002), black, 0, 0, .0036); put(s, B(.0024, .013, .002), black, 0, 0, .0036); put(s, Y(.004, .004, .02), steel, 0, 0, -.012, PI / 2); pick('screw' + i, s); return s;
  });
  R.slot = put(cav, plate(.22, .15, .006), new T.MeshStandardMaterial({ color: '#15181c', roughness: .8, metalness: .4 }), 0, 1.078, .05); pick('slot', R.slot);
  R.slotZ = .126;

  // leads: plug swings between "in" and "out", the cable is re-drawn to follow
  R.leads = {};
  for (const [id, x, col, tag, ay] of [['wb', -.072, '#1f6fe0', 'B', 1.15], ['wr', 0, '#d32020', 'R', 1.196], ['wy', .072, '#f2c313', 'Y', 1.15]]) {
    const m = paint(col, .4), g = group(cav), z = id === 'wr' ? .095 : .171; pick(id, g);
    const pl = group(g); put(pl, Y(.0135, .0155, .034), m, 0, .02, 0); put(pl, Y(.007, .01, .014), black, 0, .044, 0); put(pl, Y(.005, .005, .012), brass, 0, -.002, 0);
    const lab = canvas(64, 64, (c, w) => { c.fillStyle = '#f4f1e6'; c.fillRect(0, 0, w, w); c.fillStyle = col; c.fillRect(0, 0, w, 12); c.fillStyle = '#17181b'; c.font = '700 46px sans-serif'; c.textAlign = 'center'; c.fillText(tag, 32, 56); });
    put(pl, plate(.026, .026, .002, .003, .0006), new T.MeshStandardMaterial({ color: '#f4f1e6' }), 0, .022, .0165); put(pl, new T.PlaneGeometry(.024, .024), new T.MeshStandardMaterial({ map: lab }), 0, .022, .0178);
    const cable = put(g, B(.001, .001, .001), m), a = V(x, ay, z), b = V(x * 1.45, 1.2, z + .1), end = V(x * 1.5, 1.284, .09);
    const set = k => {
      const p = a.clone().lerp(b, k); p.y += Math.sin(k * PI) * .03; pl.position.copy(p); pl.rotation.set(k * .9, 0, -Math.sign(x) * k * .5);
      const top = V(0, .05, 0).applyEuler(pl.rotation).add(p), up = V(0, .085, 0).applyEuler(pl.rotation).add(p); up.y = min(up.y, 1.28 + k * .03);
      cable.geometry.dispose(); cable.geometry = tube([top, up, V(end.x, end.y - .012, end.z + .03), end], .0052, 20);
    };
    set(0); R.leads[id] = { set, k: 0 };
  }

  // ---- scarf ----
  const knit = canvas(64, 128, (c, w, h) => { for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { c.fillStyle = (y % 64 < 40) ? '#9d1f26' : '#e6ded0'; c.fillRect(x, y, 8, 8); c.strokeStyle = '#0005'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y + 6); c.lineTo(x + 8, y); c.stroke(); } });
  knit.wrapS = knit.wrapT = T.RepeatWrapping; const kt = knit.clone(); kt.repeat.set(1, 1.6); knit.repeat.set(3, 9); knit.rotation = PI / 2;
  const wool = new T.MeshStandardMaterial({ map: knit, bumpMap: knit, bumpScale: 1.5, roughness: 1 }), wool2 = new T.MeshStandardMaterial({ map: kt, bumpMap: kt, bumpScale: 1.5, roughness: 1, side: T.DoubleSide });
  const sc = R.scarf = group(root); pick('scarf', sc);
  const ring = new T.TorusGeometry(.17, .062, 14, 56), rp = ring.attributes.position;
  for (let i = 0; i < rp.count; i++) { const a = Math.atan2(rp.getY(i), rp.getX(i)), w = 1 + Math.sin(a * 7) * .025 + Math.sin(a * 13) * .02; rp.setXYZ(i, rp.getX(i) * w * 1.06, rp.getY(i) * w, rp.getZ(i) * (1.05 + Math.sin(a * 5) * .1)); } ring.computeVertexNormals();
  put(sc, ring, wool, 0, 1.535, .02, PI / 2 - .12); put(sc, S(.055), wool, .1, 1.49, .2).scale.set(1.1, .9, .8);
  for (const [x0, x1, y1, o] of [[.09, .06, 1.24, .02], [.12, .2, 1.15, .012]]) {
    const pg = new T.PlaneGeometry(.1, 1, 6, 24), p = pg.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i), y = mix(1.5, y1, t), X = mix(x0, x1, t) + p.getX(i) * (1 + t * .15); p.setXYZ(i, X, y, max(surfaceZ(X, min(y, 1.42)), t < .25 ? mix(.235, .2, t * 4) : 0) + .032 + o + Math.sin(X * 60 + t * 5) * .005); } pg.computeVertexNormals();
    put(sc, pg, wool2);
    for (let i = 0; i < 8; i++) { const X = x1 + (i / 7 - .5) * .11; put(sc, Y(.004, .003, .045, 6), wool, X, y1 - .02, surfaceZ(X, y1 - .02) + .04 + o); }
  }

  // clamp as worn on the ear, with its ground strap
  const worn = R.worn = clampTool(); head.add(worn); worn.position.set(.19, .385, .012); worn.rotation.set(.2, .5, -2.3); worn.userData.id = 'bear';
  R.strap = put(root, tube([V(.2, 1.955, .04), V(.42, 1.87, -.04), V(.74, 1.3, -.12), V(.86, .6, -.1), V(.95, .02, 0), V(1.5, .012, -.3)], .006, 40), paint('#d9a90f', .5));
  await step(); return R;
}

export function clampTool() {
  const g = new T.Group(), y = paint('#e9b90e', .4), out = group(g);
  for (const s of [-1, 1]) { const j = group(out, 0, 0, 0); j.rotation.z = s * .1; put(j, plate(.014, .075, .016, .004), steel, s * .008, .035, 0); put(j, plate(.017, .07, .02, .006), y, s * .013, -.035, 0, 0, 0, s * .16); for (let i = 0; i < 4; i++) put(j, B(.005, .004, .014), dark, s * .001, .045 + i * .008, 0); }
  put(g, new T.TorusGeometry(.009, .0025, 8, 20), steel, 0, 0, .011); return g;
}
export function screwdriver() {
  const g = new T.Group(); put(g, new T.CapsuleGeometry(.014, .06, 6, 14), paint('#b3261e', .3)); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; put(g, B(.004, .055, .004), black, Math.cos(a) * .0135, 0, Math.sin(a) * .0135); }
  put(g, Y(.0042, .0042, .11), steel, 0, .1, 0); put(g, new T.ConeGeometry(.0042, .012, 8), dark, 0, .16, 0); return g;
}
