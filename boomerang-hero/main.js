// Game loop, Kite's kit, camera, input and HUD.
import * as T from './vendor/three.module.min.js';
import { V, PI, clamp, damp, mix } from './kit.js';
import { MOVE, BOOMERANG as BM, BLADE, LEAP, TORNADO as TN, GLIDE } from './tuning.js';
import { buildWorld, ray, move, floorAt, boxes } from './world.js';
import { Hero, boomerangMesh } from './hero.js';
import { Dummies } from './dummies.js';
import { FX } from './fx.js';
import * as A from './audio.js';

const $ = i => document.getElementById(i), UP = V(0, 1, 0);
const ICON = {
  boom: '<path d="M4 27C7 13 12 6 16 6s9 7 12 21l-5 1C21 19 18 15 16 15s-5 4-7 13z"/>', blade: '<path d="M27 4C17 7 11 13 9 19l4 4c7-2 12-9 14-19zM6 17l9 9M10 22l-6 6"/>',
  jump: '<path d="M16 27V8M8 15l8-8 8 8"/>', leap: '<path d="M16 20V4M9 11l7-7 7 7M4 26c3-5 7-6 12-2 5-4 9-3 12 2"/>', tor: '<path d="M4 6h24M7 12h19M10 18h13M13 23h7M15 28h2"/>', glide: '<path d="M3 11c6-7 20-7 26 0M16 7v9M16 21a3 3 0 100-.1M12 29l4-5 4 5"/>',
};
const svg = k => `<svg viewBox="0 0 32 32" aria-hidden="true">${ICON[k]}</svg>`;
$('abil').innerHTML = [['boom', 'Boomerang', `Up to ${BM.damage} damage. Comes back when it hits something or runs out of range.`], ['leap', 'Updraft', 'Slam the boomerang down and launch upward.'], ['tor', 'Tornado', 'A short throw that spins in place and drags enemies in.'], ['glide', 'Glide (passive)', 'Hold jump in the air to drift under the spinning boomerang.'], ['blade', 'Blade', 'Quick close-range cuts, ready even while the boomerang is away.']].map(([i, n, d]) => `<div>${svg(i)}<span><dt>${n}</dt><dd>${d}</dd></span></div>`).join('');
for (const [id, k, key] of [['fire', 'boom', ''], ['swap', 'blade', 'Q'], ['jump', 'glide', 'Space'], ['leap', 'leap', 'Shift'], ['tor', 'tor', 'E']]) $(id).innerHTML = `${svg(k)}<i></i><b></b><kbd>${key}</kbd>`;

const gl = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.NoToneMapping;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(70, 1, .08, 400); cam.rotation.order = 'YXZ';
const world = buildWorld(scene), fx = new FX(scene), hero = new Hero(scene), dm = new Dummies(scene, fx, A), torMesh = boomerangMesh(); torMesh.visible = false; scene.add(torMesh);

const START = V(0, .1, 10);
const P = { p: START.clone(), v: V(), r: .38, h: 1.8, ground: true, yaw: 0, pitch: -.05, weapon: 'boom', glide: false, air: 0, bladeCd: 0, leapCd: 0, torCd: 0, throwT: 9, slashT: 9, flip: false, leapT: 9 };
// boomerang: hand -> out -> back -> hand, or hand -> leap -> back -> hand
const bm = { s: 'hand', p: V(), d: V(), dist: 0, cd: 0, spin: 0, tilt: 0, roll: 0, t: 0 }, tor = { s: null, p: V(), d: V(), dist: 0, t: 0, tick: 0 };
const G = { on: false, paused: false, noCd: false, touch: false, shake: 0, kos: 0, thrown: 0, landed: 0, log: [], t: 0, sens: 1 };
const inp = { x: 0, z: 0, fire: false, jump: false, jumpHit: 0 };

