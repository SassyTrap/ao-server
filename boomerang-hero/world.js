// The sky deck: collision boxes, dressing, light. Everything solid is an axis-aligned box.
import * as T from './vendor/three.module.min.js';
import { V, PI, Part, B, C, S, R, L, canvas, clamp, inked, toon } from './kit.js';
export const boxes = [];
const SAND = '#e9d9b8', SAND2 = '#d8c199', TEAL = '#1f7a82', DEEP = '#184c5c', CORAL = '#f0603a', WHITE = '#f7f3ea', LEAF = '#4f9a57', ROCK = '#9c8570';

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
  const solid = (x, y, z, w, h, d, col, o = {}) => { boxes.push({ lo: V(x - w / 2, y - h, z - d / 2), hi: V(x + w / 2, y, z + d / 2) }); if (col) st.add(B(w, h, d, o.b ?? .06), col, [x, y - h / 2, z]); if (o.trim) st.add(B(w + .12, .16, d + .12, .04), o.trim, [x, y - .22, z]); };
  // main deck
  solid(0, 0, -10, 44, 1.6, 50, SAND, { trim: TEAL, b: .15 }); st.add(B(41, 1.4, 47, .3), DEEP, [0, -2.2, -10]);
  for (const [x, z, s] of [[-12, -22, 9], [6, -8, 13], [-9, 4, 8], [13, -26, 7]]) st.add(new T.ConeGeometry(s, s * 1.5, 7), ROCK, [x, -2.6 - s * .75, z], [PI, s, 0]);
  // spawn pad
  st.add(C(3.1, 3.3, .1, 40), TEAL, [0, .02, 10]).add(C(2.6, 2.6, .1, 40), WHITE, [0, .045, 10]).add(C(2.2, 2.2, .1, 40), SAND2, [0, .055, 10]);
  // edge rails: knee-high, so nobody walks off by accident
  for (const s of [-1, 1]) { solid(s * 21.6, .9, -10, .5, .9, 50, WHITE, { trim: CORAL }); }
  solid(0, .9, 14.7, 44, .9, .5, WHITE, { trim: CORAL }); for (const s of [-1, 1]) solid(s * 13.5, .9, -34.7, 17, .9, .5, WHITE, { trim: CORAL });
  // lane walls and cover
  solid(-7.2, 2.6, -5, .6, 2.6, 13, WHITE, { trim: TEAL }); solid(7.2, 2.6, -5, .6, 2.6, 11, WHITE, { trim: TEAL });
  solid(0, 1.25, -15.4, 3.4, 1.25, .7, SAND2, { trim: CORAL }); solid(-3.8, 1.25, 1, 1.6, 1.25, .7, SAND2, { trim: CORAL }); solid(3.8, 1.25, 1, 1.6, 1.25, .7, SAND2, { trim: CORAL });
  // leap tower (only the boomerang jump reaches the top)
  solid(-14, 4.6, -26, 7, 4.6, 7, SAND2, { trim: TEAL, b: .1 }); for (const s of [-1, 1]) for (const q of [-1, 1]) st.add(B(.7, 4.9, .7, .08), WHITE, [-14 + s * 3.4, 2.45, -26 + q * 3.4]);
  // stairs to the glide ledge
  for (let i = 0; i < 8; i++) solid(13 - (i % 2 ? 0 : 0), .5 * (i + 1), -16.2 - i * 1.05, 5.4, .5 * (i + 1), 1.1, i % 2 ? SAND2 : WHITE, { b: .05 });
  solid(13, 4.4, -28.4, 7.4, 4.4, 9, SAND2, { trim: CORAL, b: .1 }); solid(13, 5.1, -32.6, 3, .7, .8, WHITE, { trim: CORAL });
  // glide island
  solid(6, 0, -58, 20, 1.6, 16, SAND, { trim: CORAL, b: .15 }); st.add(B(18, 1.4, 14, .3), DEEP, [6, -2.2, -58]).add(new T.ConeGeometry(9, 12, 7), ROCK, [6, -8.6, -58], [PI, 1, 0]);
  solid(6, 2.6, -64, 12, 2.6, .8, WHITE, { trim: TEAL }); solid(-1, 1.4, -56, 2.6, 1.4, 2.6, SAND2, { trim: TEAL });
  // gate arch behind the lanes
  for (const s of [-1, 1]) solid(s * 6.2, 6.4, -33.4, 1.3, 6.4, 1.3, WHITE, { trim: TEAL, b: .1 }); st.add(B(15.4, 1.1, 1.6, .12), CORAL, [0, 6.6, -33.4]).add(B(16.6, .4, 2, .1), WHITE, [0, 7.35, -33.4]);
  // planters and trees
  for (const [x, z, s] of [[-19, 11, 1.1], [19, 11, 1.2], [-19, -14, 1], [19.2, -10, 1.05], [-19.2, 0, .8], [13, -61, .9], [0, -63, .75], [-19, -31, .9]]) {
    solid(x, .7, z, 2.2, .7, 2.2, WHITE, { trim: TEAL }); st.add(C(.13 * s, .2 * s, 2.6 * s, 9), '#7b5539', [x, .7 + 1.2 * s, z]);
    for (const [a, y, r] of [[0, 3, 1.25], [1.6, 2.5, .9], [3.7, 2.7, .95], [5.2, 3.7, .85]]) st.add(new T.IcosahedronGeometry(r * s, 2), y > 3.4 ? '#7dbb62' : LEAF, [x + Math.cos(a) * .8 * s, .6 + y * s, z + Math.sin(a) * .8 * s], [0, a, 0], [1, .82, 1]);
  }
  // crates
  for (const [x, z, s, a] of [[17.5, 3, 1.3, 0], [18.7, 4.6, 1, 0], [-17.8, 6.5, 1.2, 0]]) { solid(x, s, z, s, s, s, CORAL, { b: .06 }); st.add(B(s * .72, s * .72, s + .04, .03), WHITE, [x, s / 2, z]).add(B(s + .04, s * .72, s * .72, .03), WHITE, [x, s / 2, z]); }
  // flag poles
  for (const [x, z] of [[-5.5, 13], [5.5, 13], [-21, -20], [21, -20], [-3, -51], [15, -51]]) st.add(C(.07, .09, 5.4, 10), WHITE, [x, 2.7, z]).add(S(.16), CORAL, [x, 5.45, z]);

  const m = new T.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => { // soft panel joints drawn in world space
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;varying vec3 wn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;wn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;varying vec3 wn;float seam(vec2 p){vec2 w=fwidth(p)*1.3+.006,q=abs(fract(p-.5)-.5);vec2 l=1.-smoothstep(vec2(0.),w+.008,q);return max(l.x,l.y);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif(wn.y>.9&&wp.y>-1.){float c=mod(floor(wp.x*.25)+floor(wp.z*.25),2.);diffuseColor.rgb*=1.-.05*c-.17*seam(wp.xz*.25)*smoothstep(60.,15.,vFogDepth);}');
  };
  const w = new T.Mesh(st.geometry(), m); w.castShadow = w.receiveShadow = true; scene.add(w);

  // painted floor marks
  const mark = (text, x, z, wd, dp, col = '#184c5c', y = .012) => { const t = canvas(512, Math.round(512 * dp / wd), (c, W, H) => { c.fillStyle = col; c.font = `700 ${H * .8}px "Chakra Petch",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H * .55, W * .96); }); const p = new T.Mesh(new T.PlaneGeometry(wd, dp), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: .8, depthWrite: false })); p.rotation.x = -PI / 2; p.position.set(x, y, z); p.renderOrder = 1; scene.add(p); };
  const line = (x, z, wd, dp, col, y = .01) => { const p = new T.Mesh(new T.PlaneGeometry(wd, dp), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .75, depthWrite: false })); p.rotation.x = -PI / 2; p.position.set(x, y, z); scene.add(p); };
  line(-13, 7, 9, .16, CORAL); mark('RANGE', -13, 7.9, 5, 1.1, CORAL); for (const d of [5, 10, 15, 20]) { line(-13, 7 - d, 9, .08, DEEP); mark(`${d} m`, -9.4, 7 - d + .55, 1.7, .7); }
  mark('MOVING', 0, -2.4, 5, 1.1, CORAL); for (const z of [-6, -11]) line(0, z, 11, .1, DEEP); mark('TORNADO', 13.5, 1.6, 5.6, 1.1, CORAL); mark('BLADE', 9.6, 10.6, 3.4, .9, CORAL); mark('LEAP UP', -14, -21.2, 5, 1.1, CORAL); mark('GLIDE', 13, -30.6, 4, 1.1, CORAL, 4.412);
  const ring = new T.Mesh(new T.RingGeometry(3.4, 3.55, 48), new T.MeshBasicMaterial({ color: DEEP, transparent: true, opacity: .7, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.set(13.5, .012, -4); scene.add(ring);

  // flags and windmills turn in update()
  const cloth = canvas(128, 80, (c, W, H) => { c.fillStyle = CORAL; c.fillRect(0, 0, W, H); c.fillStyle = WHITE; c.lineWidth = 13; c.strokeStyle = WHITE; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(34, 58); c.lineTo(64, 24); c.lineTo(94, 58); c.stroke(); });
  const time = out.time = { value: 0 }, fm = new T.MeshLambertMaterial({ map: cloth, side: T.DoubleSide });
  fm.onBeforeCompile = s => { s.uniforms.tm = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tm;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(position.x*3.5-tm*6.)*.16*uv.x;transformed.y-=uv.x*.12;'); };
  const fg = new T.PlaneGeometry(1.7, 1.05, 14, 4); fg.translate(.92, 0, 0); for (const [x, z] of [[-5.5, 13], [5.5, 13], [-21, -20], [21, -20], [-3, -51], [15, -51]]) { const f = new T.Mesh(fg, fm); f.position.set(x, 4.75, z); f.rotation.y = -.35; scene.add(f); }
  out.mills = []; const blades = new Part(); for (let i = 0; i < 4; i++) { const a = i * PI / 2; blades.add(B(.9, 5, .1, .03), i % 2 ? CORAL : WHITE, [Math.sin(a) * 3.2 + Math.cos(a) * .35, Math.cos(a) * 3.2 - Math.sin(a) * .35, 0], [0, .0, -a]); } blades.add(S(.5), DEEP); const bg = blades.geometry();
  const far = new Part();
  for (const [x, y, z, s] of [[-46, -4, -42, 1.3], [44, 2, -56, 1.5], [-34, 5, -92, 1.7], [30, -7, -104, 1.6], [52, -6, 4, 1.2], [-54, 0, 8, 1.4]]) {
    far.add(C(7 * s, 6.4 * s, 1.6 * s, 9), LEAF, [x, y, z]).add(new T.ConeGeometry(6.4 * s, 10 * s, 8), ROCK, [x, y - 5.8 * s, z], [PI, s, 0]).add(C(.8 * s, 1.5 * s, 8 * s, 10), WHITE, [x, y + 4.6 * s, z]).add(new T.ConeGeometry(1.25 * s, 1.6 * s, 10), TEAL, [x, y + 9.3 * s, z]);
    for (const [a, r] of [[1, 4], [2.6, 4.8], [4.6, 4.3]]) far.add(new T.IcosahedronGeometry(1.5 * s, 1), '#6bb05c', [x + Math.cos(a) * r * s, y + 1.7 * s, z + Math.sin(a) * r * s]);
    const b = new T.Mesh(bg, m); b.scale.setScalar(s * .85); b.position.set(x, y + 7.8 * s, z); b.lookAt(0, y + 7.8 * s, 0); b.translateZ(1.35 * s); scene.add(b); out.mills.push(b);
  }
  scene.add(new T.Mesh(far.geometry(), new T.MeshLambertMaterial({ vertexColors: true })));

  // sky, clouds, sun
  scene.fog = new T.Fog('#bfe4f4', 55, 190);
  scene.add(new T.Mesh(S(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=mix(vec3(.62,.85,.94),vec3(.10,.42,.78),pow(clamp(n.y*1.25+.04,0.,1.),.62));c=mix(c,vec3(.86,.94,.96),smoothstep(.12,-.25,n.y));float s=max(dot(n,normalize(vec3(-.5,.62,.45))),0.);c+=vec3(1.,.85,.55)*(pow(s,900.)*2.+pow(s,14.)*.22);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })));
  let sd = 5; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, n = 210, cl = out.clouds = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#9cc7de', emissiveIntensity: .45 }), n), M = new T.Matrix4();
  for (let i = 0; i < n;) { const a = rnd() * 7, r = 42 + rnd() * 95, high = rnd() < .3, y = high ? 26 + rnd() * 26 : -16 - rnd() * 13, s = 4 + rnd() * 6; for (let k = 0; k < 6 && i < n; k++, i++) { const q = s * (.45 + rnd() * .55); M.compose(V(Math.cos(a) * r + (k - 2.5) * s * .75, y + rnd() * s * .3, -20 + Math.sin(a) * r + rnd() * s), new T.Quaternion(), V(q, q * .6, q)); cl.setMatrixAt(i, M); } }
  cl.frustumCulled = false; scene.add(cl);
  scene.add(new T.HemisphereLight('#cfeaff', '#c9a980', 1.65)); const sun = out.sun = new T.DirectionalLight('#fff0d2', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun, sun.target);
  out.update = (dt, p) => { time.value += dt; out.mills.forEach((b, i) => b.rotateZ(dt * (.5 + i * .07))); cl.rotation.y += dt * .0015; const x = Math.round(p.x), z = Math.round(p.z) - 6; sun.target.position.set(x, 0, z); sun.position.set(x - 20, 27, z + 18); };
  return out;
}
