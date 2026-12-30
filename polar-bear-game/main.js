// Player, interaction, repair steps and the consequences of getting them wrong.
import * as T from './vendor/three.module.min.js';
import { clamp, mix, smooth, setShells } from './sdf.js';
import { buildBear, voiceBox, clampTool, screwdriver } from './bear.js';
import { buildRoom } from './room.js';
import * as A from './audio.js';

const $ = i => document.getElementById(i), V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .03, 20); scene.add(cam); cam.rotation.order = 'YXZ';
const torch = new T.SpotLight('#dfeeff', 5, 5, .6, .8, 1.4); torch.position.set(.12, .08, 0); torch.target.position.set(0, -.05, -1); cam.add(torch, torch.target);
const hand = new T.Group(); cam.add(hand);

let bear, room, ready = false;
const G = { mode: 'title', step: 0, sub: 0, busy: true, strikes: 0, total: 0, held: null, lean: false };
const look = { yaw: 0, pitch: 0, ty: 0, tp: 0, lean: 0, shake: 0 };

// ---- game clock: every wait and tween runs on it, so clearing the list cancels a run cleanly ----
let jobs = [], now = 0;
const tween = (dur, fn) => new Promise(done => jobs.push({ t: 0, dur, fn, done }));
const wait = s => tween(s, () => { });
const ease = k => k * k * (3 - 2 * k);

// ---- tape and captions ----
const LINES = {
  intro: 'Hello, and thank you for staying late. This is service tape number four. Voice box replacement. The unit in front of you is Bjorn. Bjorn is switched off. And he will stay switched off, as long as you do exactly what I say, in exactly the order I say it.',
  clamp: 'First, the grounding clamp. It’s the yellow clip, on the cart to your right. Pick it up, and clip it to his left ear. His left. Not yours.',
  scarf: 'Good. Now, take off his scarf. Gently. He’s fond of it.',
  paw: 'Next, his arms. Press and hold the pad of his right paw, until you hear the arms lock. Don’t let go early.',
  latch: 'There are two latches on his chest. Open the bottom one first. Then the top. Never the top one first.',
  open: 'Now, swing the chest panel open.',
  screws: 'The old voice box is held in by four screws. Take the screwdriver from the cart, and undo them. Any order you like.',
  wires: 'There are three leads above the box. Unplug the blue one. Then, the yellow one. The red lead keeps him asleep. Do not touch the red lead.',
  stop: 'Stop. Take your hands away. If his eyes are open, touch nothing, and stay exactly where you are, until they close.',
  resume: 'There. He does that, sometimes.',
  pull: 'Now, take hold of the old voice box, and pull it out slowly. It may say something. Ignore it.',
  fetch: 'There are three new boxes on the cart. Take the one marked with a snowflake. The other two belonged to somebody else.',
  seat: 'Slide it into the empty slot. It clips in by itself, so you can leave the screws.',
  plug: 'Now the leads, in reverse. Yellow first. Then blue.',
  test: 'Press the green test button on the box. Once. Only once.',
  close: 'Lovely. He sounds just like himself. Now, close the chest panel.',
  relatch: 'And fasten the latches. Top one first, this time. Then the bottom.',
  outro: 'And that’s the job done. Collect your things, and leave by the door behind you. Oh. And if he says goodnight, don’t answer him.',
  fail: 'If you are hearing this part of the tape, please rewind, and try again.',
  b_test: 'Hello, friend! Welcome to the Ice Palace!', b_broken: 'Hel… hel… hel… hello, friend…', b_night: 'Goodnight, friend.',
};
let cap = null, lastLine = null, rolling = 0;
function caption(name, dur, cls = '') {
  const parts = LINES[name].match(/[^.!?…]+[.!?…]+/g).reduce((o, s) => { const l = o.at(-1); if (l && (l + s).length < 74) o[o.length - 1] = l + s; else o.push(s.trim()); return o; }, []);
  const n = parts.join('').length; let t = 0; cap = { t: 0, end: dur + 3.5, parts: parts.map(p => { const o = [t, p]; t += p.length / n * dur; return o; }), cls, shown: -1 };
}
function say(name) { lastLine = name; const d = A.length(name, LINES[name]); A.playTape(name); caption(name, d); rolling = d; return wait(d + .2); }
function bearSays(name) {
  const d = A.length(name, LINES[name]); A.playBear(name); caption(name, d, 'bear');
  return tween(d, k => { bear.jaw.rotation.x = k < 1 ? Math.abs(Math.sin(k * d * 13) * Math.sin(k * d * 5 + 1)) * .3 : 0; });
}
let noteT = 0; const note = (t, tip) => { $('note').textContent = t; $('note').className = 'on' + (tip ? ' tip' : ''); noteT = 2.6; };