let sayT = 0; const say = t => { $('say').textContent = t; $('say').className = 'on'; sayT = 1.6; };
// ---- damage ----
const nums = Array.from({ length: 18 }, () => { const e = document.createElement('div'); e.className = 'n'; e.hidden = true; $('nums').append(e); return { e, l: 0, p: V(), vx: 0 }; }); let ni = 0, hitT = 0;
function number(p, n, cls) { const q = nums[ni = (ni + 1) % nums.length]; q.p.copy(p); q.l = 1; q.vx = (Math.random() - .5) * 46; q.e.textContent = n; q.e.className = 'n ' + cls; q.e.hidden = false; }
function deal(d, n, dir, tick) {
  n = Math.min(n, Math.ceil(d.hp)); const ko = dm.hurt(d, n, dir, tick); G.log.push([G.t, n]); if (ko) G.kos++; number(V(d.p.x, d.p.y + d.h * .8, d.p.z), Math.round(n), ko ? 'k2' : tick ? 's' : '');
  hitT = ko ? .3 : tick ? hitT : .14; $('x').classList.toggle('kill', ko); return ko;
}
// ---- aiming: the camera picks the point, the weapon flies there from his hand ----
const look = V(), camDir = () => look.set(0, 0, -1).applyEuler(cam.rotation);
const mid = d => V(d.p.x, d.p.y + d.h * .55, d.p.z);
function aim(from, range) {
  const d = camDir().clone(), skip = cam.position.distanceTo(P.p); let t = Math.max(range + skip, 12); const h = ray(cam.position, d, t); if (h && h.t > skip * .6) t = h.t;
  let lock = null, best = G.touch ? .1 : .0;
  for (const q of dm.live()) { const c = mid(q), to = c.clone().sub(cam.position), al = to.dot(d); if (al < skip * .7 || al > t + 1) continue; const off = to.clone().addScaledVector(d, -al), side = Math.hypot(off.x, off.z); if (side < q.r + .1 && Math.abs(off.y) < q.h * .5) { t = Math.min(t, al); } else if (al < range + skip && off.length() / al < best) { best = off.length() / al; lock = c; } } // gentle aim help on touch only
  const pt = lock && !dm.live().some(q => mid(q).distanceTo(cam.position.clone().addScaledVector(d, t)) < 1) ? lock : cam.position.clone().addScaledVector(d, t); return pt.sub(from).normalize();
}
const hand = () => V(P.p.x + Math.cos(P.yaw) * .35, P.p.y + 1.4, P.p.z - Math.sin(P.yaw) * .35);

// ---- kit ----
function toss() {
  if (bm.s !== 'hand' || bm.cd > 0 || P.leapT < .1 || tor.s && !TN.canThrow) return false;
  bm.s = 'out'; bm.p.copy(hand()); bm.d.copy(aim(bm.p, BM.range)); bm.dist = 0; bm.t = 0; P.throwT = 0; G.thrown++; A.toss(); return true;
}
function comeBack() { bm.s = 'back'; bm.t = 0; }
function slash() {
  if (P.bladeCd > 0) return; P.bladeCd = BLADE.cooldown; P.slashT = 0; P.flip = !P.flip; A.slash(); const c = V(P.p.x, P.p.y + 1.25, P.p.z), f = camDir().clone(); fx.slash(c, P.yaw, P.pitch * .7, P.flip);
  for (const d of dm.live()) { const to = mid(d).sub(c), y = to.y; to.y = 0; const l = to.length(); if (l - d.r > BLADE.reach || Math.abs(y) > 1.7) continue; to.normalize(); const fh = V(f.x, 0, f.z).normalize(); if (l > .9 && to.dot(fh) < .45) continue; if (ray(c, to, l)) continue; deal(d, BLADE.damage, to); A.hit(); fx.burst(mid(d), 7, ['#fff', '#bff'], 5, .07); G.shake = .12; }
}
const needBoom = () => { if (bm.s === 'hand') return true; say('The boomerang has to come back first'); A.deny(); return false; };
function leap() {
  if (P.leapCd > 0) return A.deny(); if (!needBoom()) return; if (!G.noCd) P.leapCd = LEAP.cooldown;
  P.v.y = LEAP.launch; P.ground = false; P.leapT = 0; P.glide = false; bm.s = 'leap'; bm.t = 0; bm.p.copy(P.p); bm.p.y += .3; A.leap(); G.shake = .2; const f = V(P.p.x, P.p.y + .1, P.p.z); fx.ring(f, 3, '#d9fbff'); fx.ring(f, 1.8, '#fff'); for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI; fx.one(f, V(Math.cos(a) * 6, 1 + Math.random() * 2, Math.sin(a) * 6), .13, .5, i % 2 ? '#f3ead6' : '#c8fbff', 4); }
}
function tornado() {
  if (P.torCd > 0) return A.deny(); if (!needBoom()) return; if (!G.noCd) P.torCd = TN.cooldown;
  tor.s = 'fly'; tor.p.copy(hand()); tor.d.copy(aim(tor.p, TN.range)); tor.dist = 0; tor.t = 0; tor.tick = 0; P.throwT = 0; bm.cd = Math.max(bm.cd, TN.canThrow ? .3 : 0); A.cast();
}
function swap(to) { P.weapon = to || (P.weapon === 'boom' ? 'blade' : 'boom'); A.swap(); $('wep').textContent = P.weapon === 'boom' ? 'Boomerang' : 'Blade'; $('swap').firstElementChild.outerHTML = svg(P.weapon === 'boom' ? 'blade' : 'boom'); $('fire').firstElementChild.outerHTML = svg(P.weapon); $('x').classList.toggle('blade', P.weapon === 'blade'); }

