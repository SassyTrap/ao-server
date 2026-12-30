// Training bots: shared model, movement patterns, health bars, respawns.
import * as T from './vendor/three.module.min.js';
import { V, PI, Part, B, C, S, R, L, K, toon, inked, clamp, damp } from './kit.js';
import { move, floorAt } from './world.js';
import { DUMMY } from './tuning.js';

function model(col) { // upper body and one leg; the leg is reused for both sides
  const O = '#3a2733', O2 = '#54323b', C1 = '#e0cda4', SK = '#b8764f', H = '#3d1f22', p = new Part(), l = new Part();
  p.add(L([[0, .84], [.16, .85], [.17, .95], [.15, 1.06], [.22, 1.32], [.2, 1.46], [.08, 1.53], [0, 1.53]]), O, [0, 0, 0], [0, .35, 0], [1, 1, .7]).add(C(.18, .18, .07, 8), C1, [0, .97, 0], [0, 0, 0], [1, 1, .74]).add(B(.1, .3, .03, .008), O2, [.09, .78, .11], [.12, 0, .1]).add(B(.1, .3, .03, .008), col, [-.09, .78, .11], [.12, 0, -.1]);
  p.add(B(.26, .22, .06, .02), O2, [0, 1.26, .13], [-.1, 0, 0]).add(C(.085, .085, .03, 10), C1, [0, 1.27, .165], [PI / 2 - .1, 0, 0]).add(C(.045, .045, .04, 8), col, [0, 1.27, .168], [PI / 2 - .1, 0, 0]);
  for (const s of [-1, 1]) p.add(B(.17, .13, .2, .03), col, [s * .27, 1.41, 0], [0, 0, -s * .25]).add(K(.055, .17), O, [s * .32, 1.24, .02], [-.25, 0, s * .16]).add(K(.05, .17), SK, [s * .25, 1.17, .2], [1.15, 0, -s * .55]).add(C(.062, .056, .1, 7), C1, [s * .23, 1.19, .23], [1.15, 0, -s * .55]).add(B(.095, .1, .1, .025), O2, [s * .16, 1.25, .34]);
  p.add(C(.06, .07, .1, 7), SK, [0, 1.55, 0]).add(S(.13), SK, [0, 1.69, 0], [0, 0, 0], [.92, 1.1, 1]).add(S(.145), H, [0, 1.74, -.03], [0, 0, 0], [1, .95, 1]).add(C(.145, .145, .05, 9), C1, [0, 1.745, .0], [-.1, 0, 0]).add(B(.16, .035, .03, .008), '#1b1418', [0, 1.69, .118]).add(R(.1, .045), col, [0, 1.52, 0], [PI / 2, 0, 0]);
  for (const [x, z, a] of [[0, .05, .4], [.07, -.02, -.3], [-.07, -.02, .1], [0, -.09, -.8]]) p.add(new T.ConeGeometry(.05, .17, 5), H, [x, 1.87, z], [a, 0, -x * 5]);
  p.add(B(.09, .5, .02, .006), col, [.12, 1.42, -.32], [1.0, .3, .3]).add(B(.08, .4, .02, .006), col, [-.04, 1.4, -.3], [.8, -.2, -.1]);
  l.add(L([[0, .04], [.09, 0], [.1, -.14], [.075, -.4], [0, -.42]]), O).add(B(.13, .13, .06, .02), col, [0, -.4, .06]).add(L([[0, 0], [.07, -.01], [.078, -.12], [.055, -.38], [0, -.38]]), O2, [0, -.4, 0]).add(C(.08, .07, .05, 8), C1, [0, -.52, 0]).add(B(.12, .1, .25, .03), '#2a1b1e', [0, -.8, .045]);
  return [p.geometry(), l.geometry()];
}
const rotor = new Part().add(B(.3, .34, .14, .03), '#2f6656', [0, 1.28, -.2]).add(C(.03, .03, .95, 6), '#2f6656', [0, 1.75, -.24]).geometry(), prop = new Part().add(B(1.7, .03, .13, .008), '#d65a2b').add(B(.13, .03, 1.7, .008), '#e0cda4').geometry();

const BLUE = '#c2502c', YEL = '#d99a2b', PUR = '#7d4a86', RED = '#a32a2a', GRN = '#b8433f';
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
      const mat = toon(), g = new T.Group(), body = new T.Group(), size = o.size || 1, h = V(...home); const [ug, lg] = geo[col] ||= model(col), legs = [-1, 1].map(s => { const l = inked(lg, mat); l.position.set(s * .1, .85, 0); l.rotation.z = s * .1; l.rotation.x = -s * .14; body.add(l); return l; }); body.add(inked(ug, mat)); body.scale.setScalar(size); g.add(body); let rot = null; if (o.fly) { body.add(inked(rotor, mat)); rot = inked(prop, mat); rot.position.set(0, 2.24, -.24); body.add(rot); }
      scene.add(g);
      const d = { i, name, max, hp: max, path, o, home: h, p: h.clone(), v: V(), r: .42 * size, h: 1.85 * size, ground: true, g, body, legs, stride: 0, mat, rot, t: i * 1.7, loose: 0, away: 0, flash: 0, hit: V(), dead: 0, lag: 1, lagT: 0, tick: 0, born: 1 };
      return d;
    });
  }
  live() { return this.list.filter(d => !d.dead); }
  hurt(d, n, dir, quiet) {
    if (d.dead) return false; d.hp -= n; d.flash = .12; d.lagT = .35; if (dir) d.hit.addScaledVector(dir, quiet ? .1 : .5);
    if (d.hp > 0) return false; d.hp = 0; d.dead = DUMMY.respawn; d.g.visible = false; const c = d.p.clone(); c.y += d.h * .5; this.fx.burst(c, 26, ['#e0cda4', '#3a2733', '#d65a2b', '#54323b'], 7, .16); this.fx.ring(c, 2.2, '#fff1cf'); this.sfx.kill(); return true;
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
const sp = d.ground || d.o.fly ? clamp(Math.hypot(d.v.x, d.v.z) / 4) : 0; d.stride += dt * (2 + sp * 9); d.legs.forEach((l, k) => { const e = k ? 1 : -1; l.rotation.x = damp(l.rotation.x, -e * .14 * (1 - sp) + Math.sin(d.stride) * e * .65 * sp + (d.ground || d.o.fly ? 0 : e * .5), 14, dt); });
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.dead || b.dead || Math.abs(a.p.y - b.p.y) > 1.5) continue; const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, l = Math.hypot(dx, dz), m = a.r + b.r; if (l < m && l > 1e-4) { const q = (m - l) / l * .25; if (a.loose > 0) { a.p.x -= dx * q; a.p.z -= dz * q; } if (b.loose > 0) { b.p.x += dx * q; b.p.z += dz * q; } } }
  }
}
