// Training bots: shared model, movement patterns, health bars, respawns.
import * as T from './vendor/three.module.min.js';
import { V, PI, Part, B, C, S, R, L, K, toon, inked, canvas, clamp, damp } from './kit.js';
import { move, floorAt } from './world.js';
import { DUMMY } from './tuning.js';

function model(col) {
  const W = '#f4f1e8', N = '#22364a', p = new Part();
  p.add(C(.34, .42, .12, 28), N, [0, .08, 0]).add(R(.38, .035), col, [0, .13, 0], [PI / 2, 0, 0]).add(C(.07, .1, .5, 14), '#8fa0ad', [0, .36, 0]).add(R(.1, .025), N, [0, .4, 0], [PI / 2, 0, 0]);
  p.add(L([[0, .56], [.17, .56], [.22, .64], [.3, .95], [.31, 1.12], [.22, 1.25], [.09, 1.29], [0, 1.29]]), W, [0, 0, 0], [0, 0, 0], [1, 1, .74]).add(R(.215, .035), N, [0, .64, 0], [PI / 2, 0, 0], [1, .76, 1]);
  p.add(C(.165, .165, .03, 30), col, [0, .97, .215], [PI / 2 - .16, 0, 0]).add(C(.11, .11, .04, 28), W, [0, .97, .219], [PI / 2 - .16, 0, 0]).add(C(.055, .055, .05, 24), col, [0, .97, .222], [PI / 2 - .16, 0, 0]);
  for (const s of [-1, 1]) p.add(S(.12), col, [s * .34, 1.12, 0]).add(K(.06, .2), '#8fa0ad', [s * .42, .95, .02], [-.1, 0, s * .25]).add(S(.085), N, [s * .47, .78, .05]);
  p.add(C(.07, .08, .1, 14), N, [0, 1.33, 0]).add(S(.2, 26, 18), W, [0, 1.53, 0], [0, 0, 0], [1, .95, .95]).add(B(.3, .1, .1, .04), N, [0, 1.54, .14]).add(S(.027), col, [.07, 1.54, .19]).add(S(.027), col, [-.07, 1.54, .19]).add(C(.012, .012, .14, 8), N, [0, 1.77, 0]).add(S(.035), col, [0, 1.85, 0]);
  return p.geometry(true);
}
const rotor = new Part().add(C(.03, .03, .2, 8), '#22364a', [0, 1.95, 0]).add(B(1.1, .02, .1, .008), '#f0603a', [0, 2.05, 0]).geometry(true);

const barGeo = new T.PlaneGeometry(1, 1);
const barMat = max => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { hp: { value: 1 }, lag: { value: 1 }, seg: { value: max / 25 }, big: { value: max > 250 ? 1.45 : 1 } },
  vertexShader: 'uniform float big;varying vec2 u;void main(){u=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);float s=clamp(-p.z*.105,.72,2.3);p.xy+=position.xy*vec2(1.25*big,.17)*s;gl_Position=projectionMatrix*p;}',
  fragmentShader: `uniform float hp,lag,seg;varying vec2 u;void main(){vec2 b=vec2(.018,.16);vec4 c=vec4(.06,.1,.15,.88);
    if(u.x>b.x&&u.x<1.-b.x&&u.y>b.y&&u.y<1.-b.y){float x=(u.x-b.x)/(1.-2.*b.x);c=vec4(.13,.18,.24,.9);if(x<lag)c=vec4(1.,.93,.75,1.);if(x<hp)c=vec4(mix(vec3(.62,.02,.015),vec3(.9,.07,.04),step(.5,u.y)),1.);float f=fract(x*seg),w=fwidth(x*seg);if(x*seg>.5&&x<.995&&(f<w*.8||f>1.-w*.8))c.rgb*=.45;}
    gl_FragColor=c;\n#include <colorspace_fragment>\n}` });