function stepBoom(dt) {
  bm.t += dt; if (bm.cd > 0 && (bm.cd -= dt) <= 0 && bm.s === 'hand') A.ready();
  if (bm.s === 'out') {
    const slow = clamp((BM.range - bm.dist) / 4, .3, 1), l = BM.speed * slow * dt; bm.spin += dt * 26; const h = ray(bm.p, bm.d, l + .3, .12);
    // hit whichever comes first along this step: a dummy, or the scenery
    let near = null, nt = l; for (const d of dm.live()) { const steps = Math.max(1, Math.ceil(l / .15)); for (let i = 1; i <= steps; i++) { const t = l * i / steps; if (t > nt) break; const x = bm.p.x + bm.d.x * t - d.p.x, z = bm.p.z + bm.d.z * t - d.p.z, y = bm.p.y + bm.d.y * t; if (Math.hypot(x, z) < d.r + BM.radius && y > d.p.y - .15 && y < d.p.y + d.h + .15) { near = d; nt = t; break; } } }
    if (near && (!h || nt <= h.t + .3)) { bm.p.addScaledVector(bm.d, nt); bm.dist += nt; const f = clamp((bm.dist - BM.fullDamageRange) / (BM.range - BM.fullDamageRange)); deal(near, Math.round(mix(BM.damage, BM.farDamage, f)), bm.d); G.landed++; A.hit(); G.shake = .16; fx.burst(bm.p, 12, ['#fff', '#ffd34d', '#f0603a'], 7, .1); fx.ring(bm.p, 1.1, '#fff', bm.d); comeBack(); return; }
    if (h) { bm.p.addScaledVector(bm.d, Math.max(0, h.t - .05)); A.wall(); fx.burst(bm.p, 9, ['#e9d9b8', '#fff'], 5, .09); fx.ring(bm.p, .8, '#fff', h.n); comeBack(); return; }
    bm.p.addScaledVector(bm.d, l); bm.dist += l; if (bm.dist >= BM.range) comeBack();
  } else if (bm.s === 'back') {
    bm.spin += dt * 30; const to = hand().sub(bm.p), l = to.length(), sp = BM.returnSpeed * clamp(.25 + bm.t * 2.2) + bm.t * 12; if (l <= sp * dt + .35) { bm.s = 'hand'; bm.cd = bm.free ? 0 : BM.cooldown; bm.free = false; A.grab(); fx.burst(hand(), 4, ['#c8fbff'], 3, .06); } else bm.p.addScaledVector(to, sp * dt / l);
  } else if (bm.s === 'leap') { // spins on the ground below him, then follows him up
    bm.spin += dt * 40; const g = floorAt(P.p); bm.p.y = damp(bm.p.y, Math.max(g > -50 ? g + .25 : P.p.y - 2, P.p.y - 2.6), 14, dt); bm.p.x = P.p.x; bm.p.z = P.p.z; if (bm.t > LEAP.carry) { bm.free = true; comeBack(); }
  } else if (P.glide) bm.spin += dt * 32;
  bm.tilt = bm.s === 'out' ? clamp(bm.d.y, -.5, .5) * .5 : 0; bm.roll = bm.s === 'out' ? .16 : 0;
  A.level('fly', bm.s === 'out' || bm.s === 'back' ? .3 : 0); fx.ribbon(bm.p, bm.s === 'out' || bm.s === 'back');
}
function stepTornado(dt) {
  torMesh.visible = !!tor.s; if (!tor.s) { fx.tor.visible = false; A.level('tornado', 0); return; }
  tor.t += dt; torMesh.rotation.y += dt * 48; torMesh.position.copy(tor.p);
  if (tor.s === 'fly') { const l = TN.speed * dt, h = ray(tor.p, tor.d, l + .3, .15), hitD = dm.live().some(d => Math.hypot(tor.p.x - d.p.x, tor.p.z - d.p.z) < d.r + .5 && tor.p.y > d.p.y - .2 && tor.p.y < d.p.y + d.h + .2); if (!h) tor.p.addScaledVector(tor.d, l); tor.dist += l;
    if (h || hitD || tor.dist >= TN.range) { const f = floorAt(tor.p); tor.s = 'spin'; tor.t = 0; tor.y = f > tor.p.y - 7 ? f : tor.p.y - 1.2; tor.top = Math.max(tor.y + 1.1, tor.p.y); fx.ring(V(tor.p.x, tor.y + .1, tor.p.z), TN.radius, '#c8fbff'); } return; }
  if (tor.t >= TN.duration) { fx.burst(tor.p, 18, ['#fff', '#c8fbff'], 6, .1); fx.ring(V(tor.p.x, tor.y + .1, tor.p.z), 3, '#fff'); tor.s = null; return; }
  const u = clamp(Math.min(tor.t * 4, (TN.duration - tor.t) * 3)), c = V(tor.p.x, tor.y, tor.p.z); tor.p.y = damp(tor.p.y, tor.y + 1.1, 6, dt); fx.tor.visible = true; fx.tor.position.copy(c); fx.tu.a.value = u; for (const m of fx.layers) m.scale.set(u, .4 + .6 * u, u); fx.reach.scale.setScalar(TN.radius * u); fx.reach.material.opacity = .35 + .2 * Math.sin(tor.t * 12); A.level('tornado', .75 * u);
  tor.tick += dt; const tick = tor.tick >= .5; if (tick) tor.tick -= .5;
  for (const d of dm.live()) { const l = Math.hypot(d.p.x - c.x, d.p.z - c.z); if (l > TN.radius || d.p.y > c.y + 6 || d.p.y + d.h < c.y - .6) continue; d.pull = { c, s: TN.pull * (1.15 - l / TN.radius * .5) }; if (tick) deal(d, TN.dps / 2, null, true); }
  if (Math.random() < dt * 60) { const a = Math.random() * 7, r = 1 + Math.random() * 5; fx.one(V(c.x + Math.cos(a) * r, c.y + .2 + Math.random() * 1.5, c.z + Math.sin(a) * r), V(-Math.cos(a) * 5 - Math.sin(a) * 6, 1 + Math.random() * 3, -Math.sin(a) * 5 + Math.cos(a) * 6), .08, .6, Math.random() < .5 ? '#fff' : '#d8c199', 0); }
}
function stepPlayer(dt) {
  for (const k of ['bladeCd', 'leapCd', 'torCd']) if (P[k] > 0) { P[k] = G.noCd ? 0 : Math.max(0, P[k] - dt); if (!P[k] && k !== 'bladeCd') A.ready(); }
  P.throwT += dt; P.slashT += dt; P.leapT += dt; P.air = P.ground ? 0 : P.air + dt; inp.jumpHit -= dt;
  const m = Math.hypot(inp.x, inp.z), k = m > 1 ? 1 / m : 1, s = Math.sin(P.yaw), c = Math.cos(P.yaw), sp = P.glide ? GLIDE.speed : MOVE.speed, wx = (inp.x * c + inp.z * s) * k * sp, wz = (-inp.x * s + inp.z * c) * k * sp, a = (P.ground ? MOVE.accel : MOVE.airAccel) * dt, dx = wx - P.v.x, dz = wz - P.v.z, l = Math.hypot(dx, dz), q = l > a ? a / l : 1; P.v.x += dx * q; P.v.z += dz * q;
  if (inp.jumpHit > 0 && (P.ground || P.air < .12 && P.v.y <= 0)) { P.v.y = MOVE.jump; P.ground = false; P.air = 1; inp.jumpHit = 0; A.jump(); }
  P.v.y -= MOVE.gravity * dt; const was = P.glide; P.glide = inp.jump && !P.ground && P.v.y < 1 && bm.s === 'hand'; if (P.glide && P.v.y < -GLIDE.fall) P.v.y = Math.min(-GLIDE.fall, P.v.y + 70 * dt); if (P.glide && !was) fx.ring(V(P.p.x, P.p.y + 2.1, P.p.z), 1.1, '#fff'); A.level('glide', P.glide ? .32 : 0);
  if (P.glide && Math.random() < dt * 30) fx.one(V(P.p.x + (Math.random() - .5) * 1.4, P.p.y + 2.1, P.p.z + (Math.random() - .5) * 1.4), V(0, -2.5, 0), .045, .5, '#fff', 0);
  const vy = P.v.y, wg = P.ground; move(P, dt); if (P.ground && !wg && vy < -7) { A.land(); fx.burst(V(P.p.x, P.p.y + .1, P.p.z), 6, ['#f3ead6'], 3, .08); }
  for (const d of dm.live()) { const x = P.p.x - d.p.x, z = P.p.z - d.p.z, r = Math.hypot(x, z), n = P.r + d.r; if (r < n && r > 1e-4 && P.p.y < d.p.y + d.h && P.p.y + P.h > d.p.y) { P.p.x += x / r * (n - r); P.p.z += z / r * (n - r); } }
  if (P.p.y < -14) { respawn(); say('Back to the deck'); }
  if (inp.fire) P.weapon === 'boom' ? toss() : slash();
}
function respawn() { P.p.copy(START); P.v.set(0, 0, 0); P.yaw = 0; P.pitch = -.05; P.glide = false; if (bm.s !== 'hand') { bm.s = 'hand'; bm.cd = 0; } }

