import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { World, TIMES, AREA } from './world.js';
import { Effects } from './fx.js';
import { Director } from './events.js';
import { RaceDay } from './race.js';
import { Person, disposeBubbles } from './people.js';
import { Acro } from './acro.js';
import { el, sheet, CSS } from './ui.js';
import DOWNLOADABLE from './roster.json';

const BUILT_IN = { Acro };
const DEFAULT_CAST = ['Acro', 'Shiroko', 'Hoshino', 'Serika'];
const MAX_CAST = 4; // one per lane
const PHOTO_SIZE = 1280; // long side, in pixels
const FRAME = 1 / 30; // 30 fps keeps phones cool

const remember = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`tinytown.${key}`)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(`tinytown.${key}`, JSON.stringify(value)); } catch { /* private mode */ } },
};
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const plural = (n) => `${n} photo${n === 1 ? '' : 's'}`;

export class App {
  // `page` is set by the standalone page: { roster, saveFile }. It can't share or
  // download photos the normal way, and there is nothing underneath to close to.
  constructor(onClose, page = null) {
    this.onClose = onClose; this.page = page;
    this.roster = [...Object.keys(BUILT_IN), ...(page?.roster || DOWNLOADABLE)];
    this.people = []; this.photos = []; this.loading = new Map(); this.failed = new Set();
    let saved = remember.get('cast', DEFAULT_CAST);
    // Introduce Acro once to towns saved before he moved in.
    if (Array.isArray(saved) && !remember.get('metAcro', false) && !saved.includes('Acro')) saved = ['Acro', ...saved];
    remember.set('metAcro', true);
    this.cast = (Array.isArray(saved) ? saved : DEFAULT_CAST).filter((n) => this.roster.includes(n)).slice(0, MAX_CAST);
    this.time = TIMES[remember.get('time', 'Day')] ? remember.get('time', 'Day') : 'Day';
    this.host = el('div');
    this.root = this.host.attachShadow({ mode: 'open' });
    this.root.adoptedStyleSheets = [sheet(CSS)];
    this.autoEvents = remember.get('events', true) !== false;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.touched = performance.now();
    this.mode = 'race';
    this.raceDay = new RaceDay(this, remember);
    this.buildUi();
    try { this.buildScene(); } catch (e) { this.host.remove(); throw e; }
    document.documentElement.append(this.host);
    this.pageOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    // Keep the page underneath from reacting to typing and taps in here.
    for (const t of ['keydown', 'keyup', 'keypress', 'click', 'touchstart', 'touchmove', 'touchend', 'wheel']) this.host.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    this.resize();
    this.raceDay.enter();
    this.onResize = () => this.resize();
    addEventListener('resize', this.onResize);
    this.syncCast();
    this.last = performance.now();
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  // --- Screen -------------------------------------------------------------

  buildUi() {
    this.canvas = el('canvas', { class: 'view' });
    this.status = el('div', { class: 'status', 'aria-live': 'polite' });
    this.bar = el('div', { class: 'bottom' },
      el('button', { onclick: () => this.show('people') }, 'People'),
      this.timeButton = el('button', { onclick: () => this.nextTime() }, this.time),
      this.eventButton = el('button', { onclick: () => this.startEvent() }, 'Event'),
      el('button', { class: 'main', onclick: () => this.startPhoto() }, 'Photo'),
      this.albumButton = el('button', { onclick: () => this.show('album') }, 'Album'));

    this.box = el('div', { class: 'box', hidden: true });
    this.crop = el('div', { class: 'crop', hidden: true }, this.box);
    this.photoBar = el('div', { class: 'bottom', hidden: true },
      el('button', { onclick: () => this.snap() }, 'Whole view'),
      this.everyoneButton = el('button', { onclick: () => this.snapEveryone() }, 'Everyone'),
      el('button', { class: 'main', onclick: () => this.endPhoto() }, 'Done'));
    this.dragToCrop();

    this.search = el('input', { type: 'search', placeholder: 'Search characters', 'aria-label': 'Search characters', oninput: () => this.drawPeople() });
    this.peopleList = el('div', { class: 'list' });
    this.peopleNote = el('p');
    this.peoplePanel = el('div', { class: 'panel', hidden: true },
      el('div', { class: 'row' }, el('h2', { class: 'grow' }, 'Pick up to four'), el('button', { onclick: () => this.show(null) }, 'Close')),
      this.peopleNote, this.search, this.peopleList,
      this.autoButton = el('button', { onclick: () => { this.autoEvents = !this.autoEvents; remember.set('events', this.autoEvents); this.drawPeople(); } }));

    this.albumList = el('div', { class: 'list' });
    this.albumNote = el('p');
    this.shareButton = el('button', { class: 'main grow', onclick: () => this.share() }, 'Send');
    this.saveButton = el('button', { class: 'grow', onclick: () => this.save() }, 'Save');
    this.deleteButton = el('button', { onclick: () => this.deletePicked() }, 'Delete');
    this.albumPanel = el('div', { class: 'panel', hidden: true },
      el('div', { class: 'row' }, el('h2', { class: 'grow' }, 'Album'), el('button', { onclick: () => this.show(null) }, 'Close')),
      this.albumNote, this.albumList,
      el('div', { class: 'row' }, this.shareButton, this.saveButton, this.deleteButton));

    // Shown while an event plays
    this.cineTitle = el('div', { class: 'title' }); this.cineBig = el('div', { class: 'big' }); this.cineLine = el('p', { 'aria-live': 'polite' }); this.cineFade = el('div', { class: 'fade' });
    this.cine = el('div', { class: 'cine', hidden: true }, this.cineBig, this.cineFade, this.cineTitle,
      el('div', { class: 'band' }, this.cineLine, el('div', { class: 'row' },
        this.cineSnap = el('button', { class: 'main', onclick: () => this.snapEvent() }, 'Photo'), el('button', { onclick: () => { this.director.stop(); this.eventWait = 90; } }, 'Skip'))));
    this.app = el('div', { class: 'app' }, this.canvas, this.crop, this.cine,
      this.topBar = el('div', { class: 'top' }, this.status, this.raceButton = el('button', { class: 'main', onclick: () => this.setMode('race') }, 'Race'), this.closeButton = el('button', { onclick: () => this.close() }, 'Close')),
      ...this.raceDay.screens, this.bar, this.photoBar, this.peoplePanel, this.albumPanel);
    if (this.page) { this.closeButton.remove(); this.shareButton.remove(); this.saveButton.className = 'main grow'; }
    this.root.append(this.app);
  }

  show(panel) {
    this.peoplePanel.hidden = panel !== 'people';
    this.albumPanel.hidden = panel !== 'album';
    this.panel = panel; this.layout();
    if (panel === 'people') this.drawPeople();
    if (panel === 'album') this.drawAlbum();
  }

  // --- Events -------------------------------------------------------------

  // What the Director may do to the screen
  cinema() {
    return {
      open: (title, names) => {
        this.cine.hidden = false; this.layout();
        this.cineTitle.replaceChildren(el('b', {}, title), names); this.cineTitle.classList.remove('go'); void this.cineTitle.offsetWidth; this.cineTitle.classList.add('go');
        this.cineLine.replaceChildren(); this.cineBig.textContent = '';
      },
      close: () => { this.cine.hidden = true; this.layout(); this.eventWait = Math.max(this.eventWait, 35 + Math.random() * 20); },
      caption: (name, text) => this.cineLine.replaceChildren(...(name ? [el('b', {}, name), ' '] : []), text),
      big: (text) => { if (this.cineBig.textContent === text) return; this.cineBig.textContent = text; this.cineBig.classList.remove('go'); void this.cineBig.offsetWidth; this.cineBig.classList.add('go'); },
      fade: (k) => { this.cineFade.style.opacity = k; },
    };
  }

  startEvent(name) {
    if (this.director.on) return;
    if (!this.people.length) { this.say('Someone has to be here first. Add people in People.'); return; }
    this.director.start(name);
  }

  // Events start by themselves when nobody has touched the screen for a bit.
  maybeEvent(dt) {
    if (this.mode === 'race' || !this.autoEvents || this.director.on || this.loading.size || !this.bar || this.bar.hidden) return;
    this.eventWait -= dt;
    if (this.eventWait <= 0 && performance.now() - this.touched > 8000) this.startEvent();
  }

  async snapEvent() {
    this.cineSnap.disabled = true;
    try { await this.shoot({ x: 0, y: 0, w: this.w, h: this.h }); this.cine.classList.remove('flash'); void this.cine.offsetWidth; this.cine.classList.add('flash');  } catch (e) { this.cineLine.textContent = `That photo failed (${e.message}).`; }
    this.cineSnap.disabled = false;
  }

  dim(k) {
    const t = TIMES[this.time], f = 1 - k;
    this.hemi.intensity = t.hemi * (1 - k * 0.62); this.sun.intensity = t.power * f;
    this.sky.material.color.setRGB(f * 0.95 + 0.05, f * 0.93 + 0.07, f * 0.82 + 0.18);
    this.scene.fog.color.set(t.low).multiply(this.sky.material.color);
    const face = new THREE.Color(t.face).multiplyScalar(1 - k * 0.3);
    this.people.forEach((p) => p.setTint(face));
  }

  setMode(mode) {
    if (this.mode === mode || this.director.on) return;
    if (this.mode === 'race') this.raceDay.leave();
    this.mode = mode; this.followed = null;
    if (mode === 'race') this.raceDay.enter(); else { this.home(); this.eventWait = 20; }
    this.layout();
  }

  // Decides which bars and sheets are on screen
  layout() {
    const race = this.mode === 'race', { stage, shown } = this.raceDay, open = !!this.panel, watching = this.director.on;
    if (stage !== 'end') this.raceDay.shown = false;
    this.bar.hidden = race || open || watching || this.shooting;
    this.topBar.hidden = watching || (race && stage !== 'lobby');
    this.raceButton.hidden = race || this.shooting;
    this.raceDay.lobby.hidden = !race || stage !== 'lobby' || open;
    this.raceDay.hud.hidden = !race || stage === 'lobby' || stage === 'off' || (stage === 'end' && shown);
    this.raceDay.results.hidden = !race || stage !== 'end' || !shown;
  }

  shuffleCast() {
    const others = this.roster.filter((n) => !this.cast.includes(n)), next = [];
    while (next.length < MAX_CAST && others.length) next.push(...others.splice(Math.floor(Math.random() * others.length), 1));
    this.failed.clear(); this.cast = next; remember.set('cast', next); this.syncCast(); this.raceDay.castChanged();
  }

  say(text, ms = 3500) { this.notice = text; this.noticeUntil = performance.now() + ms; this.drawStatus(); }

  drawStatus() {
    let name = '', text;
    if (this.notice && performance.now() < this.noticeUntil) text = this.notice;
    else if (this.mode === 'race' && this.people.length && !this.loading.size) text = 'Tap a racer to bet on them.';
    else if (this.shooting) text = 'Drag a box around what you want.';
    else if (this.followed) { name = this.followed.name; text = ` is ${this.followed.status}`; }
    else if (this.loading.size) {
      const [who, amount] = [...this.loading][0];
      text = `Loading ${who}${amount ? ` ${Math.round(amount * 100)}%` : ''}`;
    } else if (!this.people.length) text = this.failed.size ? 'No one could be loaded. Check your connection, then open People to try again.' : 'No one is here. Add someone in People.';
    else text = 'Tap someone to follow them.';
    if (this.statusText === name + text) return;
    this.statusText = name + text;
    this.status.replaceChildren(...(name ? [el('b', {}, name)] : []), text);
  }

  // --- Scene ----------------------------------------------------------------

  buildScene() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#ffffff', 24, 66);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 160);

    this.sky = new THREE.Mesh(new THREE.SphereGeometry(100, 20, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true, depthWrite: false, fog: false }));
    this.sky.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.sky.geometry.attributes.position.count * 3), 3));
    this.hemi = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.position.set(-10, 18, 13.5); this.sun.target.position.set(0, 0, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -14.5, right: 14.5, top: 12, bottom: -12, near: 1, far: 45 });
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sky, this.hemi, this.sun, this.sun.target);
    this.world = new World(this.scene);
    this.fx = new Effects(this.scene);
    this.director = new Director(this, this.cinema()); this.eventWait = 20;
    // The buildings never move, so their shadows are drawn once and reused.
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.controls = new OrbitControls(this.camera, this.canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, minDistance: 1.8, maxDistance: 30, minPolarAngle: 0.25, maxPolarAngle: 1.42, screenSpacePanning: false, rotateSpeed: 0.7 });
    this.home();
    this.controls.addEventListener('change', () => { this.moved = true; });
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.say('The phone ran out of graphics memory. Close and open the town again, with fewer people.', 1e9); });
    this.watchTaps();
    this.app.addEventListener('pointerdown', () => { this.touched = performance.now(); });
    this.setTime(this.time);
    this.quality = 1; this.slow = 0; this.clock = 0; this.debt = 0;
  }

  home() {
    const tall = innerHeight > innerWidth;
    this.controls.target.set(0, 0.3, -0.6);
    this.controls.target.y = 1.2;
    if (tall) this.camera.position.set(9.5, 8, 16.5); else this.camera.position.set(6, 6.2, 11.5);
  }

  resize() {
    this.w = innerWidth; this.h = innerHeight;
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75) * this.quality);
    this.renderer.setSize(this.w, this.h, false);
  }

  setTime(name) {
    this.time = name;
    remember.set('time', name);
    const t = TIMES[name], top = new THREE.Color(t.top), low = new THREE.Color(t.low), c = new THREE.Color();
    const { position, color } = this.sky.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      c.lerpColors(low, top, THREE.MathUtils.smoothstep(position.getY(i) / 100, 0.02, 0.6));
      color.setXYZ(i, c.r, c.g, c.b);
    }
    color.needsUpdate = true;
    this.scene.fog.color.set(t.low); this.sky.material.color.set('#ffffff');
    this.hemi.color.set(t.sky); this.hemi.groundColor.set(t.ground); this.hemi.intensity = t.hemi;
    this.sun.color.set(t.sun); this.sun.intensity = t.power;
    this.world.setTime(name);
    this.people.forEach((p) => p.setTint(t.face));
    this.timeButton.textContent = name;
  }
  nextTime() { const names = Object.keys(TIMES); this.setTime(names[(names.indexOf(this.time) + 1) % names.length]); }

  tick(now) {
    if (this.closed) return;
    this.raf = requestAnimationFrame(this.tick);
    const passed = Math.min((now - this.last) / 1000, 0.25);
    if (passed < FRAME - 0.004 || this.lost) return;
    this.last = now;
    if (!this.shooting) { this.maybeEvent(passed); this.advance(Math.min(passed, 0.1)); }
    this.render();
    this.drawStatus();
    this.tuneQuality(passed);
  }

  advance(real) {
    const acting = this.director.on || this.mode === 'race', dt = this.mode === 'race' ? this.raceDay.update(real) : acting ? real * this.director.rate : real; // events can slow time
    this.clock += dt;
    this.world.update(this.clock, dt, this.people);
    if (this.director.on) this.director.update(dt);
    for (const p of this.people) p.update(dt, this.people);
    this.fx.update(dt);
    if (acting) return;
    if (this.followed) {
      const p = this.followed.group.position, t = this.controls.target, k = 1 - Math.exp(-4 * dt);
      const dx = (p.x - t.x) * k, dy = (0.55 - t.y) * k, dz = (p.z - t.z) * k;
      t.x += dx; t.y += dy; t.z += dz;
      this.camera.position.x += dx; this.camera.position.y += dy; this.camera.position.z += dz;
      if (this.closeIn) {
        const gap = this.camera.position.distanceTo(t);
        if (gap > 4.5) this.camera.position.lerp(t, (1 - 4.4 / gap) * k); else this.closeIn = false;
      }
    }
    this.controls.target.clamp({ x: AREA.x0, y: 0.2, z: AREA.z0 }, { x: AREA.x1, y: 1.6, z: AREA.z1 });
    this.controls.update();
  }

  render(camera = this.camera) {
    this.world.cutaway(camera.position);
    this.renderer.render(this.scene, camera);
  }

  // If the phone can't keep up, lower the resolution rather than stutter.
  tuneQuality(passed) {
    if (this.shooting || this.loading.size) { this.slow = 0; return; }
    this.slow = passed > 0.045 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 25 && this.quality > 0.45) { this.quality *= 0.8; this.slow = 0; this.resize(); }
  }

  // --- Tapping people and places ----------------------------------------------

  watchTaps() {
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => { down = down || !e.isPrimary ? { multi: true } : { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
    this.canvas.addEventListener('pointercancel', () => { down = null; });
    this.canvas.addEventListener('pointerup', (e) => {
      const d = down;
      if (e.isPrimary) down = null;
      if (d && !d.multi && e.timeStamp - d.t < 400 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) this.tap(e.clientX, e.clientY);
    });
  }

  tap(x, y) {
    if (this.director.on || this.mode === 'race') return;
    const v = new THREE.Vector3();
    let best = null;
    for (const p of this.people) {
      v.copy(p.group.position); v.y += 0.5; v.project(this.camera);
      if (v.z > 1) continue;
      const near = Math.hypot(((v.x + 1) / 2) * this.w - x, ((1 - v.y) / 2) * this.h - y);
      const size = (0.55 / this.camera.position.distanceTo(p.group.position)) * this.h / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
      if (near < Math.max(size, 26) && (!best || near < best.near)) best = { p, near };
    }
    if (best) {
      if (this.followed !== best.p) { this.followed = best.p; this.closeIn = true; }
      best.p.poke();
      return;
    }
    if (!this.followed) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1), v);
    if (hit && hit.x > AREA.x0 && hit.x < AREA.x1 && hit.z > AREA.z0 && hit.z < AREA.z1) this.followed.order({ x: hit.x, z: hit.z });
    else this.followed = null; // tapped the sky
  }

  // --- Cast -------------------------------------------------------------------

  drawPeople() {
    const query = this.search.value.trim().toLowerCase();
    this.autoButton.textContent = `Events start on their own: ${this.autoEvents ? 'on' : 'off'}`;
    this.peopleNote.textContent = `${this.cast.length} of ${MAX_CAST}. ${this.page ? 'The userscript version has over 200 more.' : 'Each new person is a one-time download of about 5 MB.'}`;
    const names = this.roster.filter((n) => n.toLowerCase().includes(query)).sort((a, b) => this.cast.includes(b) - this.cast.includes(a));
    this.peopleList.replaceChildren(...names.map((n) => {
      const on = this.cast.includes(n);
      return el('button', { 'aria-pressed': String(on), disabled: !on && this.cast.length >= MAX_CAST, onclick: () => this.toggle(n) }, this.failed.has(n) ? `${n} (failed, tap to retry)` : n);
    }), ...(names.length ? [] : [el('p', {}, 'No character by that name.')]));
  }

  toggle(name) {
    if (this.failed.has(name)) this.failed.delete(name);
    else if (this.cast.includes(name)) this.cast = this.cast.filter((n) => n !== name);
    else if (this.cast.length < MAX_CAST) this.cast = [...this.cast, name];
    remember.set('cast', this.cast);
    const scroll = this.peopleList.scrollTop;
    this.drawPeople();
    this.peopleList.scrollTop = scroll;
    this.syncCast();
  }

  // One at a time: loading several at once is what makes phones run out of memory.
  async syncCast() {
    for (const p of [...this.people]) {
      if (this.cast.includes(p.name)) continue;
      if (this.followed === p) this.followed = null;
      if (this.director.on && (this.director.cast.includes(p) || this.director.extras.includes(p))) this.director.finish();
      this.people.splice(this.people.indexOf(p), 1);
      p.dispose(); this.raceDay.castChanged();
    }
    if (this.syncing) return;
    this.syncing = true;
    for (;;) {
      const name = this.cast.find((n) => !this.failed.has(n) && !this.people.some((p) => p.name === n));
      if (!name || this.closed) break;
      this.loading.set(name, 0);
      try {
        const person = await (BUILT_IN[name] || Person).load(name, this.world, (f) => this.loading.set(name, f));
        if (this.closed || !this.cast.includes(name)) person.dispose();
        else {
          person.setTint(TIMES[this.time].face);
          this.scene.add(person.group);
          person.update(0.001, this.people);
          this.people.push(person); this.people.sort((a, b) => this.cast.indexOf(a.name) - this.cast.indexOf(b.name)); this.raceDay.castChanged();
        }
      } catch (e) {
        console.error('[Tiny Town]', name, e);
        this.failed.add(name);
        this.say(`${name} couldn't be loaded (${e.message}).`, 6000);
        if (!this.peoplePanel.hidden) this.drawPeople();
      }
      await wait(50);
      this.loading.delete(name);
    }
    this.syncing = false;
    if (!this.closed) this.raceDay.castChanged();
  }

  // --- Photos -------------------------------------------------------------------

  startPhoto() {
    this.shooting = true;
    this.notice = null;
    this.crop.hidden = this.photoBar.hidden = false;
    this.closeButton.hidden = true; this.layout();
    this.everyoneButton.disabled = !this.people.length;
  }
  endPhoto() {
    this.shooting = false;
    this.crop.hidden = this.photoBar.hidden = true;
    this.closeButton.hidden = false; this.layout();
  }

  dragToCrop() {
    let from = null, rect = null;
    const place = (e) => {
      const x = Math.max(0, Math.min(e.clientX, this.w)), y = Math.max(0, Math.min(e.clientY, this.h));
      rect = { x: Math.min(from.x, x), y: Math.min(from.y, y), w: Math.abs(x - from.x), h: Math.abs(y - from.y) };
      Object.assign(this.box.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` });
    };
    this.crop.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; from = { x: e.clientX, y: e.clientY }; this.crop.setPointerCapture(e.pointerId); place(e); this.box.hidden = false; });
    this.crop.addEventListener('pointermove', (e) => { if (from && e.isPrimary) place(e); });
    const stop = (take) => { const r = rect; from = rect = null; this.box.hidden = true; if (take && r && r.w > 24 && r.h > 24) this.snap(r); };
    this.crop.addEventListener('pointerup', (e) => { if (from && e.isPrimary) stop(true); });
    this.crop.addEventListener('pointercancel', () => stop(false));
  }

  // Renders just the chosen part of the view at full photo size, so a small crop stays sharp.
  async shoot(rect, camera = this.camera) {
    const scale = PHOTO_SIZE / Math.max(rect.w, rect.h);
    const w = Math.max(1, Math.round(rect.w * scale)), h = Math.max(1, Math.round(rect.h * scale));
    const out = el('canvas', { width: w, height: h });
    camera.setViewOffset(rect.fullW || this.w, rect.fullH || this.h, rect.x, rect.y, rect.w, rect.h);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.render(camera);
    out.getContext('2d').drawImage(this.canvas, 0, 0);
    camera.clearViewOffset();
    this.resize();
    this.render();
    const blob = await new Promise((r) => { out.toBlob(r, 'image/jpeg', 0.92); });
    if (!blob) throw new Error('out of memory');
    // Thumbnails are canvases because strict sites block images made by scripts.
    const small = 260 / Math.max(w, h), thumb = el('canvas', { width: Math.ceil(w * small), height: Math.ceil(h * small) });
    thumb.getContext('2d').drawImage(out, 0, 0, thumb.width, thumb.height);
    this.keep(blob, thumb);
  }

  keep(blob, thumb) {
    const photo = { blob, thumb, picked: true, name: `town-${Date.now()}-${this.photos.length + 1}.jpg` };
    // Plain strings can cross from one userscript's sandbox to another; blobs can't.
    const reader = new FileReader();
    reader.onload = () => window.dispatchEvent(new CustomEvent('tinytown:photo', { detail: reader.result }));
    reader.readAsDataURL(blob);
    this.photos.push(photo);
    this.albumButton.textContent = `Album (${this.photos.length})`;
    if (!this.albumPanel.hidden) this.drawAlbum();
  }

  async snap(rect = { x: 0, y: 0, w: this.w, h: this.h }) {
    try {
      await this.shoot(rect);
      this.crop.classList.remove('flash'); void this.crop.offsetWidth; this.crop.classList.add('flash');
      this.say(`Got it. ${plural(this.photos.length)} in the album.`, 2000);
    } catch (e) { this.say(`That photo failed (${e.message}).`); }
  }

  // One portrait of each person, from the front if nothing is in the way.
  async snapEveryone() {
    this.everyoneButton.disabled = true;
    try {
      for (const p of [...this.people]) {
        const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 160);
        const target = p.group.position.clone(); target.y = 0.56 + p.model.position.y + p.body.position.y;
        for (const angle of [0.35, -0.35, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2, Math.PI]) {
          const a = p.group.rotation.y + angle;
          camera.position.set(target.x + Math.sin(a) * 2.5, 1.0, target.z + Math.cos(a) * 2.5);
          if (this.world.sees(camera.position, target)) break;
        }
        camera.lookAt(target);
        camera.updateMatrixWorld();
        await this.shoot({ x: 0, y: 0, w: 100, h: 100, fullW: 100, fullH: 100 }, camera);
      }
      this.say(`Took a portrait of everyone. ${plural(this.photos.length)} in the album.`);
    } catch (e) { this.say(`That photo failed (${e.message}).`); }
    this.everyoneButton.disabled = false;
  }

  drawAlbum() {
    const picked = this.photos.filter((p) => p.picked).length;
    this.albumNote.textContent = this.photos.length ? `${picked} of ${this.photos.length} selected. Photos are lost when you close the town, so save ${this.page ? '' : 'or send '}them first.` : 'No photos yet. Use Take photos to make some.';
    this.albumList.replaceChildren(...this.photos.map((p, i) => el('figure', {},
      el('button', { 'aria-pressed': String(p.picked), 'aria-label': `Photo ${i + 1}`, onclick: () => { p.picked = !p.picked; this.drawAlbum(); } }, p.thumb))));
    this.shareButton.disabled = this.saveButton.disabled = this.deleteButton.disabled = !picked;
  }

  picked() { return this.photos.filter((p) => p.picked); }

  async share() {
    const files = this.picked().map((p) => new File([p.blob], p.name, { type: 'image/jpeg' }));
    if (!navigator.canShare?.({ files })) { this.save(); this.say('This browser can\'t send photos directly, so they were saved instead.', 6000); return; }
    try { await navigator.share({ files }); } catch (e) { if (e.name !== 'AbortError') this.say(`Sending failed (${e.message}). Try Save.`, 6000); }
  }

  async save() {
    for (const p of this.picked()) {
      if (this.page) {
        try { await this.page.saveFile(p.name, p.blob); } catch (e) { this.say(`Not saved (${e.message || 'declined'}).`, 6000); return; }
        continue;
      }
      const url = URL.createObjectURL(p.blob);
      const a = el('a', { href: url, download: p.name });
      this.root.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
      await wait(350); // browsers drop downloads that come too fast
    }
  }

  deletePicked() {
    this.photos = this.photos.filter((p) => !p.picked);
    this.albumButton.textContent = this.photos.length ? `Album (${this.photos.length})` : 'Album';
    this.drawAlbum();
  }

  close() {
    this.closed = true;
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    this.people.forEach((p) => p.dispose());
    this.scene.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => { m?.map?.dispose(); m?.emissiveMap?.dispose(); m?.dispose(); }); });
    disposeBubbles();
    this.controls.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss();
    this.host.remove();
    document.documentElement.style.overflow = this.pageOverflow;
    this.onClose();
  }
}