const tag = text => { const s = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, map: canvas(256, 48, (c, w, h) => { c.font = '600 32px "Chakra Petch",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 7; c.strokeStyle = '#13202dcc'; c.lineJoin = 'round'; c.strokeText(text, w / 2, h / 2); c.fillStyle = '#fff'; c.fillText(text, w / 2, h / 2); }) })); return s; };

const BLUE = '#2b8fd6', YEL = '#f3b62d', PUR = '#8a5bd1', RED = '#e2483a', GRN = '#38a86b';
const LIST = [
  ['Still', 200, BLUE, [-13, 0, 2]], ['Still', 200, BLUE, [-15, 0, -3]], ['Still', 200, BLUE, [-11.5, 0, -8]], ['Still', 200, BLUE, [-14, 0, -13]],
  ['Side to side', 200, YEL, [0, 0, -6], (t, h) => [h.x + Math.sin(t * .9) * 4.6, h.z]], ['Fast strafe', 150, YEL, [0, 0, -11], (t, h) => [h.x + Math.asin(Math.sin(t * 2.1)) * 2.9, h.z]],
  ['Back and forth', 200, YEL, [0, 0, -23], (t, h) => [h.x, h.z + Math.sin(t * .8) * 5]], ['Circling', 200, YEL, [-6, 0, -20], (t, h) => [h.x + Math.cos(t) * 2.6, h.z + Math.sin(t) * 2.6]],
  ['Jumping', 200, YEL, [5.4, 0, -19], null, { hop: 1.5 }], ['Flying', 150, PUR, [3, 3.6, -14], (t, h) => [h.x + Math.sin(t * .7) * 4, h.z + Math.cos(t * .5) * 2], { fly: 1 }],
  ...[[0, 0], [2.6, .8], [-2.5, 1], [1.4, -2.6], [-1.6, -2.4]].map(([a, b]) => ['Group', 125, GRN, [13.5 + a, 0, -4 + b]]),
  ['Heavy', 500, RED, [0, 0, -29], null, { size: 1.45 }], ['Blade', 200, BLUE, [9, 0, 8]], ['Blade', 200, BLUE, [10.4, 0, 8.6]],
  ['High ground', 200, PUR, [-14, 4.6, -26]], ['High ground', 200, PUR, [-12, 4.6, -27.6]], ['Ledge', 200, PUR, [15, 4.4, -26.5]],
  ['Island', 200, PUR, [3, 0, -58]], ['Island strafe', 200, YEL, [8, 0, -61], (t, h) => [h.x + Math.sin(t) * 3.5, h.z]], ['Pillar', 200, PUR, [-1, 1.4, -56]],
];

export class Dummies {
  constructor(scene, fx, sfx) {
    this.fx = fx; this.sfx = sfx; this.moving = true; const geo = {};
    this.list = LIST.map(([name, max, col, home, path, o = {}], i) => {
      const mat = toon(), g = new T.Group(), body = new T.Group(), size = o.size || 1, h = V(...home); body.add(inked(geo[col] ||= model(col), mat)); body.scale.setScalar(size); g.add(body); let rot = null; if (o.fly) { rot = inked(rotor, mat); body.add(rot); }
      const bar = new T.Mesh(barGeo, barMat(max)); bar.renderOrder = 5; bar.frustumCulled = false; const lab = tag(name); lab.renderOrder = 6; g.add(bar, lab); scene.add(g);
      const d = { i, name, max, hp: max, path, o, home: h, p: h.clone(), v: V(), r: .42 * size, h: 1.85 * size, ground: true, g, body, bar, lab, mat, rot, t: i * 1.7, loose: 0, away: 0, flash: 0, hit: V(), dead: 0, lag: 1, lagT: 0, tick: 0, born: 1 };
      return d;
    });
  }
  live() { return this.list.filter(d => !d.dead); }
  hurt(d, n, dir, quiet) {
    if (d.dead) return false; d.hp -= n; d.flash = .12; d.lagT = .35; if (dir) d.hit.addScaledVector(dir, quiet ? .1 : .5);
    if (d.hp > 0) return false; d.hp = 0; d.dead = DUMMY.respawn; d.g.visible = false; const c = d.p.clone(); c.y += d.h * .5; this.fx.burst(c, 26, ['#f4f1e8', '#22364a', '#f0603a', '#8fa0ad'], 7, .16); this.fx.ring(c, 2.2, '#fff1cf'); this.sfx.kill(); return true;
  }
  back(d) { d.p.copy(d.home); d.v.set(0, 0, 0); d.hp = d.max; d.lag = 1; d.dead = 0; d.loose = 0; d.away = 0; d.born = 0; d.t = d.i * 1.7; d.g.visible = true; this.fx.ring(d.p.clone().add(V(0, .1, 0)), 1.3, '#9ff3ff'); }
  reset() { for (const d of this.list) this.back(d); }
  update(dt, hero, cam) {
    const L = this.list;
    for (const d of L) {
      if (d.dead) { d.dead -= dt; if (d.dead <= 0) this.back(d); continue; }
      const want = d.path && this.moving ? d.path(d.t, d.home) : [d.home.x, d.home.z]; let tx = want[0], tz = want[1];
      if (d.pull) { // tornado grip
        const q = d.pull, dx = q.c.x - d.p.x, dz = q.c.z - d.p.z, l = Math.hypot(dx, dz) || 1, s = q.s * clamp(l / 1.4, 0, 1); d.v.x = damp(d.v.x, dx / l * s - dz / l * 1.6, 9, dt); d.v.z = damp(d.v.z, dz / l * s + dx / l * 1.6, 9, dt); d.loose = 1.1; if (!d.o.fly) { if (d.p.y - q.c.y < .35 && l < 3) d.v.y = 2.2; } else d.v.y = clamp((q.c.y + 1.3 - d.p.y) * 2, -4, 4); d.pull = null;
      } else if (d.loose > 0) { d.loose -= dt; d.v.x = damp(d.v.x, 0, 5, dt); d.v.z = damp(d.v.z, 0, 5, dt); if (d.o.fly) d.v.y = 0; }
      else { const dx = tx - d.p.x, dz = tz - d.p.z, l = Math.hypot(dx, dz); if (l < .45) { if (this.moving) d.t += dt; d.away = 0; } else d.away += dt; const m = Math.min(l / dt, l < .45 ? 40 : 4.5); d.v.x = l > 1e-4 ? dx / l * m : 0; d.v.z = l > 1e-4 ? dz / l * m : 0; if (d.o.fly) d.v.y = (d.home.y + Math.sin(d.t * 1.6) * .35 - d.p.y) * 3; if (l > .45 && d.bump && d.ground && d.away > .3) d.v.y = 6.5; if (d.away > 5) this.back(d); }
      d.bump = false; if (!d.o.fly) { d.v.y -= 20 * dt; if (d.o.hop && d.ground && this.moving && d.loose <= 0) { d.hopT = (d.hopT ?? 0) - dt; if (d.hopT <= 0) { d.v.y = 8.4; d.hopT = .55; } } }
      move(d, dt); if (d.p.y < -7) { this.back(d); continue; }
      d.born = Math.min(1, d.born + dt * 4); d.flash = Math.max(0, d.flash - dt); d.lagT -= dt; if (d.lagT <= 0) d.lag = damp(d.lag, d.hp / d.max, 9, dt); d.hit.multiplyScalar(Math.exp(-7 * dt));
      d.g.position.copy(d.p); const s = d.born * (d.o.size || 1); d.body.scale.set(s * (1 + d.flash * .5), s * (1 - d.flash * .5), s * (1 + d.flash * .5));
      const fa = Math.atan2(hero.x - d.p.x, hero.z - d.p.z), da = Math.atan2(Math.sin(fa - d.body.rotation.y), Math.cos(fa - d.body.rotation.y)); d.body.rotation.y += da * (1 - Math.exp(-5 * dt));
      const lean = d.hit.clone().addScaledVector(d.v, d.path ? .02 : 0), cs = Math.cos(-d.body.rotation.y), sn = Math.sin(-d.body.rotation.y); d.body.rotation.order = 'YXZ'; d.body.rotation.x = clamp(lean.x * sn * -1 + lean.z * cs, -.6, .6) * .8; d.body.rotation.z = -clamp(lean.x * cs + lean.z * sn, -.6, .6) * .8;
      d.mat.emissive.setRGB(d.flash * 6, d.flash * 5, d.flash * 4); if (d.rot) d.rot.rotation.y += dt * 25;
      const u = d.bar.material.uniforms; u.hp.value = d.hp / d.max; u.lag.value = d.lag; const top = d.h + (d.o.fly ? .55 : .3), dist = cam.distanceTo(d.p), k = clamp(dist * .105, .72, 2.3); d.bar.position.y = top; d.lab.position.y = top + .24 * k; d.lab.scale.set(1.15 * k, .216 * k, 1); d.lab.visible = dist < 24;
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.dead || b.dead || Math.abs(a.p.y - b.p.y) > 1.5) continue; const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, l = Math.hypot(dx, dz), m = a.r + b.r; if (l < m && l > 1e-4) { const q = (m - l) / l * .25; if (a.loose > 0) { a.p.x -= dx * q; a.p.z -= dz * q; } if (b.loose > 0) { b.p.x += dx * q; b.p.z += dz * q; } } }
  }
}