function camera(dt) {
  const port = cam.aspect < 1;
  if (!G.on) { const a = Math.sin(G.t * .25) * .3 + .25; const wide = !port; cam.position.set(START.x + Math.sin(a) * 3.3, 1.45, START.z - Math.cos(a) * 3.3); cam.lookAt(START.x, port ? .25 : 1.05, START.z); if (wide) { const r = V(1, 0, 0).applyEuler(cam.rotation); cam.position.addScaledVector(r, -.9); } return; }
  const f = V(0, 0, -1).applyEuler(new T.Euler(P.pitch, P.yaw, 0, 'YXZ')), r = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); P.cy = P.cy === undefined || Math.abs(P.cy - P.p.y) > 4 ? P.p.y : damp(P.cy, P.p.y, P.ground ? 14 : 30, dt);
  const piv = V(P.p.x, P.cy + 1.62, P.p.z); const side = port ? .45 : .75, h0 = ray(piv, r, side + .2, 0), pv = piv.addScaledVector(r, h0 ? Math.max(0, h0.t - .2) : side); const back = f.clone().negate(); back.y += .06; back.normalize(); const D = port ? 4.1 : 3.5, h = ray(pv, back, D + .25, .1), dist = h ? Math.max(.4, h.t - .15) : D; P.cd = P.cd === undefined ? dist : dist < P.cd ? dist : damp(P.cd, dist, 6, dt);
  cam.position.copy(pv).addScaledVector(back, P.cd); cam.rotation.set(P.pitch, P.yaw, 0); if (G.shake > 0) { const q = G.shake * .05; if (!calm) { cam.rotation.x += (Math.random() - .5) * q; cam.rotation.y += (Math.random() - .5) * q; } G.shake -= dt; }
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function hud(dt) {
  if (sayT > 0 && (sayT -= dt) <= 0) $('say').className = ''; if (hitT > 0) hitT -= dt; const x = $('x'); x.classList.toggle('hit', hitT > 0); x.classList.toggle('away', bm.s !== 'hand'); x.querySelector('.r').style.strokeDashoffset = 126 * (bm.s === 'hand' ? clamp(bm.cd / BM.cooldown) : 1);
  const cd = (id, v, max, on, wait) => { const e = $(id); e.children[1].style.transform = `scaleY(${clamp(v / max)})`; const s = v > 0 ? v < 1 ? v.toFixed(1) : String(Math.ceil(v)) : ''; if (e.children[2].textContent !== s) e.children[2].textContent = s; e.classList.toggle('on', !!on); e.classList.toggle('wait', !!wait); };
  const away = bm.s !== 'hand'; cd('leap', P.leapCd, LEAP.cooldown, P.leapT < .4, away); cd('tor', P.torCd, TN.cooldown, tor.s, away); cd('jump', 0, 1, P.glide); cd('swap', 0, 1); cd('fire', P.weapon === 'boom' && !away ? Math.max(0, bm.cd) : 0, BM.cooldown, 0, P.weapon === 'boom' && away);
  while (G.log.length && G.log[0][0] < G.t - 4) G.log.shift(); $('dps').textContent = Math.round(G.log.reduce((a, b) => a + b[1], 0) / 4); $('acc').textContent = `${G.kos} knockout${G.kos === 1 ? '' : 's'}${G.thrown ? `, ${Math.round(G.landed / G.thrown * 100)}% throws landed` : ''}`;
  for (const n of nums) if (n.l > 0) { n.l -= dt * 1.4; const p = n.p.clone().project(cam); n.e.hidden = n.l <= 0 || p.z > 1; const u = 1 - n.l; n.e.style.opacity = clamp(n.l * 3); n.e.style.transform = `translate(${(p.x + 1) / 2 * innerWidth + n.vx * u}px,${(1 - p.y) / 2 * innerHeight - 70 * Math.sqrt(u)}px) translate(-50%,-50%) scale(${1 + clamp(.25 - u, 0, .25) * 2.4})`; }
}
const pose = () => ({ pos: P.p, yaw: P.yaw, pitch: G.on ? P.pitch : 0, vel: P.v, ground: P.ground, glide: P.glide, leap: P.leapT < .35, boom: bm.s === 'hand' ? 'hand' : bm.s, boomPos: bm.p, spin: bm.spin, tilt: bm.tilt, roll: bm.roll, weapon: P.weapon, throwT: P.throwT, slashT: P.slashT, flip: P.flip });
function sim(dt) { if (!G.paused) { G.t += dt; if (G.on) { stepPlayer(dt); stepBoom(dt); stepTornado(dt); } dm.update(dt, P.p, cam.position); fx.update(dt); world.update(dt, P.p); } }
function frame(dt) { const n = Math.max(1, Math.ceil(dt / .0168)); for (let i = 0; i < n; i++) { sim(dt / n); } if (!G.paused) { hero.update(dt, pose()); camera(dt); if (G.on) hud(dt); } gl.render(scene, cam); }

