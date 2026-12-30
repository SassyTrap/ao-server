// The service bay: walls, bench, cart, lighting and dressing. All textures are painted at load.
import * as T from './vendor/three.module.min.js';
import { put, B, Y, S, group, plate, tube, canvas, metal, paint, art, voiceBox, clampTool, screwdriver } from './bear.js';
const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI, R = Math.random;

const blot = (c, w, h, n, col, s) => { for (let i = 0; i < n; i++) { c.globalAlpha = R() * .09; c.fillStyle = col[i % col.length]; const r = s * (.2 + R()); c.beginPath(); c.ellipse(R() * w, R() * h, r, r * (.4 + R()), R() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; };
function surf(w, h, draw, rx, ry, o) { const t = canvas(w, h, draw); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return new T.MeshStandardMaterial({ map: t, bumpMap: t, ...o }); }

export function buildRoom(scene, glowTex, headGeo) {
  const room = group(scene), out = { ids: {}, items: {} };
  const floor = surf(1024, 1024, (c, w, h) => {
    c.fillStyle = '#6b6d6c'; c.fillRect(0, 0, w, h); blot(c, w, h, 900, ['#2a2c2e', '#8d8f8c', '#3b3a36', '#a09e96'], 70); blot(c, w, h, 5000, ['#111', '#bbb'], 3);
    c.strokeStyle = '#1b1c1d'; c.lineWidth = 5; c.strokeRect(0, 0, w, h); c.lineWidth = 1.5; c.globalAlpha = .6;
    for (let i = 0; i < 6; i++) { let x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 14; k++) c.lineTo(x += (R() - .4) * 40, y += (R() - .5) * 50); c.stroke(); }
  }, 3, 3, { roughness: .62, bumpScale: 1.2, metalness: .05 });
  const wall = surf(1024, 1024, (c, w, h) => {
    c.fillStyle = '#23282a'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const q = 46 + R() * 14, X = x * 128 + (y & 1) * 64; c.fillStyle = `rgb(${q + 22},${q + 38},${q + 42})`; c.fillRect(X + 3, y * 64 + 3, 122, 58); c.fillStyle = '#ffffff10'; c.fillRect(X + 3, y * 64 + 3, 122, 5); c.fillStyle = '#00000030'; c.fillRect(X + 3, y * 64 + 55, 122, 6); if (R() < .1) { c.fillStyle = '#6d4a3c'; c.globalAlpha = .7; c.beginPath(); c.ellipse(X + R() * 100, y * 64 + 32, 10 + R() * 28, 6 + R() * 16, 0, 0, 7); c.fill(); c.globalAlpha = 1; } }
    blot(c, w, h, 500, ['#0c0e10', '#1e1a14', '#8aa'], 60);
    for (let i = 0; i < 16; i++) { const x = R() * w, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b0d0e66'); g.addColorStop(1, '#0b0d0e00'); c.fillStyle = g; c.fillRect(x, 0, 4 + R() * 26, h); }
  }, 2.2, 1.4, { roughness: .8, bumpScale: 2.5 });
  const W = 5.6, D = 5, H = 3, zb = -1.55;
  const flat = (w, h, m, x, y, z, rx = 0, ry = 0) => { const p = put(room, new T.PlaneGeometry(w, h), m, x, y, z, rx, ry); p.castShadow = false; return p; };
  flat(W, D, floor, 0, 0, zb + D / 2, -PI / 2); flat(W, H, wall, 0, H / 2, zb); flat(D, H, wall, -W / 2, H / 2, zb + D / 2, 0, PI / 2); flat(D, H, wall, W / 2, H / 2, zb + D / 2, 0, -PI / 2); flat(W, H, wall, 0, H / 2, zb + D, 0, PI);
  flat(W, D, paint('#1b1e20', .95), 0, H, zb + D / 2, PI / 2);
  const skirt = paint('#15181a', .6); put(room, B(W, .14, .03), skirt, 0, .07, zb + .015); for (const s of [-1, 1]) put(room, B(.03, .14, D), skirt, s * (W / 2 - .015), .07, zb + D / 2);
  // soft contact shadows
  const sh = canvas(128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, '#000e'); g.addColorStop(.55, '#0007'); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  const shade = (x, z, w, d) => { const p = flat(w, d, new T.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false }), x, .006 + R() * .002, z, -PI / 2); p.receiveShadow = false; };

  const steel = metal(), dark = metal('#3a4046', .5), rust = metal('#5d5148', .7, .6), green = paint('#33504b', .5, .2), wood = surf(256, 256, (c, w, h) => { c.fillStyle = '#6e4d30'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.globalAlpha = .16; c.fillStyle = i % 2 ? '#2c1b0e' : '#a37b50'; c.fillRect(0, R() * h, w, .5 + R() * 2.5); } c.globalAlpha = 1; blot(c, w, h, 60, ['#1a0f07'], 24); }, 1, 1, { roughness: .65, bumpScale: .6 });

  // service stand he sits on
  put(room, plate(.92, .74, .05, .03, .006), steel, 0, .49, -.12, PI / 2); put(room, B(.8, .06, .62), dark, 0, .435, -.12); put(room, Y(.09, .09, .4), rust, 0, .22, -.12); put(room, Y(.33, .38, .05, 32), dark, 0, .035, -.12);
  put(room, B(.1, 1.3, .06), dark, 0, 1.05, -.5); put(room, B(.5, .07, .05), dark, 0, 1.42, -.47); shade(0, .1, 1.9, 2.1);

  // back wall
  const poster = canvas(512, 720, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0f4e79'); g.addColorStop(.7, '#6fbfe0'); g.addColorStop(1, '#e9f6fb'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) art.snow(c, R() * w, R() * h * .7, 8 + R() * 18, '#ffffff55');
    c.fillStyle = '#d6eef8'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(i * 100 - 40, 560); c.lineTo(i * 100 + 20, 420 + R() * 50); c.lineTo(i * 100 + 90, 560); c.fill(); }
    c.fillStyle = '#f7f3e8'; for (const [x, y, a, b] of [[256, 560, 150, 170], [256, 350, 112, 100], [165, 268, 34, 34], [347, 268, 34, 34], [256, 392, 62, 48]]) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }
    c.fillStyle = '#17202a'; for (const [x, y, a, b] of [[214, 334, 12, 15], [298, 334, 12, 15], [256, 372, 24, 16]]) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#17202a'; c.lineWidth = 6; c.beginPath(); c.arc(256, 388, 34, .3, PI - .3); c.stroke(); c.fillStyle = '#b3242c'; c.fillRect(150, 440, 212, 38); c.fillRect(300, 460, 42, 100);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = '800 66px "Barlow Condensed",sans-serif'; c.fillText('BJORN’S', 256, 86); c.fillText('ICE PALACE', 256, 150); c.fillStyle = '#b3242c'; c.fillRect(0, 636, w, 84); c.fillStyle = '#fff'; c.font = '700 44px "Barlow Condensed",sans-serif'; c.fillText('He sings! He waves!', 256, 692);
    blot(c, w, h, 240, ['#3b2a16', '#000'], 40); c.strokeStyle = '#0003'; c.lineWidth = 3; c.strokeRect(0, 0, w, h);
  });
  put(room, new T.PlaneGeometry(.68, .95), new T.MeshStandardMaterial({ map: poster, roughness: .7 }), -.98, 1.78, zb + .012, 0, 0, .025);
  // window onto the snow
  const night = canvas(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d2742'); g.addColorStop(1, '#5d9cc4'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#0c1c2a'; for (let i = 0; i < 9; i++) { const x = i * 32 + R() * 10, y = 130 + R() * 50; c.beginPath(); c.moveTo(x - 24, h); c.lineTo(x, y); c.lineTo(x + 24, h); c.fill(); } c.fillStyle = '#d8efff'; for (let i = 0; i < 130; i++) { c.globalAlpha = R(); c.beginPath(); c.arc(R() * w, R() * h, .6 + R() * 1.8, 0, 7); c.fill(); } c.globalAlpha = 1; });
  const win = group(room, 1.12, 1.98, zb); put(win, new T.PlaneGeometry(1, .84), new T.MeshBasicMaterial({ map: night }), 0, 0, .01).castShadow = false;
  for (const x of [-.5, 0, .5]) put(win, B(.045, .92, .07), rust, x, 0, .03); for (const y of [-.44, 0, .44]) put(win, B(1.05, .045, .07), rust, 0, y, .03);
  put(win, new T.CapsuleGeometry(.035, .9, 4, 10), paint('#dfeef7', .9), 0, -.4, .05, 0, 0, PI / 2);
  // shelf of spare heads
  const sheen = new T.MeshStandardMaterial({ color: '#8f8e88', roughness: .5, metalness: .1 });
  put(room, B(1.0, .035, .3), wood, 1.18, 1.27, zb + .17); for (const x of [.8, 1.56]) put(room, B(.03, .2, .24), dark, x, 1.16, zb + .13);
  for (const [x, a, s] of [[.88, .35, .72], [1.24, -.2, .72], [1.56, -.55, .6]]) { const m = put(room, headGeo, sheen, x, 1.29, zb + .18, .06, a); m.scale.setScalar(s); }
  // breaker box and conduit
  const br = group(room, .32, 2.42, zb + .06); put(br, plate(.36, .44, .1, .02), green); put(br, plate(.3, .37, .02, .01), dark, 0, 0, .05); for (let i = 0; i < 8; i++) put(br, B(.03, .05, .025), paint(i === 5 ? '#b3242c' : '#1a1c1e'), -.08 + (i % 4) * .053, i < 4 ? .06 : -.05, .066, i === 5 ? .4 : -.2);
  const pipes = [[[-W / 2, 2.72, zb + .1], [W / 2, 2.72, zb + .1]], [[-W / 2, 2.84, zb + .13], [W / 2, 2.84, zb + .13]], [[-1.75, 0, zb + .07], [-1.75, 3, zb + .07]], [[.32, 2.6, zb + .06], [.32, 3, zb + .06]], [[2.0, 0, zb + .06], [2.0, 2.72, zb + .06]]];
  pipes.forEach(([a, b], i) => { const p = V(...a), q = V(...b), m = put(room, Y(i < 2 ? .035 : .025, i < 2 ? .035 : .025, p.distanceTo(q), 14), i % 2 ? rust : dark); m.position.copy(p).lerp(q, .5); if (Math.abs(p.x - q.x) > .1) m.rotation.z = PI / 2; });
  // drums, crates, cabinet
  for (const [x, z, h, m] of [[-2.35, -1.1, .85, paint('#7a2a24', .5, .4)], [-2.3, -.42, .85, paint('#2b4a5e', .5, .4)]]) { put(room, Y(.29, .29, h, 28), m, x, h / 2, z); for (const y of [.02, h * .34, h * .67, h]) put(room, new T.TorusGeometry(.292, .012, 8, 32), m, x, y, z, PI / 2); shade(x, z, 1, 1); }
  put(room, B(.75, 1.75, .45), green, 2.35, .875, -1.25); for (const s of [-1, 1]) { put(room, plate(.35, 1.64, .02, .01), green, 2.35 + s * .18, .88, -1.015); put(room, B(.012, .13, .02), steel, 2.35 + s * .03, .9, -.995); } shade(2.35, -1.1, 1.2, .9);
  const card = paint('#8a6a45', .9); for (const [x, y, z, w, h, d, a] of [[-1.25, .19, -1.2, .5, .38, .42, .2], [-1.2, .52, -1.22, .38, .28, .34, -.15], [2.35, 1.9, -1.25, .5, .3, .34, .1]]) { put(room, B(w, h, d), card, x, y, z, 0, a); put(room, B(.06, h + .004, d + .004), paint('#b99a68', .5), x, y, z, 0, a); } shade(-1.25, -1.15, 1, .9);
  // exit behind the player
  put(room, plate(.95, 2.1, .06, .01), paint('#39444a', .5, .4), .3, 1.05, zb + D - .04); put(room, B(.12, .03, .06), steel, -.05, 1.02, zb + D - .1);
  const ex = canvas(128, 64, (c, w, h) => { c.fillStyle = '#0c3a22'; c.fillRect(0, 0, w, h); c.fillStyle = '#b9ffd4'; c.font = '700 46px sans-serif'; c.textAlign = 'center'; c.fillText('EXIT', 64, 48); }); put(room, new T.PlaneGeometry(.36, .18), new T.MeshBasicMaterial({ map: ex }), .3, 2.3, zb + D - .03, 0, PI);

  // ---- tool cart, right ----
  const cart = group(room, .86, 0, .66); cart.rotation.y = -.78;
  put(cart, plate(.62, .46, .025, .02, .005), steel, 0, .8, 0, PI / 2); put(cart, plate(.62, .46, .02, .02, .004), dark, 0, .3, 0, PI / 2);
  for (const x of [-.29, .29]) { put(cart, B(.012, .035, .45), steel, x * 1.045, .825, 0); for (const z of [-.2, .2]) { put(cart, Y(.013, .013, .76), steel, x, .42, z); put(cart, Y(.035, .035, .025), paint('#0d0e10'), x, .036, z, 0, 0, PI / 2); } } for (const z of [-.225, .225]) put(cart, B(.61, .035, .012), steel, 0, .825, z);
  put(cart, plate(.57, .41, .006, .01, .002), paint('#24343a', .95), 0, .815, 0, PI / 2); shade(.86, .66, 1.1, 1.1);
  put(cart, B(.3, .16, .2), paint('#8e2b23', .4, .4), -.08, .39, .02); put(cart, B(.14, .02, .03), dark, -.08, .49, .02);
  const it = (id, o, x, z, y = .82, rx = 0, ry = 0, rz = 0) => { const g = group(cart, x, y, z); o.rotation.set(rx, ry, rz); g.add(o); g.userData.id = id; out.ids[id] = out.items[id] = g; o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return g; };
  for (const [id, k, x, r] of [['boxStar', 'star', -.19, .12], ['boxSnow', 'snow', .005, -.05], ['boxMoon', 'moon', .2, -.14]]) { const b = voiceBox(k); b.scale.setScalar(.76); it(id, b, x, -.1, .872, -.62, r, 0); }
  it('clamp', clampTool(), -.17, .125, .83, PI / 2, 0, -.5).scale.setScalar(1.35); it('driver', screwdriver(), .13, .13, .833, PI / 2, 0, PI / 2 + .15);

  // ---- tape bench, left ----
  const bench = group(room, -1.02, 0, .55); bench.rotation.y = .8;
  put(bench, B(.72, .045, .5), wood, 0, .78, 0); for (const x of [-.32, .32]) for (const z of [-.21, .21]) put(bench, B(.05, .76, .05), wood, x, .38, z); put(bench, B(.66, .03, .42), wood, 0, .22, 0); put(bench, B(.3, .2, .26), card, .1, .335, 0, 0, .2); shade(-1.02, .55, 1.2, 1.1);
  const deck = group(bench, 0, .8, 0); deck.userData.id = 'tape'; out.ids.tape = deck;
  put(deck, B(.42, .1, .3), paint('#8b8474', .5, .2), 0, .055, 0); put(deck, plate(.4, .28, .012, .01), dark, 0, .11, 0, PI / 2);
  out.reels = [-.1, .1].map((x, i) => { const g = group(deck, x, .128, -.035); put(g, Y(i ? .058 : .075, i ? .058 : .075, .012, 40), paint('#2b1a12', .35)); for (const y of [-.009, .009]) for (let k = 0; k < 3; k++) put(g, B(.17, .002, .026), steel, 0, y, 0, 0, k * PI / 3); put(g, new T.TorusGeometry(.085, .003, 6, 40), steel, 0, .009, 0, PI / 2); put(g, Y(.012, .012, .03), steel); return g; });
  for (let i = 0; i < 5; i++) put(deck, B(.038, .014, .028), paint(i === 0 ? '#b3242c' : '#d9d3c2', .4), -.1 + i * .05, .122, .105);
  out.vu = put(deck, S(.007, 10), new T.MeshStandardMaterial({ color: '#200', emissive: '#ff3010', emissiveIntensity: .4 }), .17, .12, .1);
  const tl = canvas(256, 64, (c, w, h) => { c.fillStyle = '#efe8d4'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3242c'; c.fillRect(0, 0, w, 12); c.fillStyle = '#23242a'; c.font = '600 30px "Barlow Condensed",sans-serif'; c.fillText('TAPE 4  VOICE BOX', 14, 48); }); put(deck, new T.PlaneGeometry(.2, .05), new T.MeshStandardMaterial({ map: tl, roughness: .8 }), -.05, .055, .1505);
  const mug = put(bench, Y(.036, .032, .085, 24), paint('#dfe6ea', .3), .28, .845, .13); put(bench, new T.TorusGeometry(.024, .006, 8, 20), mug.material, .322, .845, .13); put(bench, new T.CircleGeometry(.031, 20), paint('#1d0f07', .2), .28, .882, .13, -PI / 2);

  // ---- light ----
  scene.fog = new T.FogExp2('#0a1015', .11); scene.background = new T.Color('#070b0f');
  out.hemi = new T.HemisphereLight('#6f93ad', '#2c241d', .75); scene.add(out.hemi);
  const lamp = out.lamp = group(scene, .12, 3, .95); put(lamp, Y(.006, .006, .52, 6), dark, 0, -.26, 0).castShadow = false;
  put(lamp, new T.ConeGeometry(.2, .16, 36, 1, true), new T.MeshStandardMaterial({ color: '#2f5a50', roughness: .4, metalness: .4, side: T.DoubleSide }), 0, -.55, 0).castShadow = false;
  const bulb = out.bulb = new T.Mesh(S(.04), new T.MeshBasicMaterial({ color: '#fff0d0' })); bulb.position.y = -.6; lamp.add(bulb);
  const spr = (p, c, s, o) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: o })); m.scale.setScalar(s); p.add(m); return m; };
  out.flare = spr(lamp, '#ffd9a0', .8, .7); out.flare.position.y = -.62; const wf = spr(win, '#4f9fd8', 2.4, .28); wf.position.z = .1; const ef = spr(room, '#28e070', .8, .3); ef.position.set(.3, 2.3, zb + D - .1);
  const sp = out.spot = new T.SpotLight('#ffdcae', 34, 7, 1.02, .55, 1.6); sp.position.y = -.58; lamp.add(sp); sp.target.position.set(-.1, -2.4, -.95); lamp.add(sp.target);
  sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0006; sp.shadow.normalBias = .02; sp.shadow.radius = 4; sp.shadow.camera.near = .2; sp.shadow.camera.far = 5;
  out.moon = new T.PointLight('#59b0f0', 9, 6, 1.7); out.moon.position.set(1.15, 2.1, -.95); scene.add(out.moon);
  out.warm = new T.PointLight('#ff9d5c', 1.6, 3.5, 1.8); out.warm.position.set(-1.7, 1.7, .1); scene.add(out.warm);
  out.beam = new T.Mesh(new T.ConeGeometry(1.35, 2.35, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: 'varying float h;varying float f;void main(){h=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);f=abs(dot(n,normalize(p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform float k;varying float h;varying float f;void main(){gl_FragColor=vec4(vec3(1.,.82,.58)*k*.085*pow(h,1.6)*pow(f,2.2),1.);}' }));
  out.beam.position.set(-.04, -1.78, -.1); out.beam.rotation.x = .09; lamp.add(out.beam);
  const n = 170, dp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { dp[i * 3] = (R() - .5) * 2.4; dp[i * 3 + 1] = .5 + R() * 2; dp[i * 3 + 2] = R() * 1.8 - .3; }
  const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
  out.dust = new T.Points(dg, new T.PointsMaterial({ map: glowTex, color: '#ffe3bd', size: .012, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending })); scene.add(out.dust);
  return out;
}