// ---- bear state ----
const eye = { open: 0, glow: 0, red: 0, follow: 0 };
function pips() {
  [...$('calm').children].forEach((e, i) => { if (e.tagName === 'I') e.className = i >= 3 - G.strikes ? 'off' : ''; });
  const w = ['Calm', 'Uneasy', 'Stirring', 'Awake'][G.strikes]; $('calm').lastElementChild.textContent = w; $('calm').ariaLabel = `Bjorn is ${w.toLowerCase()}`;
}
const LATCH = 2.35, OPEN = -2.05;
const heldThings = {};
function hold(id) { G.held = id; for (const k in heldThings) heldThings[k].visible = k === id; }

// Each step: tape line, what counts as right, instant deadly mistakes, and the state it leaves behind.
const RED = 'You touched the red lead. It was the only thing keeping him asleep.';
const steps = [
  { line: 'intro', auto: async () => { await say('intro'); } },
  { line: 'clamp', ids: () => [G.sub ? 'earL' : 'clamp'], crit: { earR: 'That was his right ear. His left is on your right when he is facing you.' },
    act: async id => {
      if (id === 'clamp') { A.click(); room.items.clamp.visible = false; hold('clamp'); G.sub = 1; return; }
      A.clank(); await wait(.12); A.spark(); return true;
    }, done() { room.items.clamp.visible = false; bear.worn.visible = bear.strap.visible = true; hold(null); } },
  { line: 'scarf', ids: () => ['scarf'], act: async () => {
      A.cloth(); await tween(1.1, k => { const e = ease(k); bear.scarf.position.set(-.15 * e, Math.sin(k * PI) * .5 - e * 1.1, e * .95); bear.scarf.rotation.set(e * .9, 0, e * .5); bear.scarf.scale.setScalar(1 - e * .35); }); return true;
    }, done() { bear.scarf.visible = false; } },
  { line: 'paw', ids: () => ['pawR'], hold: 2.6, strict: true, crit: { pawL: 'Wrong paw. His right is on your left when he is facing you.' }, during: k => { bear.arms[0].f.rotation.x = Math.sin(k * 60) * .004; },
    act: async () => { A.clank(); A.servo(.35, .04); await tween(.35, k => { for (const a of bear.arms) a.f.rotation.x = Math.sin(k * PI) * -.05; }); return true; }, done() { for (const a of bear.arms) { a.led.material.emissiveIntensity = 2.5; a.f.rotation.x = 0; } } },
  { line: 'latch', ids: () => [G.sub ? 'latchT' : 'latchB'], crit: { latchT: 'You opened the top latch first. The spring behind the panel hit his wake switch.' },
    act: async id => { A.clank(); await tween(.35, k => { bear[id].rotation.y = ease(k) * LATCH; }); if (id === 'latchT') return true; G.sub = 1; }, done() { bear.latchT.rotation.y = bear.latchB.rotation.y = LATCH; } },
  { line: 'open', ids: () => ['door'], act: async () => { A.creak(); await tween(1.2, k => { bear.door.rotation.y = OPEN * ease(k); }); A.thunk(); return true; }, done() { bear.door.rotation.y = OPEN; bear.cav.visible = true; } },
  { line: 'screws', ids: () => G.held === 'driver' ? [0, 1, 2, 3].map(i => 'screw' + i).filter((_, i) => bear.screws[i].visible) : ['driver'], holdOn: id => id.startsWith('screw') ? .85 : 0, softHold: true,
    during: (k, id) => { const s = bear.ids[id]; s.rotation.z = -k * 14; s.position.z = .138 + k * .03; if (Math.random() < .12) A.ratchet(); }, undo: id => { const s = bear.ids[id]; s.position.z = .138; },
    act: async id => {
      if (id === 'driver') { A.click(); room.items.driver.visible = false; hold('driver'); return; }
      A.click(.5, 2600); const s = bear.ids[id]; await tween(.22, k => { s.position.z = .168 + k * .12; s.scale.setScalar(1 - k * .7); }); s.visible = false; return bear.screws.every(x => !x.visible);
    }, done() { for (const s of bear.screws) s.visible = false; room.items.driver.visible = true; hold(null); } },
  { line: 'wires', ids: () => [G.sub ? 'wy' : 'wb'], crit: { wr: RED }, act: async id => { await lead(id, 1); if (id === 'wy') return true; G.sub = 1; }, done() { setLead('wb', 1); setLead('wy', 1); } },
  { line: 'stop', crit: { '*': 'His eyes were open, and you moved.' }, auto: async () => {
      await wait(1.1); setLean(false); look.ty = 0; look.tp = .14; A.dread(); // recoil, so his eyes are in view
       A.servo(.7, .07); eye.follow = 1; room.flick = 1.2;
      await tween(.7, k => { eye.open = ease(k); eye.glow = k; bear.head.rotation.x = mix(.13, -.04, ease(k)); });
      G.frozen = true; const talk = say('stop'); await talk; await wait(1.6);
      A.servo(.6, .05); await tween(1.1, k => { eye.open = 1 - ease(k); eye.glow = 1 - k; bear.head.rotation.x = mix(-.04, .13, ease(k)); }); G.frozen = false; eye.follow = 0; await wait(.5); await say('resume'); setLean(true); look.tp = 0;
    } },
  { line: 'pull', ids: () => ['oldbox'], hold: 1.7, crit: { wr: RED }, softHold: true, during: k => { bear.old.position.z = bear.slotZ + k * .14; bear.old.rotation.z = Math.sin(k * 30) * .02; }, undo: () => tween(.2, k => { bear.old.position.z = mix(bear.old.position.z, bear.slotZ, k); }),
    act: async () => { A.clank(); const s = bearSays('b_broken'); await tween(1.2, k => { const e = ease(k); bear.old.position.set(-.1 * e, 1.078 - .02 * Math.sin(k * 40) * (1 - k), bear.slotZ + .14 + e * .16); }); await s; await tween(.5, k => { bear.old.position.y = 1.078 - k * k * .7; }); A.thunk(); return true; }, done() { bear.old.visible = false; } },
  { line: 'fetch', ids: () => ['boxSnow'], crit: { wr: RED, boxStar: 'That voice belonged to unit 2. Bjorn remembers unit 2.', boxMoon: 'That voice belonged to unit 7. He did not want to hear it again.' },
    act: async () => { A.click(); return true; }, done() { room.items.boxSnow.visible = false; hold('box'); } },
  { line: 'seat', ids: () => ['slot'], alias: { cavity: 'slot' }, crit: { wr: RED }, act: async () => { hold(null); newBox.visible = true; await tween(.7, k => { newBox.position.set(0, 1.078, bear.slotZ + .25 * (1 - ease(k))); }); A.thunk(); A.clank(); return true; }, done() { hold(null); newBox.visible = true; newBox.position.set(0, 1.078, bear.slotZ); } },
  { line: 'plug', ids: () => [G.sub ? 'wb' : 'wy'], crit: { wr: RED }, act: async id => { await lead(id, 0); if (id === 'wb') return true; G.sub = 1; }, done() { setLead('wb', 0); setLead('wy', 0); } },
  { line: 'test', ids: () => G.sub ? [] : ['btn'], crit: { wr: RED, btn2: 'Once, the tape said. You pressed it twice.' }, live: true,
    act: async () => { G.sub = 1; A.click(.5, 1200); const b = newBox.userData.btn; b.position.z = .078; await wait(.12); b.position.z = .082; eye.glow = .35; eye.open = .35; await bearSays('b_test'); eye.glow = eye.open = 0; await wait(1.2); return true; }, done() { } },
  { line: 'close', ids: () => ['door'], crit: { wr: RED, btn: 'Once, the tape said. You pressed it twice.' }, act: async () => { A.creak(); await tween(1, k => { bear.door.rotation.y = OPEN * (1 - ease(k)); }); A.thunk(); return true; }, done() { bear.door.rotation.y = 0; bear.cav.visible = false; } },
  { line: 'relatch', ids: () => [G.sub ? 'latchB' : 'latchT'], crit: { latchB: 'Top latch first, this time. The panel sprang and hit his wake switch.' }, act: async id => { A.clank(); await tween(.35, k => { bear[id].rotation.y = LATCH * (1 - ease(k)); }); if (id === 'latchB') return true; G.sub = 1; }, done() { bear.latchT.rotation.y = bear.latchB.rotation.y = 0; } },
  { line: 'outro', auto: async () => {
      await say('outro'); await wait(.8); A.powerDown(); await tween(.5, k => { power = 1 - k; }); await wait(1.6); eye.follow = 1;
      A.servo(.6, .05); await tween(.9, k => { eye.open = ease(k); eye.glow = k * 1.2; bear.head.rotation.x = mix(.13, -.05, ease(k)); }); await wait(.5); await bearSays('b_night'); await wait(1); $('black').style.opacity = 1; A.stopTape(); await wait(.8); finish();
    } },
];
const lead = (id, to) => { A.click(.6, 1500); if (to) A.spark(); const from = bear.leads[id].k; return tween(.45, k => setLead(id, mix(from, to, ease(k)))); };
const setLead = (id, k) => { bear.leads[id].k = k; bear.leads[id].set(k); };
let newBox, power = 1;

