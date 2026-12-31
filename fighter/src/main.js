import * as THREE from 'three';
import { createEffects } from './effects.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createMonster, loadModel } from './monster.js';
import { createFighterState, MOVE, NO_INPUT, step } from './movement.js';
import { createStage } from './stage.js';

const FRAME = 1 / 60, ROUND_SECONDS = 99, ROUNDS_TO_WIN = 2, FOV = 28;
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf0976b, 14, 60);
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

const effects = createEffects(scene);
const NAMES = ['Bruzzle', 'Grumbit'];
let looks, stage;

let fighters, seconds, phase, phaseTime, round = 1, wins = [0, 0];
let paused = false, viewX = 0, clock = 0, freeze = 0, shake = 0, combo = 0, callText = '';

const hud = createHud();
const paintHud = () => hud.paint(fighters, wins, seconds);

function announce(text) {
  const el = $('call');
  el.classList.remove('off', 'pop');
  if (!text) { el.classList.add('off'); return; }
  el.firstElementChild.textContent = text;
  el.lastElementChild.textContent = paused ? 'P to resume, R to restart. Town map by 00amza (sketchfab.com/00amza), CC-BY-4.0, modified.' : '';
  void el.offsetWidth; // restart the pop animation
  el.classList.add('pop');
}
function setPhase(next, text) { phase = next; phaseTime = 0; callText = text; announce(text); }

function startRound() {
  fighters = [createFighterState(-1.7, 1), createFighterState(1.7, -1)];
  seconds = ROUND_SECONDS;
  paused = false;
  freeze = shake = combo = 0;
  hud.combo(0);
  input.clear();
  setPhase('ready', `Round ${round}`);
}
function startMatch() {
  if (!looks) return;
  round = 1;
  wins = [0, 0];
  startRound();
}
function onHit(hit) {
  const heavy = hit.move === 'heavy', big = heavy || hit.move === 'light3';
  freeze = hit.stop;
  shake = heavy ? 0.13 : big ? 0.07 : 0;
  const who = fighters.indexOf(hit.attacker), { x, y } = hit.target;
  const spot = new THREE.Vector3(x - hit.attacker.facing * 0.32, y + (hit.move === 'light3' ? 1.3 : heavy ? 0.85 : 1.05), 0);
  effects.hit(spot, heavy ? 0.85 : big ? 0.62 : 0.4, hit.attacker.facing);
  combo = hit.combo ? combo + 1 : 1;
  hud.combo(combo);
  if (hit.target.state === 'ko') {
    freeze = 20;
    wins[who]++;
    setPhase('over', 'K.O.!');
  }
}
function togglePause() {
  if (!looks) return;
  paused = !paused;
  announce(paused ? 'Paused' : phase === 'fight' ? '' : callText);
}

const input = createInput({ onPause: togglePause, onRestart: startMatch });

function tick() {
  phaseTime += FRAME;
  if (phase === 'ready' && phaseTime > 1.1) setPhase('fight', 'Brawl!');
  if (phase === 'fight') {
    if (phaseTime > 0.7) $('call').classList.add('off');
    seconds = Math.max(0, seconds - FRAME);
    if (!seconds) setPhase('over', 'Time');
  }
  if (phase === 'over' && phaseTime > 2.4) {
    const champion = wins.findIndex((w) => w >= ROUNDS_TO_WIN);
    if (champion >= 0) setPhase('won', `${NAMES[champion]} wins!`);
    else { round++; startRound(); }
  }
  if (phase === 'won' && phaseTime > 3) startMatch();
  effects.update(FRAME);
  shake *= 0.86;
  // Both fighters hold still for a moment on impact. Button presses wait in the input queue.
  if (freeze > 0) { freeze--; return; }
  const [player, rival] = fighters;
  if (phase !== 'fight') input.clear();
  const now = phase === 'fight' ? input.read() : NO_INPUT;
  if (now.heavy && player.stamina < 1) hud.denied();
  const hits = step(player, rival, now);
  hits.forEach(onHit);
  if (combo && rival.state !== 'hurt' && rival.state !== 'ko') { combo = 0; hud.combo(0); }
  for (let i = 0; i < 2; i++) looks[i].update(fighters[i], FRAME);
}

function frameCamera(dt) {
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  // Pull back on narrow screens so both fighters always fit.
  const dist = Math.max(9.4, (MOVE.maxGap + 1.9) / (2 * tan * camera.aspect));
  const half = dist * tan * camera.aspect;
  const limit = Math.max(0, MOVE.stageHalf + 0.9 - half);
  const mid = THREE.MathUtils.clamp((fighters[0].x + fighters[1].x) / 2, -limit, limit);
  viewX += (mid - viewX) * (1 - Math.exp(-9 * dt));
  const lift = Math.max(0, fighters[0].y - 0.5) * 0.42;
  // Tall screens look down more steeply, so the ring fills more of the view.
  const tall = THREE.MathUtils.clamp((dist - 9.4) / 14, 0, 1);
  camera.position.set(viewX, 1.95 + lift + tall * 5, dist);
  camera.lookAt(viewX, 1.5 + lift + tall * 0.75, 0);
  if (!calm && shake > 0.004) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  scene.fog.near = dist + 5;
  scene.fog.far = dist + 130;
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) togglePause(); });

let last = performance.now(), owed = 0;
function loop(time) {
  const dt = Math.min(0.1, Math.max(0, (time - last) / 1000));
  last = time;
  if (!paused) {
    clock += dt;
    // Game logic always runs at 60 Hz, whatever the display does.
    for (owed += dt; owed >= FRAME; owed -= FRAME) tick();
    frameCamera(dt);
    stage.update(calm ? 0 : clock, viewX);
  }
  paintHud();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

resize();
try {
  const [model, town] = await Promise.all([loadModel(), createStage(scene)]);
  stage = town;
  looks = [createMonster(model), createMonster(model, { inverted: true })];
  scene.add(...looks.map((m) => m.object));
  startMatch();
  requestAnimationFrame((t) => { last = t; loop(t); });
} catch (error) {
  console.error(error);
  $('call').firstElementChild.textContent = 'Could not load the game. Reload to try again.';
  $('call').style.fontSize = '32px';
}

// Handy in the console while tuning.
window.brawl = { get fighters() { return fighters; }, get phase() { return phase; }, get looks() { return looks; }, get combo() { return combo; },
  // Runs n frames by hand while paused: brawl.advance(5)
  advance(n) { while (n--) { tick(); frameCamera(FRAME); } renderer.render(scene, camera); } };