// ---- input ----
const keys = {}, KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
const turn = (dx, dy, k) => { P.yaw -= dx * k * G.sens; P.pitch = clamp(P.pitch - dy * k * G.sens, -1.35, 1.35); };
const axes = () => { inp.x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); inp.z = (keys.b ? 1 : 0) - (keys.f ? 1 : 0); };
const live = () => G.on && !G.paused;
addEventListener('keydown', e => { if (!live()) { if (e.code === 'Escape' && G.on && !e.repeat) resume(); return; } if (KEYS[e.code]) { keys[KEYS[e.code]] = true; axes(); e.preventDefault(); } if (e.repeat) return; switch (e.code) { case 'Space': inp.jump = true; inp.jumpHit = .12; e.preventDefault(); break; case 'ShiftLeft': case 'ShiftRight': leap(); break; case 'KeyE': tornado(); break; case 'KeyQ': swap(); break; case 'Digit1': swap('boom'); break; case 'Digit2': swap('blade'); break; case 'KeyF': inp.fire = true; break; case 'Escape': pause(); } });
addEventListener('keyup', e => { if (KEYS[e.code]) { keys[KEYS[e.code]] = false; axes(); } if (e.code === 'Space') inp.jump = false; if (e.code === 'KeyF') inp.fire = false; });
const clear = () => { for (const k in keys) keys[k] = false; inp.x = inp.z = 0; inp.fire = inp.jump = false; ptrs.clear(); $('stick').firstElementChild.style.transform = ''; };
const cv = $('c'), ptrs = new Map(), lock = () => { try { cv.requestPointerLock?.()?.catch?.(() => { }); } catch { /* drag to look instead */ } };
const touchMode = () => { if (!G.touch) { G.touch = true; document.body.classList.add('touch'); homeStick(); } };
const homeStick = () => { $('stick').style.transform = `translate(${Math.min(105, innerWidth * .26)}px,${-105}px)`; };
let wasLocked = false; document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) wasLocked = true; else if (wasLocked && live()) { wasLocked = false; pause(); } });
cv.addEventListener('pointerdown', e => { if (!live()) return; e.preventDefault(); if (e.pointerType === 'mouse') { if (!document.pointerLockElement) lock(); if (e.button === 0) inp.fire = true; if (e.button === 2) tornado(); ptrs.set('m', { x: e.clientX, y: e.clientY }); return; }
  touchMode(); const left = e.clientX < innerWidth * .45 && ![...ptrs.values()].some(p => p.move); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, move: left }); if (left) $('stick').style.transform = `translate(${e.clientX}px,${e.clientY - innerHeight}px)`; });