function reset() {
  jobs = []; A.stopTape(); cap = null; $('cap').className = ''; power = 1; rolling = 0; G.frozen = false; pressing = null; $('ring').hidden = true;
  Object.assign(eye, { open: 0, glow: 0, red: 0, follow: 0 }); $('black').style.opacity = 0;
  bear.root.position.set(0, 0, 0); bear.root.rotation.set(0, 0, 0); bear.head.rotation.set(.13, 0, .03); bear.head.position.set(0, 1.565, .02); bear.jaw.rotation.x = 0;
  for (const a of bear.arms) { a.a.rotation.set(0, 0, 0); a.f.rotation.set(0, 0, 0); a.led.material.emissiveIntensity = 0; }
  bear.scarf.visible = true; bear.scarf.position.set(0, 0, 0); bear.scarf.rotation.set(0, 0, 0); bear.scarf.scale.setScalar(1);
  bear.worn.visible = bear.strap.visible = false; bear.latchT.rotation.y = bear.latchB.rotation.y = bear.door.rotation.y = 0; bear.cav.visible = false;
  bear.old.visible = true; bear.old.position.set(0, 1.078, bear.slotZ); bear.old.rotation.z = 0; newBox.visible = false;
  for (const s of bear.screws) { s.visible = true; s.scale.setScalar(1); s.rotation.z = Math.random() * 3; s.position.z = .138; }
  for (const k in bear.leads) setLead(k, 0); for (const k in room.items) room.items[k].visible = true; hold(null); look.shake = 0;
}
// Rebuild the world as it stands at the start of any step: used for rewinds as well as fresh starts.
function begin(n) {
  reset(); for (let i = 0; i < n; i++) steps[i].done?.();
  G.mode = 'play'; G.strikes = 0; pips(); for (const s of ['title', 'over', 'end']) $(s).hidden = true; $('hud').hidden = false; setLean(n > 5 && n < 15); enter(n);
}
async function enter(n) {
  G.step = n; G.sub = 0; const s = steps[n]; window.claude?.hot?.snapshot?.(() => ({ step: G.mode === 'play' || G.mode === 'over' ? G.step : 0 }));
  if (s.auto) { G.busy = true; await s.auto(); if (steps[n + 1]) enter(n + 1); } else { G.busy = false; say(s.line); }
}
async function perform(id) {
  const s = steps[G.step]; G.busy = true; const over = await s.act(id);
  if (!over) { G.busy = false; return; }
  s.done(); if (s.line === 'open') setLean(true); if (s.line === 'close') setLean(false); await wait(.55); enter(G.step + 1);
}
function strike(msg) {
  G.strikes++; G.total++; pips(); A.servo(.5, .1); A.thunk(); look.shake = .25;
  if (G.strikes >= 3) return fail('He felt your hands in the wrong place once too often.');
  note(msg || (G.strikes === 1 ? 'That’s not what the tape said. He felt it.' : 'He’s stirring. One more and he wakes.')); room.flick = .5;
  const b = bear.head.rotation.x; tween(.4, k => { bear.head.rotation.z = .03 + Math.sin(k * PI * 3) * .05 * (1 - k); bear.head.rotation.x = b; eye.open = Math.sin(k * PI) * .45; eye.glow = Math.sin(k * PI) * .6; });
}

