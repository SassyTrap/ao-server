// Small modelling kit: colour shapes, bake them into one mesh, add an ink outline.
import * as T from './vendor/three.module.min.js';
export const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt));
export const S = (r, w = 9, h = 7) => new T.SphereGeometry(r, w, h), C = (a, b, h, s = 9) => new T.CylinderGeometry(a, b, h, s), K = (r, h) => new T.CapsuleGeometry(r, h, 2, 7), R = (r, t, a = 2 * PI) => new T.TorusGeometry(r, t, 5, 12, a);
export const L = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 9);
export function B(w, h, d, b = .02) { // bevelled box
  const s = new T.Shape(), x = w / 2 - b, y = h / 2 - b; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(d - 2 * b, .001), bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 1 }); g.translate(0, 0, -d / 2 + b); return g;
}
// Pixel-art surface: chunky texels computed in the shader, faded out with distance so they never shimmer.
// Material kinds: 0 mottled, 1 brick, 2 stone blocks, 3 planks, 4 painted steel, 5 paving.
export function pixel(texels, o = {}) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...o }); m.customProgramCacheKey = () => 'px' + texels;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float mt;varying float vm;varying vec3 wp;varying vec3 wn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;wn=normal;vm=mt;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vm;varying vec3 wp;varying vec3 wn;float hs(vec2 p){p=mod(p,512.);return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an=abs(wn);vec2 uv=an.y>.6?wp.xz:an.x>an.z?wp.zy:wp.xy;const float T=${texels.toFixed(1)};vec2 fw=fwidth(uv)*T;float w=max(fw.x,fw.y),f=clamp(1.7-w,0.,1.),g=clamp(1.6-w*.3,0.,1.);
      vec2 t=floor(uv*T+.001);float k=1.+f*((hs(t)-.5)*.15+(hs(floor(t/vec2(1.,4.)))-.5)*.12)+g*(hs(floor(t/6.)+9.)-.5)*.09;float j=0.;
      if(vm>.5&&vm<1.5){float r=floor(t.y/4.),x=t.x+mod(r,2.)*5.;j=step(mod(t.y,4.),.5)+step(mod(x,10.),.5);k+=g*(hs(vec2(floor(x/10.),r))-.5)*.26;k*=1.-.2*min(j,1.)*g;}
      else if(vm>1.5&&vm<2.5){float r=floor(t.y/9.),x=t.x+mod(r,2.)*9.;j=step(mod(t.y,9.),.5)+step(mod(x,18.),.5);k+=g*(hs(vec2(floor(x/18.),r)+3.)-.5)*.14;k*=1.-.2*min(j,1.)*g;}
      else if(vm>2.5&&vm<3.5){float r=floor(t.y/5.);j=step(mod(t.y,5.),.5);k+=g*(hs(vec2(r,floor(t.x/26.+r*.37)))-.5)*.2+f*(hs(vec2(floor(t.x/7.),t.y))-.5)*.16;k*=1.-.32*j*g;}
      else if(vm>4.5){vec2 q=floor(t/28.);j=max(step(mod(t.x,28.),.5),step(mod(t.y+mod(q.x,2.)*14.,28.),.5));q=vec2(floor(t.x/28.),floor((t.y+mod(floor(t.x/28.),2.)*14.)/28.));k+=(hs(q+5.)-.5)*.15*g;k*=1.-.3*j*g;}
      diffuseColor.rgb*=k;`);
  };
  return m;
}
export const WORLD = pixel(14), TOON = pixel(34), toon = () => pixel(34);
export class Part {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.k = 0; }
  as(k) { this.k = k; return this; }
  add(g, col, pos = [0, 0, 0], rot = [0, 0, 0], sc = 1) {
    g = g.index ? g.toNonIndexed() : g; const m = new T.Matrix4().compose(V(...pos), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(sc) ? V(...sc) : V(sc, sc, sc)); g.applyMatrix4(m);
    const c = new T.Color(col), P = g.attributes.position.array, N = g.attributes.normal.array, flip = m.determinant() < 0;
    for (let i = 0; i < P.length; i += 9) for (const k of flip ? [0, 6, 3] : [0, 3, 6]) { this.p.push(P[i + k], P[i + k + 1], P[i + k + 2]); this.n.push(N[i + k], N[i + k + 1], N[i + k + 2]); this.c.push(c.r, c.g, c.b); this.m.push(this.k); }
    return this;
  }
  geometry() {
    const g = new T.BufferGeometry(); for (const [k, a] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3));
    g.setAttribute('mt', new T.Float32BufferAttribute(this.m, 1));
    return g;
  }
  mesh(mat = TOON) { return inked(this.geometry(), mat); }
}
export function inked(g, mat = TOON) { const m = new T.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m; }
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

// Low-res painted texture with hard pixels.
export function pix(w, h, draw) { const t = canvas(w, h, (c, W, H) => { c.imageSmoothingEnabled = false; draw(c, W, H); const d = c.getImageData(0, 0, W, H), a = d.data; for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0; c.putImageData(d, 0, 0); }); t.magFilter = T.NearestFilter; t.anisotropy = 1; return t; }
// House emblem: a square spiral stood on its corner.
export function emblem(c, x, y, r, col) { c.save(); c.translate(x, y); c.rotate(PI / 4); c.strokeStyle = col; c.lineWidth = r * .24; c.lineCap = 'butt'; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(-r * .85, r * .4); for (const [a, b] of [[-.85, -.85], [.85, -.85], [.85, .85], [-.35, .85], [-.35, -.3], [.35, -.3], [.35, .35], [.05, .35]]) c.lineTo(a * r, b * r); c.stroke(); c.restore(); }
