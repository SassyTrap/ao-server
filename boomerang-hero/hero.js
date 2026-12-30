// Kite: model, boomerang, blade and all of his procedural animation. He faces -z.
import * as T from './vendor/three.module.min.js';
import { V, PI, Part, B, C, S, K, R, L, damp, clamp, mix, toon } from './kit.js';
export const TEAL = '#16756f', DARK = '#33262f', CREAM = '#e6d3aa', CORAL = '#d65a2b', SKIN = '#c9865a', HAIR = '#4a2a22', LEATHER = '#4a2f2c', STEEL = '#cfd9d6', GOLD = '#d9a441';

// Chunky striped boomerang: a faceted wing swept along a V, apex towards +z.
export function boomerangMesh() {
  const N = 11, sec = []; for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, a = Math.abs(u), w = a > .97 ? .035 : .15 - .05 * a, x = u * .86, z = .24 - Math.pow(a, 1.25) * .62; sec.push({ c: V(x, 0, z), w, h: a > .97 ? .012 : .055, n: V(-Math.sign(u) * .55 * a, 0, -1).normalize() }); }
  const col = ['#2f9c90', TEAL, CORAL, TEAL, CREAM, TEAL, CREAM, TEAL, CORAL, TEAL, '#2f9c90'], pos = [], nor = [], g = new T.BufferGeometry(), part = new Part();
  const ringAt = s => [s.c.clone().addScaledVector(s.n, s.w), s.c.clone().setY(s.h), s.c.clone().addScaledVector(s.n, -s.w), s.c.clone().setY(-s.h)];
  for (let i = 0; i < N; i++) { const A = ringAt(sec[i]), Z = ringAt(sec[i + 1]), P = [], Q = []; for (let k = 0; k < 4; k++) { const l = (k + 1) % 4; for (const t of [[A[k], A[l], Z[l]], [A[k], Z[l], Z[k]]]) { const n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).normalize(), mid = t[0].clone().add(t[1]).add(t[2]).multiplyScalar(1 / 3).sub(sec[i].c.clone().add(sec[i + 1].c).multiplyScalar(.5)); if (n.dot(mid) < 0) { t.reverse(); n.negate(); } for (const v of t) { P.push(v.x, v.y, v.z); Q.push(n.x, n.y, n.z); } } } const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(P, 3)); s.setAttribute('normal', new T.Float32BufferAttribute(Q, 3)); part.add(s, col[i]); }
  return part.mesh();
}
export function bladeMesh() {
  const s = new T.Shape(); s.moveTo(-.035, 0); s.lineTo(.03, 0); s.quadraticCurveTo(.075, .22, .015, .47); s.quadraticCurveTo(-.03, .3, -.035, 0);
  return new Part().add(new T.ExtrudeGeometry(s, { depth: .012, bevelSize: .008, bevelThickness: .006, bevelSegments: 1 }), STEEL, [0, .08, -.006]).add(B(.13, .035, .05, .01), GOLD, [0, .07, 0]).add(K(.022, .1), LEATHER, [0, -.01, 0]).add(S(.03), GOLD, [0, -.09, 0]).mesh();
}