async function fail(why) {
  if (G.mode !== 'play') return; G.mode = 'dying'; G.total++; jobs = []; A.stopTape(); cap = null; $('cap').className = ''; pressing = null; $('ring').hidden = true; hold(null); G.frozen = false; setLean(false);
  G.strikes = 3; pips(); A.powerDown(); look.ty = 0; look.tp = .1; eye.follow = 1; const hx = bear.head.rotation.x;
  await tween(.35, k => { power = 1 - k; });
  await wait(.75); A.servo(.8, .12); await tween(.6, k => { eye.red = 1; eye.glow = k * 1.6; eye.open = ease(k); bear.head.rotation.x = mix(hx, -.08, ease(k)); }); await wait(.45);
  A.roar(); navigator.vibrate?.(400); look.shake = calmMotion ? 0 : 1; bear.strap.visible = bear.worn.visible = false;
  await tween(.3, k => { const e = k * k; power = .55 * k; bear.root.position.set(cam.position.x * e, -.24 * e, .7 * e); bear.root.rotation.x = .12 * e; bear.head.rotation.x = -.08 + .1 * e; bear.jaw.rotation.x = .62 * Math.min(1, k * 1.6); for (const a of bear.arms) { a.a.rotation.x = -1.1 * e; a.f.rotation.x = -.7 * e; } });
  await tween(.85, k => { bear.head.rotation.z = Math.sin(k * 60) * .06; bear.jaw.rotation.x = .56 + Math.sin(k * 45) * .1; bear.root.position.z = .7 + k * .08; });
  $('black').style.opacity = 1; await wait(1.3); look.shake = 0; G.mode = 'over'; $('hud').hidden = true; $('why').textContent = why; $('over').hidden = false; $('black').style.opacity = 0; $('retry').focus({ preventScroll: true });
  A.playTape('fail'); await wait(6); A.stopTape();
}
function finish() {
  G.mode = 'end'; $('hud').hidden = true; $('score').textContent = G.total ? `You disturbed Bjorn ${G.total} time${G.total > 1 ? 's' : ''} on the way. Try for a clean run.` : 'A clean run. Bjorn never felt a thing.'; $('end').hidden = false; $('more').focus({ preventScroll: true });
}

