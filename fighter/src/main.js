import * as THREE from 'three';
import { createInput } from './input.js';
import { createMonster, PALETTES } from './monster.js';
import { createFighterState, MOVE, NO_INPUT, step } from './movement.js';
import { createStage } from './stage.js';

const FRAME = 1 / 60, ROUND_SECONDS = 99, FOV = 28;
const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xf0976b, 14, 60);
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

const stage = createStage(scene);
const looks = [createMonster(PALETTES.bruzzle), createMonster(PALETTES.grumbit)];
scene.add(...looks.map((m) => m.object));

let fighters, seconds, phase, phaseTime, paused = false, viewX = 0, clock = 0;

function announce(text) {
  const el = $('call');
  el.classList.remove('off', 'pop');
  if (!text) { el.classList.add('off'); return; }
  el.textContent = text;
  void el.offsetWidth; // restart the pop animation
  el.classList.add('pop');
}
function setPhase(next, text) { phase = next; phaseTime = 0; announce(text); }

function startRound() {
  fighters = [createFighterState(-1.7, 1), createFighterState(1.7, -1)];
  seconds = ROUND_SECONDS;
  paused = false;
  setPhase('ready', 'Round 1');
}
function togglePause() {
  paused = !paused;
  announce(paused ? 'Paused' : { ready: 'Round 1', fight: '', over: 'Time' }[phase]);
}

const input = createInput({ onPause: togglePause, onRestart: startRound });

function tick() {
  phaseTime += FRAME;
  if (phase === 'ready' && phaseTime > 1.1) setPhase('fight', 'Brawl!');
  if (phase === 'fight') {
    if (phaseTime > 0.7) $('call').classList.add('off');
    seconds = Math.max(0, seconds - FRAME);
    if (!seconds) setPhase('over', 'Time');
  }
  if (phase === 'over' && phaseTime > 2.5) startRound();
  step(fighters[0], fighters[1], phase === 'fight' ? input.read() : NO_INPUT);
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
  camera.lookAt(viewX, 1.5 + lift - tall * 0.9, 0);
  scene.fog.near = dist + 5;
  scene.fog.far = dist + 50;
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
  const shown = String(Math.ceil(seconds));
  if ($('timer').textContent !== shown) $('timer').textContent = shown;
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

resize();
startRound();
requestAnimationFrame(loop);

// Handy in the console while tuning.
window.brawl = { get fighters() { return fighters; }, get phase() { return phase; } };