export class Hero {
  constructor(scene) {
    const root = this.root = new T.Group(); scene.add(root);
    const bone = (par, x, y, z, part) => { const g = new T.Group(); g.position.set(x, y, z); par.add(g); if (part) g.add(part.mesh()); return g; };
    const hips = this.hips = bone(root, 0, .98, 0, new Part().add(L([[0, -.13], [.15, -.12], [.2, -.02], [.185, .1], [0, .12]]), DARK, [0, 0, 0], [0, 0, 0], [1, 1, .74]).add(R(.187, .03), LEATHER, [0, .075, 0], [PI / 2, 0, 0], [1, .76, 1.2]).add(B(.1, .09, .04, .012), GOLD, [0, .075, -.15]).add(B(.11, .13, .08, .02), LEATHER, [.19, .0, .06], [0, .5, 0]).add(B(.1, .12, .08, .02), LEATHER, [-.18, 0, .08], [0, -.5, 0])
      .add(B(.2, .34, .025, .01), TEAL, [.12, -.17, .145], [-.12, 0, .08]).add(B(.2, .34, .025, .01), TEAL, [-.12, -.17, .145], [-.12, 0, -.08]).add(B(.21, .04, .03, .01), CORAL, [.135, -.33, .167], [-.12, 0, .08]).add(B(.21, .04, .03, .01), CORAL, [-.135, -.33, .167], [-.12, 0, -.08]));
    const torso = this.torso = bone(hips, 0, .1, 0, new Part().add(L([[0, -.02], [.165, 0], [.185, .12], [.245, .33], [.255, .43], [.19, .52], [.085, .56], [0, .57]]), '#5d3540', [0, 0, 0], [0, 0, 0], [1, 1, .66])
      .add(B(.09, .5, .05, .02), CREAM, [0, .24, -.145], [.12, 0, 0]).add(B(.15, .2, .05, .025), DARK, [.115, .36, -.155], [.14, -.2, 0]).add(B(.15, .2, .05, .025), DARK, [-.115, .36, -.155], [.14, .2, 0])
      .add(B(.075, .62, .035, .012), LEATHER, [.02, .27, .165], [0, 0, .62]).add(B(.075, .6, .035, .012), LEATHER, [0, .27, -.185], [.1, 0, -.62]).add(C(.055, .055, .05, 18), GOLD, [0, .3, .19], [PI / 2, 0, 0]).add(C(.033, .033, .06, 18), '#5ff0ff', [0, .3, .192], [PI / 2, 0, 0])
      .add(R(.13, .062), TEAL, [0, .53, .0], [PI / 2 - .15, 0, 0], [1, .85, 1]).add(R(.115, .05), '#1d8a80', [0, .59, .0], [PI / 2 + .1, 0, 0], [1, .85, 1]).add(S(.065), TEAL, [.05, .52, .14]));
    this.head = bone(torso, 0, .62, 0, new Part().add(C(.06, .07, .12), SKIN, [0, .0, 0]).add(S(.135, 24, 18), SKIN, [0, .15, -.01], [0, 0, 0], [.92, 1.12, 1]).add(S(.09), SKIN, [0, .075, -.05], [0, 0, 0], [.95, .7, .95]).add(B(.03, .05, .04, .012), SKIN, [0, .135, -.145])
      .add(S(.022), '#fff', [.05, .165, -.124]).add(S(.022), '#fff', [-.05, .165, -.124]).add(S(.012), '#0d2a33', [.05, .165, -.14]).add(S(.012), '#0d2a33', [-.05, .165, -.14]).add(B(.055, .014, .02, .005), '#c9ced2', [.05, .2, -.13], [0, 0, .12]).add(B(.055, .014, .02, .005), '#c9ced2', [-.05, .2, -.13], [0, 0, -.12]).add(B(.06, .012, .02, .004), '#6d3a26', [0, .075, -.133])
      .add(S(.147, 22, 14), HAIR, [0, .185, .025], [.25, 0, 0], [.98, .98, 1]).add(C(.15, .15, .05, 10), CREAM, [0, .222, -.0], [.12, 0, 0]).add(B(.06, .05, .02, .006), CORAL, [0, .235, -.15]).add(B(.05, .2, .02, .005), CREAM, [.03, .13, .17], [-.4, 0, .2]).add(B(.05, .17, .02, .005), CREAM, [-.04, .14, .17], [-.5, 0, -.25]).add(new T.ConeGeometry(.05, .16, 5), HAIR, [.05, .27, -.13], [-2.2, 0, .5]).add(new T.ConeGeometry(.05, .15, 5), HAIR, [-.05, .28, -.13], [-2.1, 0, -.4]).add(new T.ConeGeometry(.05, .15, 5), HAIR, [0, .34, -.05], [-.7, 0, 0]).add(new T.ConeGeometry(.07, .24, 7), HAIR, [0, .3, .1], [1.0, 0, 0]).add(new T.ConeGeometry(.06, .22, 7), HAIR, [.07, .27, .1], [1.2, 0, -.35]).add(new T.ConeGeometry(.06, .22, 7), HAIR, [-.07, .27, .1], [1.2, 0, .35]).add(new T.ConeGeometry(.06, .2, 7), HAIR, [.04, .19, .14], [1.7, 0, -.2]).add(new T.ConeGeometry(.06, .2, 7), HAIR, [-.05, .17, .14], [1.8, 0, .2]).add(S(.03), SKIN, [.128, .14, .01]).add(S(.03), SKIN, [-.128, .14, .01]));
    this.arm = {}; this.fore = {}; this.leg = {}; this.shin = {}; this.hand = {};
    for (const [k, s] of [['L', -1], ['R', 1]]) {
      const a = this.arm[k] = bone(torso, s * .275, .42, 0, new Part().add(S(.09), TEAL).add(L([[0, .03], [.075, 0], [.066, -.14], [.052, -.27], [0, -.29]]), k === 'R' ? SKIN : TEAL).add(R(.068, .014), CREAM, [0, -.09, 0], [PI / 2, 0, 0]));
      if (k === 'L') a.children[0].geometry = new Part().add(S(.115), CORAL, [-.02, .02, 0], [0, 0, 0], [1, .85, 1.1]).add(S(.1), CREAM, [-.035, -.035, 0], [0, 0, 0], [1, .8, 1.1]).add(L([[0, .03], [.075, 0], [.066, -.14], [.052, -.27], [0, -.29]]), TEAL).geometry();
      const f = this.fore[k] = bone(a, 0, -.27, 0, new Part().add(S(.055), SKIN).add(L([[0, .02], [.052, 0], [.07, -.06], [.05, -.22], [0, -.24]]), k === 'R' ? LEATHER : DARK).add(R(.066, .013), GOLD, [0, -.05, 0], [PI / 2, 0, 0]).add(R(.054, .012), GOLD, [0, -.19, 0], [PI / 2, 0, 0]).add(S(.052), SKIN, [0, -.275, 0], [0, 0, 0], [.85, 1.15, 1]).add(K(.018, .04), SKIN, [-s * .035, -.27, -.035], [.5, 0, 0]));
      this.hand[k] = bone(f, 0, -.29, 0);
      const l = this.leg[k] = bone(hips, s * .1, -.07, 0, new Part().add(L([[0, .06], [.1, .02], [.115, -.12], [.1, -.32], [.075, -.43], [0, -.45]]), DARK).add(B(.05, .16, .11, .015), LEATHER, [s * .105, -.17, 0]));
      this.shin[k] = bone(l, 0, -.42, 0, new Part().add(S(.076), DARK).add(B(.1, .12, .05, .02), CORAL, [0, .01, -.06]).add(L([[0, .02], [.075, 0], [.088, -.1], [.075, -.26], [.08, -.4], [0, -.4]]), LEATHER).add(R(.086, .016), CREAM, [0, -.08, 0], [PI / 2, 0, 0]).add(R(.078, .014), CREAM, [0, -.27, 0], [PI / 2, 0, 0]).add(B(.13, .1, .27, .035), LEATHER, [0, -.42, -.06]).add(B(.14, .04, .29, .015), DARK, [0, -.472, -.06]));
    }
    this.boom = boomerangMesh(); scene.add(this.boom); this.blade = bladeMesh(); scene.add(this.blade);
    // scarf tails: two trailing ribbons of linked points
    const N = this.N = 9; this.tails = [-1, 1].map(s => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); const col = new Float32Array(N * 6), idx = []; const c1 = new T.Color(TEAL), c2 = new T.Color(CREAM); for (let i = 0; i < N; i++) { const c = i === N - 2 ? c2 : c1; for (let k = 0; k < 2; k++) col.set([c.r, c.g, c.b], (i * 2 + k) * 3); if (i < N - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(idx);
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); m.frustumCulled = false; m.castShadow = true; scene.add(m); return { s, m, p: Array.from({ length: N }, () => V(0, 1.5, 0)) }; });
    this.t = 0; this.phase = 0; this.pose = {}; this.tw = 0;
  }
  set(k, o, x, y, z, sp, dt) { const p = this.pose[k] ||= [x, y, z]; p[0] = damp(p[0], x, sp, dt); p[1] = damp(p[1], y, sp, dt); p[2] = damp(p[2], z, sp, dt); o.rotation.set(...p); }

  // s: {pos, yaw, pitch, vel, ground, glide, leap, boom, boomPos, spin, weapon, throwT, slashT, show}
  update(dt, s) {
    this.t += dt; const { root, arm, fore, leg, shin, torso, hips, head } = this, t = this.t; root.position.copy(s.pos); root.rotation.y = s.yaw;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), f = s.vel.x * fx + s.vel.z * fz, r = s.vel.x * -fz + s.vel.z * fx, sp = Math.hypot(f, r), run = clamp(sp / 5);
    this.phase += dt * (3 + sp * 1.55); const w = Math.sin(this.phase), c = Math.cos(this.phase), q = 18, back = f < -.5 ? -1 : 1;
    const twist = sp > .5 && s.ground ? clamp(Math.atan2(-r * back, Math.abs(f)), -1, 1) : 0; this.tw = damp(this.tw, twist, 12, dt);
    hips.position.y = damp(hips.position.y, .98 - .035 * run + (s.ground ? Math.abs(c) * .05 * run : 0) + (s.ground ? Math.sin(t * 2) * .006 : 0), 25, dt);
    this.set('hips', hips, s.glide ? -.22 : -.1 * run * back, this.tw, 0, 14, dt);
    this.set('torso', torso, s.glide ? .02 : clamp(s.pitch, -.7, .7) * .45 - .05 * run, -this.tw + (s.weapon === 'boom' ? -.12 : .1), 0, 16, dt);
    this.set('head', head, clamp(s.pitch, -.7, .7) * .45, .1, 0, 16, dt);
    if (s.ground) { const a = .85 * run * back; this.set('lL', leg.L, w * a, 0, -.05, 30, dt); this.set('lR', leg.R, -w * a, 0, .05, 30, dt); this.set('sL', shin.L, -Math.max(0, c * back) * 1.35 * run - .08, 0, 0, 30, dt); this.set('sR', shin.R, -Math.max(0, -c * back) * 1.35 * run - .08, 0, 0, 30, dt); }
    else if (s.glide) { const d = Math.sin(t * 3) * .08; this.set('lL', leg.L, -.35 + d, 0, -.08, 8, dt); this.set('lR', leg.R, -.1 - d, 0, .08, 8, dt); this.set('sL', shin.L, -.55, 0, 0, 8, dt); this.set('sR', shin.R, -.9, 0, 0, 8, dt); }
    else { const up = s.vel.y > 0; this.set('lL', leg.L, up ? .75 : .3, 0, -.06, 12, dt); this.set('lR', leg.R, up ? -.25 : -.1, 0, .06, 12, dt); this.set('sL', shin.L, up ? -1.2 : -.45, 0, 0, 12, dt); this.set('sR', shin.R, up ? -.5 : -.6, 0, 0, 12, dt); }
    // arms
    const aim = clamp(s.pitch, -.9, .9); let R_ = [.35 - w * .25 * run, 0, .28], Rf = .85, L_ = [.1 + w * .75 * run, 0, -.16], Lf = .45 + .5 * run, k = 14;
    if (s.weapon === 'blade') { R_ = [.75, -.1, .22]; Rf = 1.0; L_ = [.35 + w * .4 * run, 0, -.25]; Lf = .9; }
    if (s.glide) { R_ = [PI - .12, 0, .1]; Rf = .1; L_ = [.25, 0, -.7]; Lf = .3; k = 16; }
    else if (s.leap) { R_ = [-.3, 0, .3]; Rf = .15; L_ = [2.3, 0, -.5]; Lf = .3; k = 26; }
    else if (s.throwT < .32) { const u = s.throwT / .32; R_ = u < .25 ? [2.4 + aim, 0, .5] : [1.45 + aim - u * .5, .5, -.35]; Rf = u < .25 ? .7 : .1; L_ = [-.3, 0, -.4]; k = 45; torso.rotation.y += Math.sin(u * PI) * .5; }
    else if (s.slashT < .34) { const u = s.slashT / .34; R_ = [1.5 + aim, 0, mix(.95, -.95, clamp(u * 1.9))]; if (s.flip) R_[2] *= -1; Rf = .25; k = 60; torso.rotation.y += (s.flip ? -1 : 1) * mix(-.35, .5, clamp(u * 1.6)) * (1 - u * .4); }
    this.set('aR', arm.R, ...R_, k, dt); this.set('fR', fore.R, Rf, 0, 0, k, dt); this.set('aL', arm.L, ...L_, k, dt); this.set('fL', fore.L, Lf, 0, 0, k, dt);
    root.updateMatrixWorld(true);
    // where the weapons are
    const b = this.boom, M = new T.Matrix4(), at = (g, pos, rot) => { M.compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), V(1, 1, 1)).premultiply(g.matrixWorld); }; b.scale.setScalar(1);
    if (s.boom === 'hand') {
      if (s.glide) { this.hand.R.getWorldPosition(b.position); b.position.y += .1; b.rotation.set(Math.sin(t * 5) * .05, s.spin, 0); }
      else { s.weapon === 'boom' ? at(this.hand.R, [.07, 0, .2], [0, PI, PI / 2]) : at(torso, [0, .3, .235], [PI / 2, 0, 0]); M.decompose(b.position, b.quaternion, b.scale); }
    } else { b.position.copy(s.boomPos); b.rotation.set(s.tilt || 0, s.spin, s.roll || 0); }
    s.weapon === 'blade' ? at(this.hand.R, [0, 0, -.02], [-PI / 2, 0, 0]) : at(leg.L, [-.13, -.12, 0], [PI, PI / 2, 0]); M.decompose(this.blade.position, this.blade.quaternion, this.blade.scale);
    // scarf
    for (const q of this.tails) { const p = q.p; p[0].set(q.s * .06, .5, .16).applyMatrix4(torso.matrixWorld); const sway = V(-fx, 0, -fz);
      if (p[1].distanceTo(p[0]) > 3) for (let i = 1; i < this.N; i++) p[i].copy(p[0]).addScaledVector(sway, i * .1);
      for (let i = 1; i < this.N; i++) { const v = p[i]; v.addScaledVector(sway, dt * (1.1 + Math.sin(t * 5 + i * .8 + q.s) * .7)); v.y -= dt * (1.5 - run * .9) - Math.sin(t * 8 - i) * .003 * (1 + run * 2); v.x += Math.sin(t * 6.5 - i * .9 + q.s) * .004 * (1 + run * 2); const d = v.clone().sub(p[i - 1]); const l = d.length() || 1; v.copy(p[i - 1]).addScaledVector(d, .125 / l); }
      const a = q.m.geometry.attributes.position; for (let i = 0; i < this.N; i++) { const wd = .055 + i * .006; a.setXYZ(i * 2, p[i].x - fz * wd, p[i].y, p[i].z + fx * wd); a.setXYZ(i * 2 + 1, p[i].x + fz * wd, p[i].y, p[i].z - fx * wd); } a.needsUpdate = true; q.m.geometry.computeVertexNormals(); }
  }
}