// ---- touching things ----
const ray = new T.Raycaster(), NEUTRAL = new Set(['cavity', 'slot', 'oldbox', 'tape', 'btn', 'newbox']);
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
const spots = () => ({ ...bear.ids, ...room.ids, btn: newBox.userData.btn, scarf: bear.scarf.children[2], wb: bear.ids.wb.children[0], wr: bear.ids.wr.children[0], wy: bear.ids.wy.children[0] });
const idOf = o => { for (; o; o = o.parent) if (o.userData.id) return o.userData.id; };
const box3 = new T.Box3(), pt = V();
const where = o => (box3.makeEmpty(), o.traverseVisible(m => { if (m.isMesh) box3.expandByObject(m, false); }), box3.getCenter(pt));
function pickAt(x, y) {
  const w = innerWidth, h = innerHeight; ray.setFromCamera(new T.Vector2(x / w * 2 - 1, 1 - y / h * 2), cam);
  const hits = ray.intersectObjects([bear.root, ...Object.values(room.ids)], true).filter(q => q.object.isMesh && shown(q.object));
  let id = hits.length ? idOf(hits[0].object) || null : null; const dist = hits[0]?.distance ?? 9;
  // Small parts get a finger-sized halo; the nearest one wins, so a near miss on red is not a hit on red.
  if (!id || id === 'bear' || id === 'cavity' || id === 'newbox' || id === 'oldbox' && !steps[G.step].ids?.().includes('oldbox')) {
    let best = 34; for (const [k, o] of Object.entries(spots())) {
      if (['bear', 'cavity', 'slot', 'oldbox', 'door', 'scarf', 'tape', 'pawL', 'pawR'].includes(k) || !shown(o) || k === 'wr') continue;
      const p = where(o).clone(), d3 = p.distanceTo(cam.position); if (id && d3 > dist + .14) continue;
      p.project(cam); if (p.z > 1) continue; const d = Math.hypot((p.x + 1) / 2 * w - x, (1 - p.y) / 2 * h - y); if (d < best) { best = d; id = k; }
    }
  }
  return id;
}
function touch(x, y, down) {
  if (G.mode !== 'play') return;
  const s = steps[G.step], id0 = pickAt(x, y), id = s.alias?.[id0] || id0;
  if (id === 'tape' && !G.frozen) { replay(); return; }
  if (G.frozen) return fail(steps[8].crit['*']);
  if (!id || s.auto) { if (s.line === 'intro' && id && !NEUTRAL.has(id)) note('Wait for the tape.', true); return; }
  if (s.live && G.sub && id === 'btn') return fail(s.crit.btn2);
  if (G.busy) return;
  const want = s.ids();
  if (want.includes(id)) {
    const h = s.hold || s.holdOn?.(id) || 0; if (h) { note(''); $('note').className = ''; pressing = { id, x, y, t: 0, need: h, s }; return 'hold'; }
    perform(id); return;
  }
  if (s.crit?.[id] && !(id.startsWith('ear') && !G.held)) return fail(s.crit[id]);
  if (s.line === 'clamp' && id.startsWith('ear')) return note('You need the yellow clamp from the cart first.', true);
  if (id === 'wr') return fail(RED);
  if (NEUTRAL.has(id)) return;
  if (s.line === 'screws' && id.startsWith('screw')) return note('You need the screwdriver from the cart.', true);
  if (id in room.items) return note('Leave that for now.', true);
  strike();
}
let pressing = null;
function release() {
  if (!pressing) return; const { id, s, t } = pressing; pressing = null; $('ring').hidden = true; s.undo?.(id);
  if (s.strict) { if (t < .4) note('Press and hold.', true); else strike('You let go too early.'); } else note('Keep holding.', true);
}
function replay() { if (G.mode === 'play' && !G.frozen && lastLine) { if (!steps[G.step].auto) say(steps[G.step].line); } }
function setLean(v) { G.lean = v; $('lean').setAttribute('aria-pressed', v); $('lean').textContent = v ? 'Step back' : 'Lean in'; }
function toggleLean() { if (G.mode !== 'play') return; if (G.frozen) return fail(steps[8].crit['*']); setLean(!G.lean); }