addEventListener('pointermove', e => { if (!live()) return; if (e.pointerType === 'mouse') { if (document.pointerLockElement) turn(e.movementX, e.movementY, .0023); else if (ptrs.has('m')) { const p = ptrs.get('m'); turn(e.clientX - p.x, e.clientY - p.y, .005); p.x = e.clientX; p.y = e.clientY; } return; }
  const p = ptrs.get(e.pointerId); if (!p) return; if (p.move) { let x = e.clientX - p.x0, y = e.clientY - p.y0; const l = Math.hypot(x, y), m = l > 52 ? 52 / l : 1; x *= m; y *= m; $('stick').firstElementChild.style.transform = `translate(${x}px,${y}px)`; const dead = l < 8; inp.x = dead ? 0 : x / 52; inp.z = dead ? 0 : y / 52; } else { turn(e.clientX - p.x, e.clientY - p.y, .0062); p.x = e.clientX; p.y = e.clientY; } });
const lift = e => { if (e.pointerType === 'mouse') { if (e.button === 0) inp.fire = false; ptrs.delete('m'); return; } const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId); if (p.move) { inp.x = inp.z = 0; $('stick').firstElementChild.style.transform = ''; homeStick(); } p.up?.(); };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault()); cv.addEventListener('wheel', e => { e.preventDefault(); if (live() && Math.abs(e.deltaY) > 5 && G.t - (G.wh || 0) > .25) { G.wh = G.t; swap(); } }, { passive: false });
// Buttons fire on press, and dragging from them still turns the camera, so you can aim while attacking.
const press = (id, down, up) => $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (!live()) return; if (e.pointerType !== 'mouse') touchMode(); $(id).setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, up }); down(); if (e.pointerType === 'mouse' && up) addEventListener('pointerup', up, { once: true }); });
press('fire', () => { inp.fire = true; }, () => { inp.fire = false; }); press('jump', () => { inp.jump = true; inp.jumpHit = .12; }, () => { inp.jump = false; }); press('leap', leap); press('tor', tornado); press('swap', () => swap());
function pause() { if (!live()) return; G.paused = true; clear(); $('pause').hidden = false; $('keys').textContent = G.touch ? 'Left side moves. Drag the right side, or any button, to aim. Hold jump in the air to glide.' : 'Move WASD. Jump Space, hold to glide. Attack left click or F. Updraft Shift. Tornado E or right click. Switch weapon Q, 1, 2 or the wheel. Menu Esc.'; document.exitPointerLock?.(); A.pause(true); }
function resume() { G.paused = false; $('pause').hidden = true; A.pause(false); if (!G.touch) lock(); }
$('menu').onclick = pause; $('res').onclick = resume; $('rst').onclick = () => { dm.reset(); G.kos = G.thrown = G.landed = 0; resume(); }; $('spawn').onclick = () => { respawn(); resume(); };
const save = () => { try { localStorage.kite = JSON.stringify({ sens: G.sens }); } catch { /* private mode */ } }; try { G.sens = clamp(+JSON.parse(localStorage.kite).sens || 1, .3, 2.5); $('sens').value = G.sens; } catch { /* first visit */ }
$('sens').oninput = e => { G.sens = +e.target.value; save(); }; $('nocd').onchange = e => { G.noCd = e.target.checked; }; $('mov').onchange = e => { dm.moving = e.target.checked; }; $('snd').onchange = e => A.mute(!e.target.checked);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('blur', clear);
$('go').onclick = () => { A.unlock(); G.on = true; $('pick').hidden = true; $('hud').hidden = false; P.yaw = 0; if (matchMedia('(pointer:coarse)').matches) touchMode(); else lock(); say(G.touch ? 'Left side moves, right side aims' : 'WASD to move, click to throw, Esc for controls'); sayT = 4; window.claude?.hot?.snapshot?.(() => ({ on: 1, p: P.p.toArray(), yaw: P.yaw, noCd: G.noCd })); };

