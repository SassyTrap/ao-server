// Particles, trails, rings and the tornado.
import * as T from './vendor/three.module.min.js';
import { V, PI, clamp, L } from './kit.js';
const COL = new T.Color(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
export class FX {
  constructor(scene) {
    this.scene = scene; this.n = 260; this.i = 0; this.ps = Array.from({ length: this.n }, () => ({ l: 0, m: 1, p: V(), v: V(), s: 0, g: 9 }));
    this.mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), this.n); this.mesh.frustumCulled = false; for (let i = 0; i < this.n; i++) this.mesh.setColorAt(i, COL.set('#fff')); scene.add(this.mesh);
    this.rings = Array.from({ length: 10 }, () => { const m = new T.Mesh(new T.RingGeometry(.8, 1, 40), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })); m.visible = false; scene.add(m); return { m, l: 0, r: 1 }; });
    // boomerang ribbon trail
    const N = this.N = 16; this.trail = []; const g = this.tg = new T.BufferGeometry(), a = new Float32Array(N * 2), ix = []; for (let i = 0; i < N; i++) { a[i * 2] = a[i * 2 + 1] = 1 - i / (N - 1); if (i < N - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('k', new T.BufferAttribute(a, 1)); g.setIndex(ix);
    const tm = c => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: new T.Color(c) } }, vertexShader: 'attribute float k;varying float f;void main(){f=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float f;void main(){gl_FragColor=vec4(c,f*f*.6);\n#include <colorspace_fragment>\n}' });
    this.tm = new T.Mesh(g, tm('#d6f2ff')); this.tm.frustumCulled = false; scene.add(this.tm);
    // blade arc
    const sg = new T.RingGeometry(1.0, 2.1, 30, 1, .35, PI - .7), sk = new Float32Array(sg.attributes.position.count); for (let i = 0; i < sk.length; i++) sk[i] = Math.sin((i % 31) / 30 * PI) * (i > 30 ? 1 : .1); sg.setAttribute('k', new T.BufferAttribute(sk, 1)); sg.rotateX(-PI / 2); this.arc = new T.Mesh(sg, tm('#e8feff')); this.arc.visible = false; this.arcT = 1; scene.add(this.arc);
    // tornado
    const t = this.tor = new T.Group(); t.visible = false; scene.add(t); this.tu = { t: { value: 0 }, a: { value: 1 } }; const prof = k => { const o = []; for (let i = 0; i <= 20; i++) { const u = i / 20; o.push([(.35 + 2.1 * Math.pow(u, 1.35)) * k, u * 5.4]); } return o; };
    this.layers = [[1, 1, '#ffffff'], [.72, -1.4, '#2fb3c4'], [1.22, .7, '#d8c9a4']].map(([k, sp, c]) => { const m = new T.Mesh(L(prof(k)), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...this.tu, c: { value: new T.Color(c) }, sp: { value: sp } }, vertexShader: 'uniform float t;varying vec2 u;void main(){u=uv;vec3 p=position;float h=p.y;p.x+=sin(h*1.1+t*5.)*.16*h*.5;p.z+=cos(h*1.3+t*4.)*.16*h*.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float t,a,sp;uniform vec3 c;varying vec2 u;void main(){float s=sin((u.x*3.+u.y*2.2+t*1.5*abs(sp))*6.2832)*.5+.5,q=sin((u.x*7.-u.y*5.+t*2.6)*6.2832+sin(u.y*20.))*.5+.5;float v=ceil(smoothstep(.45,.95,s*.65+q*.4)*3.)/3.*smoothstep(0.,.08,u.y)*smoothstep(1.,.65,u.y);gl_FragColor=vec4(c,min(1.,v*a*1.05+a*.1*smoothstep(1.,.5,u.y)));\n#include <colorspace_fragment>\n}' })); t.add(m); return m; });
    this.reach = new T.Mesh(new T.RingGeometry(.97, 1, 64), new T.MeshBasicMaterial({ color: '#c8fbff', transparent: true, opacity: .7, depthWrite: false })); this.reach.rotation.x = -PI / 2; this.reach.position.y = .05; t.add(this.reach);
  }
  one(p, v, s, l, c, g = 9) { const q = this.ps[this.i]; q.p.copy(p); q.v.copy(v); q.s = s; q.l = q.m = l; q.g = g; this.mesh.setColorAt(this.i, COL.set(c)); this.mesh.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.n; }
  burst(p, n, cols, sp, s) { for (let i = 0; i < n; i++) { const a = Math.random() * 7, u = Math.random() * 1.4 - .4; this.one(p, V(Math.cos(a), u, Math.sin(a)).multiplyScalar(sp * (.4 + Math.random() * .6)), s * (.4 + Math.random() * .6), .35 + Math.random() * .4, cols[i % cols.length]); } }
  ring(p, r, c, face) { const q = this.rings.find(x => x.l <= 0) || this.rings[0]; q.l = 1; q.r = r; q.m.visible = true; q.m.position.copy(p); q.m.material.color.set(c); face ? q.m.lookAt(p.clone().add(face)) : q.m.rotation.set(-PI / 2, 0, 0); }
  slash(p, yaw, pitch, flip) { this.arc.position.copy(p); this.arc.rotation.set(pitch, yaw, flip ? .35 : -.35, 'YXZ'); this.arcT = 0; this.arc.visible = true; }
  ribbon(p, on) { if (on) { this.trail.unshift(p.clone()); if (this.trail.length > this.N) this.trail.pop(); } else this.trail.pop(); this.tm.visible = this.trail.length > 1; if (!this.tm.visible) return; const a = this.tg.attributes.position; for (let i = 0; i < this.N; i++) { const q = this.trail[Math.min(i, this.trail.length - 1)], w = .26 * (1 - i / this.N), n = this.trail[Math.min(i + 1, this.trail.length - 1)], dx = q.x - n.x, dz = q.z - n.z, l = Math.hypot(dx, dz) || 1; a.setXYZ(i * 2, q.x - dz / l * w, q.y, q.z + dx / l * w); a.setXYZ(i * 2 + 1, q.x + dz / l * w, q.y, q.z - dx / l * w); } a.needsUpdate = true; }
  update(dt) {
    for (let i = 0; i < this.n; i++) { const q = this.ps[i]; if (q.l > 0) { q.l -= dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); } const s = q.l > 0 ? q.s * q.l / q.m : 0; M.compose(q.p, Q.setFromEuler(E.set(q.l * 9, q.l * 7, 0)), V(s, s, s)); this.mesh.setMatrixAt(i, M); } this.mesh.instanceMatrix.needsUpdate = true;
    for (const q of this.rings) if (q.l > 0) { q.l -= dt * 2.6; q.m.visible = q.l > 0; q.m.scale.setScalar(q.r * (1 - q.l * q.l) + .05); q.m.material.opacity = Math.max(0, q.l) * .85; }
    this.arcT += dt * 5; this.arc.visible = this.arcT < 1; this.arc.scale.setScalar(.85 + this.arcT * .25); this.tu.t.value += dt;
  }
}