let ptr = null; const cv = $('c');
cv.addEventListener('pointerdown', e => { if (ptr || G.mode !== 'play') return; e.preventDefault(); cv.setPointerCapture?.(e.pointerId); ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0, t: performance.now() };
  // Holds must start on press; everything else waits for a clean tap so that looking around is always safe.
  const s = steps[G.step]; if (!G.busy && !s.auto && (s.hold || s.holdOn)) { const id = pickAt(e.clientX, e.clientY); if (s.ids().includes(id) && (s.hold || s.holdOn(id))) { touch(e.clientX, e.clientY); ptr.hold = true; } } });
cv.addEventListener('pointermove', e => { if (!ptr || e.pointerId !== ptr.id || ptr.hold) return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.m += Math.hypot(dx, dy); ptr.x = e.clientX; ptr.y = e.clientY;
  const k = cam.fov * PI / 180 / innerHeight * 1.35; look.ty = clamp(look.ty + dx * k, -1.75, 1.75); look.tp = clamp(look.tp + dy * k, -.75, .75); });
const up = e => { if (!ptr || e.pointerId !== ptr.id) return; const p = ptr; ptr = null; if (p.hold) return release(); if (e.type === 'pointerup' && p.m < 12 && performance.now() - p.t < 700) touch(e.clientX, e.clientY); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); if (Math.abs(e.deltaY) > 8 && !G.frozen && G.mode === 'play') setLean(e.deltaY < 0); }, { passive: false });
addEventListener('keydown', e => { if (e.repeat || G.mode !== 'play' || e.target.tagName === 'BUTTON' && e.key === ' ') return; if (e.key === ' ' || e.key === 'e') toggleLean(); if (e.key === 'r') replay(); });
let muted = false;
$('rep').onclick = replay; $('lean').onclick = toggleLean; $('snd').onclick = () => { muted = !muted; A.mute(muted); $('snd').setAttribute('aria-pressed', muted); $('snd').textContent = muted ? 'Muted' : 'Mute'; };
let resume = 0;
$('play').onclick = async () => { $('play').disabled = true; await Promise.race([A.unlock(), new Promise(r => setTimeout(r, 2500))]).catch(() => { }); look.ty = look.tp = 0; begin(resume); $('play').disabled = false; };
$('retry').onclick = () => { look.ty = look.tp = 0; begin(G.step); };
$('again').onclick = $('more').onclick = () => { G.total = 0; look.ty = look.tp = 0; begin(0); };
document.addEventListener('visibilitychange', () => A.sleep(document.hidden));