// ---- run ----
let dpr = Math.min(devicePixelRatio || 1, Math.min(screen.width, screen.height) < 600 ? 1.75 : 2);
function size() { gl.setPixelRatio(dpr); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < 1 ? 78 : 64; cam.updateProjectionMatrix(); homeStick(); } addEventListener('resize', size); size();
swap('boom'); hero.update(.5, pose()); frame(.016); $('go').textContent = 'Enter training'; $('go').disabled = false;
const boot = d => { if (d?.on) { $('go').textContent = 'Back to training'; if (Array.isArray(d.p)) P.p.fromArray(d.p); P.yaw = +d.yaw || 0; G.noCd = $('nocd').checked = !!d.noCd; } }; window.claude?.hot?.ready?.(boot);
let last = performance.now(), slow = .016, fr = 0;
gl.setAnimationLoop(t => { const dt = clamp((t - last) / 1000, 0, .1); last = t; slow = mix(slow, dt, .04); if (++fr > 100 && slow > .027 && dpr > .9) { dpr = Math.max(.9, dpr - .25); fr = 0; slow = .016; size(); if (dpr < 1.2) world.sun.shadow.mapSize.set(1024, 1024), world.sun.shadow.map?.dispose(), world.sun.shadow.map = null; } frame(dt); });
window.game = { G, P, bm, tor, inp, dm, cam, gl, scene, sim, frame, leap, tornado, swap, toss, slash, respawn, hero, world, pose };
