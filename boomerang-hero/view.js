// First-person arm and held weapon, drawn in their own pass so they never clip into walls.
import * as T from './vendor/three.module.min.js';
import { V, PI, Part, B, C, K, clamp, damp, mix } from './kit.js';
import { boomerangMesh, bladeMesh, TEAL, DARK, CREAM, SKIN, LEATHER } from './hero.js';
const G1 = '#33211f', G2 = '#4a302c';
export class View {
  constructor() {
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(60, 1, .02, 10); this.scene.add(new T.HemisphereLight('#c6d2ff', '#8d6a62', 1.9)); const s = new T.DirectionalLight('#ffe2b4', 2.9); s.position.set(-1, 2.2, 1.6); this.scene.add(s);
    // local +z runs back towards the elbow
    const p = new Part(); p.add(B(.115, .1, .12, .02), G1, [0, .005, .03]).add(B(.125, .06, .09, .02), G2, [0, .045, .03]);
    for (let i = 0; i < 4; i++) p.add(B(.115 - i * .006, .026, .04, .008), SKIN, [-.012, .034 - i * .028, -.04], [0, .12, 0]).add(B(.05, .025, .05, .008), SKIN, [-.066, .034 - i * .028, -.018], [0, -.3, 0]); p.add(B(.034, .04, .1, .01), SKIN, [.052, .055, -.035], [0, .25, .3]);
    p.add(B(.125, .115, .055, .015), CREAM, [0, 0, .11], [.12, 0, .1]).add(B(.12, .11, .13, .02), G1, [0, 0, .19]).add(B(.135, .125, .05, .015), CREAM, [0, 0, .25], [-.12, 0, -.08]).add(B(.105, .1, .11, .02), SKIN, [0, 0, .32]).add(C(.085, .115, .5, 7), TEAL, [0, 0, .6], [PI / 2, .3, 0]).add(C(.095, .095, .05, 7), '#1d8a80', [0, 0, .37], [PI / 2, .3, 0]);
    this.arm = p.mesh(); this.boom = boomerangMesh(); this.blade = bladeMesh(); this.grp = new T.Group(); this.grp.add(this.arm, this.boom, this.blade); this.scene.add(this.grp);
    this.F = V(.17, -.3, -.75); this.E = V(.55, -.8, -.2); this.t = 0; this.kick = 0; this.lx = this.ly = 0; this.had = true; this.show = 1; this.w = 'boom';
  }
  update(dt, s, aspect) {
    this.t += dt; const t = this.t, has = s.boom === 'hand', sp = Math.hypot(s.vel.x, s.vel.z) / 6, run = s.ground ? clamp(sp) : 0; if (has && !this.had) this.kick = 1; this.had = has; this.kick = damp(this.kick, 0, 9, dt);
    if (this.w !== s.weapon) { this.w = s.weapon; this.show = 0; } this.show = damp(this.show, 1, 11, dt);
    let F = [.17, -.29, -.76], E = [.52, -.82, -.2], k = 13; const boom = s.weapon === 'boom'; if (!boom) { F = [.27, -.24, -.7]; E = [.52, -.82, -.15]; } else if (!has) { F = [.3, -.36, -.7]; }
    if (s.glide) { F = [.32, .2, -.8]; E = [.82, -.72, -.45]; } else if (s.leap) { F = [.16, -.52, -.62]; E = [.4, -.5, 0]; k = 25; }
    else if (s.throwT < .3) { const u = s.throwT / .3; F = u < .35 ? [.5, .0, -.62] : [mix(.1, .22, u), mix(-.1, -.28, u), mix(-1.02, -.8, u)]; E = [.6, -.6, -.25]; k = 34; }
    else if (s.slashT < .34 && !boom) { const u = clamp(s.slashT / .2), a = s.flip ? 1 - u : u; F = [mix(.55, -.35, a), mix(.12, -.22, u), -.78]; E = [.55, -.75, -.2]; k = 40; }
    this.F.set(...F.map((v, i) => damp(this.F.getComponent(i), v, k, dt))); this.E.set(...E.map((v, i) => damp(this.E.getComponent(i), v, k, dt))); this.arm.position.copy(this.F); this.arm.lookAt(this.E);
    const b = this.boom; b.visible = has && (boom || s.glide); b.scale.setScalar(.47); this.blade.visible = !boom && !s.glide;
    if (s.glide) { b.position.set(this.F.x, this.F.y + .09, this.F.z); b.rotation.set(.12, s.spin, 0); } else { b.position.copy(this.F).add(V(-.03, .05, -.02)); b.rotation.set(.98 + this.kick * .5, .1, .2 + this.kick * .4); b.translateZ(-.1); }
    this.blade.position.copy(this.F).add(V(-.01, .0, -.05)); this.blade.scale.setScalar(1.12); const sw = s.slashT < .34 ? (s.flip ? -1 : 1) * Math.sin(clamp(s.slashT / .3) * PI) : 0; this.blade.rotation.set(-.55 - Math.abs(sw) * .7, .2, .38 + sw * 1.1);
    // sway behind the look direction, bob with footsteps
    const dy = Math.atan2(Math.sin(s.yaw - (this.py ?? s.yaw)), Math.cos(s.yaw - (this.py ?? s.yaw))), dp = s.pitch - (this.pp ?? s.pitch); this.py = s.yaw; this.pp = s.pitch; this.lx = damp(this.lx + dy * .16, 0, 9, dt); this.ly = damp(this.ly + dp * .16, 0, 9, dt);
    const n = clamp(aspect / 1.35, .42, 1), g = this.grp; g.position.set(clamp(this.lx, -.08, .08) + Math.sin(t * 9) * .012 * run + (1 - n) * .06, -(1 - n) * .3 - clamp(this.ly, -.06, .06) + Math.abs(Math.cos(t * 9)) * .014 * run + Math.sin(t * 1.7) * .004 - clamp(s.vel.y * .004, -.04, .04) - this.kick * .03 - (1 - this.show) * .5, -(1 - n) * 1.05 + this.kick * .05); g.rotation.z = this.lx * .5;
    this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
  }
}