// ---- frame ----
let dpr = Math.min(devicePixelRatio || 1, 2), shellsN = 20;
const small = Math.min(screen.width, screen.height) < 600; if (small) { dpr = Math.min(dpr, 1.75); shellsN = 15; }
function size() { const w = innerWidth, h = innerHeight; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 76 : 58; cam.updateProjectionMatrix();
  const half = Math.tan(cam.fov * PI / 360) * .42; hand.position.set(Math.min(half * cam.aspect * .6, .24), -half * (w < h ? .4 : .55), -.42); }
addEventListener('resize', size);
let slow = 0, frames = 0;
const tune = dt => { // quality steps down until the phone keeps up
  if (++frames < 40 || dt > .4) return; slow = mix(slow, dt, .04); if (slow > .03 && frames > 90 && !G.fixedQuality) { frames = 0; slow = .016; if (dpr > 1.05) { dpr = Math.max(1, dpr - .3); size(); } else if (shellsN > 9) { shellsN -= 3; setShells(shellsN); } }
};
const e1 = V(), wp = V();
function frame(dt) {
  now += dt;
  for (const j of jobs.slice()) { if (!jobs.includes(j)) continue; j.t += dt; const k = j.dur > 0 ? Math.min(1, j.t / j.dur) : 1; j.fn(k); if (k >= 1) { jobs = jobs.filter(q => q !== j); j.done(); } }
  if (cap) { cap.t += dt; let i = cap.parts.findLastIndex(p => p[0] <= cap.t); if (i !== cap.shown) { cap.shown = i; $('cap').textContent = cap.parts[i][1]; $('cap').className = 'on ' + cap.cls; } if (cap.t > cap.end) { cap = null; $('cap').className = ''; } }
  if (noteT > 0 && (noteT -= dt) <= 0) $('note').className = '';
  if (pressing) { const p = pressing; p.t += dt; const k = Math.min(1, p.t / p.need); p.s.during?.(k, p.id); const r = $('ring'); r.hidden = false; r.style.left = p.x + 'px'; r.style.top = p.y + 'px'; r.lastElementChild.style.strokeDashoffset = 226 * (1 - k); if (k >= 1) { pressing = null; r.hidden = true; perform(p.id); } }
  rolling = Math.max(0, rolling - dt); const spin = G.mode === 'play' && rolling > 0 ? 1 : 0; for (const r of room.reels) r.rotation.y -= dt * 2.4 * spin; room.vu.material.emissiveIntensity = spin ? 1 + Math.random() * 3 : .3;

  // camera: a standing player whose weight shifts with their gaze
  const s = 1 - Math.exp(-dt * 11), title = G.mode === 'title', port = cam.aspect < 1;
  look.yaw += (look.ty - look.yaw) * s; look.pitch += (look.tp - look.pitch) * s; look.lean += ((G.lean ? 1 : 0) - look.lean) * (1 - Math.exp(-dt * 5));
  if (title) { look.yaw = Math.sin(now * .12) * .1; look.pitch = .02; }
  const yaw = look.yaw, L = look.lean * smooth(1.6, .9, Math.abs(yaw)), sway = calmMotion ? 0 : .004;
  const base = title ? (port ? -.24 : -.16) : -.16 - .1 * look.lean;
  cam.position.set(-Math.sin(yaw) * (.16 + L * .45) + (title && !port ? -.35 : 0), 1.52 - L * .16 + Math.sin(now * 1.3) * sway, 1.62 - (1 - Math.cos(yaw)) * .2 - L * .52 * Math.cos(yaw) + (title && port ? .15 : 0));
  cam.rotation.set(base + look.pitch + Math.sin(now * .9) * sway * .5, yaw, 0);
  if (look.shake > 0) { const q = look.shake * .035; cam.rotation.x += (Math.random() - .5) * q; cam.rotation.y += (Math.random() - .5) * q; cam.rotation.z = (Math.random() - .5) * q; if (G.mode === 'play') look.shake = Math.max(0, look.shake - dt); }
  hand.rotation.y = Math.sin(now * 1.1) * .03; hand.position.y += 0;

  // eyes
  for (const l of bear.lids) l.rotation.x = mix(1.42, -.62, clamp(eye.open));
  bear.eyeMat.emissive.set(eye.red ? '#ff2a10' : '#9fe0ff'); bear.eyeMat.emissiveIntensity = eye.glow * 1.6;
  for (const h of bear.halo) { h.material.opacity = eye.glow * .5 * clamp(eye.open * 2); h.material.color.set(eye.red ? '#ff2010' : '#6fc8ff'); }
  for (const e of bear.eyes) if (eye.follow) { e.getWorldPosition(wp); e1.copy(cam.position).sub(wp).applyQuaternion(bear.head.getWorldQuaternion(new T.Quaternion()).invert()); e.rotation.set(clamp(-Math.atan2(e1.y, e1.z), -.4, .4), clamp(Math.atan2(e1.x, e1.z), -.5, .5), 0); } else e.rotation.set(.1, 0, 0);

  // light
  room.flick = Math.max(0, (room.flick || 0) - dt); const f = power * (room.flick > 0 && !calmMotion ? .55 + .45 * Math.sin(now * 23) * Math.sin(now * 17) : 1 - .02 * Math.sin(now * 40) * Math.sin(now * 3.1));
  room.spot.intensity = 11.5 * f; room.bulb.material.color.setRGB(1 * f + .02, .92 * f + .02, .8 * f + .02); room.flare.material.opacity = .7 * f; room.beam.material.uniforms.k.value = f; room.warm.intensity = 2.2 * f; room.hemi.intensity = .14 + .3 * f; torch.intensity = 1.5 * (.12 + .88 * f);
  if (!calmMotion) { room.lamp.rotation.z = Math.sin(now * .9) * .018; room.lamp.rotation.x = Math.sin(now * .7) * .012; }
  room.dust.rotation.y = Math.sin(now * .05) * .3; room.dust.position.y = Math.sin(now * .11) * .12;
  bear.gears.forEach((g, i) => { g.rotation.z = Math.sin(now * .5) * .02 * (i % 2 ? 1 : -1); }); bear.led.material.emissiveIntensity = .4 + 2.4 * (Math.sin(now * 2.2) > .3 ? 1 : 0);
  gl.render(scene, cam);
}

(async () => {
  const total = 7 + A.NAMES.length; let done = 0; const btn = $('play');
  const tick = () => { done++; btn.textContent = `Setting up the workshop ${Math.min(99, Math.round(done / total * 100))}%`; };
  const breathe = () => { tick(); return new Promise(r => setTimeout(r, 0)); };
  try { await Promise.race([document.fonts?.load('700 40px "Barlow Condensed"'), new Promise(r => setTimeout(r, 1500))]); } catch { /* fallback font */ }
  const sound = A.download(tick);
  bear = await buildBear(scene, breathe); room = buildRoom(scene, bear.glowTex, bear.headGeo);
  newBox = voiceBox('snow'); newBox.userData.id = 'newbox'; newBox.userData.btn.userData.id = 'btn'; newBox.traverse(m => { if (m.isMesh) m.receiveShadow = true; }); bear.cav.add(newBox);
  heldThings.clamp = clampTool(); heldThings.clamp.rotation.set(-.3, .5, .5); heldThings.clamp.scale.setScalar(1.1); heldThings.driver = screwdriver(); heldThings.driver.rotation.set(-1.15, 0, .5); heldThings.box = voiceBox('snow'); heldThings.box.scale.setScalar(.62); heldThings.box.rotation.set(-.35, -.3, .05); for (const k in heldThings) hand.add(heldThings[k]);
  size(); setShells(shellsN); reset();
  // the room lights its own reflections
  const pm = new T.PMREMGenerator(gl); bear.root.visible = false; scene.environment = pm.fromScene(scene, .02, .1, 20, { position: V(0, 1.4, .9) }).texture; scene.environmentIntensity = .9; bear.root.visible = true; pm.dispose();
  await breathe(); await Promise.race([sound, new Promise(r => setTimeout(r, 12000))]);
  const go = d => { resume = d?.step | 0; btn.disabled = false; btn.textContent = resume ? 'Pick up where you left off' : 'Play the tape'; };
  const hot = window.claude?.hot; hot?.ready ? hot.ready(go) : go(hot?.data);
  let last = performance.now(); ready = true;
  gl.setAnimationLoop(t => { if (G.manual) return; const dt = (t - last) / 1000; last = t; tune(dt); frame(clamp(dt, 0, .1)); });
})().catch(e => { console.error(e); $('play').textContent = 'This device could not start 3D graphics'; });

window.game = { G, look, frame, begin, touch, release, steps, spots, where, cam, eye, scene, gl, get bear() { return bear; }, get room() { return room; }, get ready() { return ready; } };
