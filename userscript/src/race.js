import * as THREE from 'three';
import { Race, LANES, chances, payout } from './race-engine.js';
import { kitFor } from './kits.js';
import { at, LAP } from './track.js';
import { objectGeometry } from './objects.js';
import { el } from './ui.js';

// Race day: pick a winner, place a bet, watch. The rules live in race-engine.js;
// this file turns what happens there into pictures.
const FORMS = [[-0.018, 'Tired', '▼'], [-0.008, 'A bit off', '▽'], [0, 'Fine', '●'], [0.008, 'Good', '△'], [0.018, 'On fire', '▲']];
const COLOURS = ['#ff5d73', '#4aa8ff', '#ffc93d', '#3ccf8e'];
const TYPES = { attack: 'Attack', self: 'Boost', others: 'Trick', stage: 'Track' };
const damp = THREE.MathUtils.damp;
const glass = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

export class RaceDay {
  constructor(app, store) {
    this.app = app; this.store = store; this.stage = 'off'; this.pick = null; this.stake = 50; this.watch = null; this.fast = false; this.jobs = []; this.token = 0; this.number = 0;
    this.coins = store.get('coins', 500);
    const owed = store.get('stake', 0); // closed in the middle of a race: hand the bet back
    if (owed) this.pay(owed);
    store.set('stake', 0);
    this.buildUi();
  }
  pay(n) { this.coins = Math.max(0, Math.round(this.coins + n)); this.store.set('coins', this.coins); }

  buildUi() {
    const { app } = this;
    this.purse = el('b', { class: 'coins' });
    this.cards = el('div', { class: 'cards' });
    this.stakes = el('div', { class: 'row chips' });
    this.go = el('button', { class: 'main go', onclick: () => this.start() });
    this.lobby = el('div', { class: 'panel lobby', hidden: true },
      el('div', { class: 'row' }, el('h2', { class: 'grow' }, 'Who will win?'), this.purse),
      this.cards, this.stakes, this.go,
      el('div', { class: 'row chips' },
        el('button', { onclick: () => app.show('people') }, 'Racers'), el('button', { onclick: () => app.shuffleCast() }, 'Shuffle'),
        this.album = el('button', { onclick: () => app.show('album') }, 'Album'), el('button', { onclick: () => app.setMode('town') }, 'Visit town')));

    this.chips = el('div', { class: 'standings' });
    this.dots = el('div', { class: 'progress' });
    this.big = el('div', { class: 'big' });
    this.cut = el('div', { class: 'cut' });
    this.feed = el('div', { class: 'feed', 'aria-live': 'polite' });
    this.white = el('div', { class: 'white' });
    this.hud = el('div', { class: 'hud', hidden: true }, this.white, this.big, this.cut,
      el('div', { class: 'raceTop' }, this.chips, this.dots),
      el('div', { class: 'raceLow' }, this.feed, el('div', { class: 'row' },
        this.photo = el('button', { class: 'main', onclick: () => this.snap() }, 'Photo'),
        this.pace = el('button', { onclick: () => { this.fast = !this.fast; this.pace.textContent = this.fast ? 'Speed 2×' : 'Speed 1×'; } }, 'Speed 1×'),
        el('button', { onclick: () => this.skip() }, 'Skip'))));

    this.table = el('div', { class: 'places' });
    this.verdict = el('h2'); this.verdictNote = el('p');
    this.results = el('div', { class: 'panel results', hidden: true }, this.verdict, this.verdictNote, this.table,
      el('div', { class: 'row' }, el('button', { class: 'main grow', onclick: () => this.toLobby() }, 'Next race'), el('button', { onclick: () => this.snap() }, 'Photo')));
  }
  get screens() { return [this.hud, this.lobby, this.results]; }

  async snap() {
    this.photo.disabled = true;
    try { await this.app.shoot({ x: 0, y: 0, w: this.app.w, h: this.app.h }); this.flash(0.8); this.album.textContent = `Album (${this.app.photos.length})`; } catch (e) { this.line(null, `That photo failed (${e.message})`); }
    this.photo.disabled = false;
  }

  // --- Before the race ---------------------------------------------------------

  enter() {
    this.app.world.city.setRace(true); this.app.controls.enabled = false;
    if (!this.shapes) this.buildShapes();
    this.toLobby();
  }
  leave() {
    this.token++; this.stage = 'off'; this.clear();
    this.app.world.city.setRace(false); this.app.controls.enabled = true;
    this.app.people.forEach((p) => { p.release(); const q = this.app.world.randomPoint(p.grid); p.group.position.set(q.x, 0, q.z); });
    this.screens.forEach((s) => { s.hidden = true; });
  }

  toLobby() {
    this.clear();
    this.stage = 'lobby'; this.number++;
    this.form = new Map(); this.watch = null;
    if (this.coins < 10) { this.pay(100 - this.coins); this.app.say('You ran out, so the mayor gave you 100 coins.', 6000); }
    this.castChanged(); this.app.layout();
  }

  // Someone moved in or out, or a new race day began.
  castChanged() {
    if (this.stage !== 'lobby') return;
    this.runners = [...this.app.people].slice(0, 4);
    this.runners.forEach((p, i) => {
      if (!this.form.has(p.name)) this.form.set(p.name, FORMS[Math.floor(Math.random() * FORMS.length)]);
      p.act(); this.stand(p, i % 2 ? -0.75 : -0.2, LANES[i] * 1.12);
    });
    if (!this.runners.some((p) => p.name === this.pick)) this.pick = null;
    this.odds = null; this.draw(); this.work();
  }
  stand(p, s, lat) { const q = at(s, lat); p.group.position.set(q.x, 0, q.z); p.group.rotation.y = p.faceTo = q.h; p.was = null; }

  get waiting() { return this.app.syncing || this.app.cast.some((n) => !this.app.failed.has(n) && !this.app.people.some((p) => p.name === n)); }

  async work() {
    const mine = ++this.token;
    if (this.runners.length < 2 || this.waiting) return;
    const wins = await chances(this.runners.map((p) => p.name), LAP, this.runners.map((p) => this.form.get(p.name)[0]));
    if (mine !== this.token || this.stage !== 'lobby') return;
    this.odds = wins.map((chance) => ({ chance, pays: payout(chance) }));
    this.draw();
  }

  draw() {
    this.purse.textContent = `${this.coins} coins`;
    const scroll = this.cards.scrollTop;
    this.cards.replaceChildren(...this.runners.map((p, i) => {
      const kit = kitFor(p.name), form = this.form.get(p.name), o = this.odds?.[i], on = this.pick === p.name;
      const move = (a, kind) => el('div', { class: 'move' }, el('span', { class: 'icon' }, a.icon), el('span', {}, el('b', {}, a.name), el('i', {}, kind), el('span', { class: 'what' }, a.text)));
      const card = el('button', { class: 'card', 'aria-pressed': String(on), onclick: () => { this.pick = on ? null : p.name; this.draw(); } },
        el('div', { class: 'who' }, el('span', { class: 'dot' }, String(i + 1)), el('b', {}, p.name), el('small', { class: `form f${FORMS.indexOf(form)}` }, `${form[2]} ${form[1]}`),
          el('span', { class: 'pays' }, o ? `${o.pays}×` : '…', el('small', {}, o ? `${Math.round(o.chance * 100)}% to win` : 'working out'))),
        ...on ? [...kit.abilities.map((a) => move(a, `${TYPES[a.type]} · ${a.once ? 'once per race' : `every ${a.cool}s`}`)), move(kit.passive, 'Passive')]
          : [el('div', { class: 'brief' }, ...[...kit.abilities, kit.passive].map((a) => el('span', {}, `${a.icon} ${a.name}`)))]);
      card.style.setProperty('--own', COLOURS[i]);
      return card;
    }));
    if (!this.runners.length) this.cards.append(el('p', {}, 'Racers are on their way…'));
    this.cards.scrollTop = scroll;
    if (this.stake > this.coins) this.stake = Math.min(50, this.coins);
    this.stakes.replaceChildren(...[10, 50, 100, this.coins].map((n, i) => el('button', { 'aria-pressed': String(this.stake === n && (i === 3 || n !== this.coins)), disabled: !this.pick || n > this.coins, onclick: () => { this.stake = n; this.draw(); } }, i === 3 ? 'All in' : String(n))));
    const i = this.runners.findIndex((p) => p.name === this.pick);
    this.go.disabled = !this.odds;
    this.go.textContent = this.waiting ? 'Waiting for the racers…' : this.runners.length < 2 ? 'Add at least two racers' : !this.odds ? 'Working out the odds…' : this.pick ? `Bet ${this.stake} on ${this.pick} to win ${Math.round(this.stake * this.odds[i].pays)}` : 'Watch without betting';
  }

  // --- The race --------------------------------------------------------------

  start() {
    if (this.stage !== 'lobby' || !this.odds) return;
    const i = this.runners.findIndex((p) => p.name === this.pick);
    this.bet = i < 0 ? null : { i, stake: this.stake, pays: this.odds[i].pays };
    if (this.bet) { this.pay(-this.bet.stake); this.store.set('stake', this.bet.stake); }
    this.token++;
    this.race = new Race(this.runners.map((p) => p.name), LAP, (kind, d) => this[`on_${kind}`]?.(d), this.runners.map((p) => this.form.get(p.name)[0]));
    this.view = this.race.racers.map((r, n) => {
      const p = this.runners[n], ring = new THREE.Mesh(this.shapes.ring, glass(COLOURS[n], 0.95)), bubble = new THREE.Mesh(this.shapes.ball, glass('#8fe3ff', 0.3)), bomb = new THREE.Mesh(this.shapes.ball, new THREE.MeshLambertMaterial({ color: '#2b2f42' }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.034; bubble.scale.setScalar(0.72); bubble.position.y = 0.5; bomb.scale.setScalar(0.13); bomb.position.y = p.top + 0.2;
      bubble.visible = bomb.visible = false; p.group.add(ring, bubble, bomb); p.pose = null; p.setProp(null); p.stunt.y = 0;
      this.undo(() => [ring, bubble, bomb].forEach((m) => { m.removeFromParent(); m.material.dispose(); }));
      this.stand(p, 0, r.lat);
      return { r, p, ring, bubble, bomb, s: 0, lat: r.lat, stunned: 0, hop: 0, step: 0 };
    });
    const colour = (n) => { const c = el('button', { class: 'chip', onclick: () => { this.watch = this.watch === n ? null : n; this.shotLeft = 0; } }); c.style.setProperty('--own', COLOURS[n]); return c; };
    this.tags = this.view.map((_, n) => colour(n));
    this.chips.replaceChildren(...this.tags);
    this.pins = this.view.map((v, n) => { const d = el('span', {}); d.style.background = COLOURS[n]; return d; }); this.dots.replaceChildren(...this.pins);
    this.feed.replaceChildren(); this.cut.className = 'cut';
    Object.assign(this, { stage: 'count', clock: 0, said: '', shot: 'grid', shotLeft: 99, snapTo: true, rate: 1, slowLeft: 0, zoomed: null, zoomLeft: 0, shaking: 0, lastLead: 0, endLeft: null, over: 0, sky: null });
    this.app.layout();
  }

  shout(text) { if (this.big.textContent === text) return; this.big.textContent = text; this.big.classList.remove('go'); void this.big.offsetWidth; this.big.classList.add('go'); }
  line(n, text) {
    const row = el('div', {}, ...(n === null ? [] : [el('b', {}, this.race.racers[n].name), ' ']), text);
    if (n !== null) row.style.setProperty('--own', COLOURS[n]);
    this.feed.append(row); while (this.feed.children.length > 3) this.feed.firstChild.remove();
  }
  flash(k) { if (this.app.calm) return; this.white.style.opacity = k; this.whiteLeft = k; }
  shake(k) { if (!this.app.calm) this.shaking = Math.max(this.shaking, k); }
  undo(fn) { (this.undos ||= []).push(fn); }
  tween(secs, fn, after) { let t = 0; this.jobs.push((dt) => { t += dt; fn(Math.min(1, t / secs), t); if (t < secs) return true; after?.(); return false; }); }
  spot(v, y = 0.5) { const q = v.p.group.position; return [q.x, y, q.z]; }
  prop(mesh) { this.app.scene.add(mesh); const away = () => { mesh.removeFromParent(); mesh.material?.dispose?.(); }; this.undo(away); return away; }

  clear() {
    this.jobs = []; (this.undos || []).reverse().forEach((fn) => fn()); this.undos = []; this.race = null; this.traps = new Map(); this.zoomed = null;
    this.app.people.forEach((p) => { p.group.visible = true; p.hurry(1); p.pose = null; p.play('idle'); Object.assign(p.stunt, { y: 0, tilt: 0, roll: 0, spin: 0, stretch: 1 }); });
    this.app.dim(0); this.app.world.city.cars[0].mesh.visible = false;
    this.white.style.opacity = 0; this.big.textContent = '';
  }

  buildShapes() {
    const ring = new THREE.RingGeometry(0.27, 0.34, 28);
    this.shapes = { ring, ball: new THREE.IcosahedronGeometry(1, 2), disc: new THREE.CircleGeometry(1, 20), broth: new THREE.CylinderGeometry(1, 1, 0.02, 18), food: objectGeometry('food/food_dinner') };
  }

  // Straight to the finish: play the rest out at once, without the show.
  skip() {
    if (this.stage !== 'run') return;
    this.race.emit = () => {}; this.jobs = [];
    while (this.race.racers.some((r) => !r.done) && this.race.time < 240) this.race.step(0.05);
    for (const away of this.traps.values()) away();
    this.traps.clear(); this.on_clear(); this.big.textContent = '';
    for (const v of this.view) v.s = LAP;
    this.zoomed = null; this.rate = 1; this.endLeft = 0;
  }

  // --- What the rules report, turned into effects ------------------------------

  on_use({ r, a }) {
    const v = this.view[r.i];
    v.p.say(a.icon, 1.6);
    this.line(r.i, `${a.icon} ${a.name}`);
    if (a.type === 'self') this.app.fx.stars(this.spot(v, 0.6), 12);
    if (!a.big && this.zoomLeft > 0) return;
    this.cut.replaceChildren(el('span', {}, a.icon), el('div', {}, el('small', {}, r.name), el('b', {}, a.name)));
    this.cut.style.setProperty('--own', COLOURS[r.i]); this.cut.className = 'cut'; void this.cut.offsetWidth; this.cut.className = a.big ? 'cut go huge' : 'cut go';
    if (a.big) { this.zoomed = v; this.zoomLeft = 1.25; this.snapTo = true; this.rate = 0.3; this.slowLeft = 1.05; v.p.play('reaction'); }
  }
  on_passive({ r }) { const v = this.view[r.i], p = r.kit.passive; if (this.race.time - (v.told || -9) < 3) return; v.told = this.race.time; v.p.say(p.icon, 1.2); this.line(r.i, `${p.icon} ${p.name}`); }
  on_boost({ r, k }) { if (k > 1.25) this.app.fx.dust(this.spot(this.view[r.i], 0.1), 6); }
  on_slow({ r, icon }) { this.view[r.i].p.say(icon, 1.8); }
  on_hit({ r, icon, how, secs }) {
    const v = this.view[r.i];
    v.stunned = 0; v.p.say(icon, Math.max(1, secs));
    if (how === 'spin' || how === 'stumble') { this.app.fx.stars(this.spot(v, 0.7), 18); this.shake(0.05); }
  }
  on_dodge({ r }) { const v = this.view[r.i]; v.hop = 1; v.p.say('💨', 1); this.line(r.i, 'dodged it!'); }
  on_block({ r }) { const v = this.view[r.i]; this.app.fx.bits.burst(this.spot(v, 0.6), 22, { colors: ['#8fe3ff', '#ffffff'], spread: 2.2, up: [0, 2], life: 0.7 }); v.p.say('🛡️', 1.2); this.line(r.i, 'blocked it!'); }
  on_note({ r, text }) { this.line(r.i, text); }
  on_shot({ from, to, color, secs, blast }) {
    const m = new THREE.Mesh(this.shapes.ball, new THREE.MeshBasicMaterial({ color })), a = this.view[from.i], b = this.view[to.i], away = this.prop(m);
    m.scale.setScalar(blast ? 0.14 : 0.085);
    this.tween(secs, (k) => {
      const s = a.s + (b.s - a.s) * k, q = at(s, a.lat + (b.lat - a.lat) * k);
      m.position.set(q.x, 0.55 + Math.sin(k * Math.PI) * (blast ? 2 : 0.7), q.z);
      this.app.fx.bits.burst([q.x, m.position.y, q.z], 1, { colors: [color, '#ffffff'], spread: 0.2, up: [0, 0.3], gravity: 0.3, life: 0.45 });
    }, () => { away(); this.app.fx.bits.burst(m.position.toArray(), blast ? 50 : 20, { colors: [color, '#ffffff', '#ffb03a'], spread: blast ? 3 : 1.6, up: [0, 2.4], life: 0.7 }); if (blast) this.shake(0.07); });
  }
  on_boom({ r }) { this.app.fx.bits.burst(this.spot(this.view[r.i]), 60, { colors: ['#ff7a3c', '#ffd166', '#ffffff'], spread: 3, up: [0, 3], life: 0.8, scale: 1.4 }); this.app.fx.dust(this.spot(this.view[r.i], 0.2), 14, { spread: 1.4 }); this.shake(0.1); }
  on_flash() { this.flash(0.55); }
  on_beam({ r }) {
    const v = this.view[r.i], points = Array.from({ length: 34 }, (_, i) => { const q = at(v.s + 0.3 + i * 0.6, v.lat * Math.max(0, 1 - i / 6)); return new THREE.Vector3(q.x, 0.55, q.z); });
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 60, 0.5, 10), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const away = this.prop(m); this.undo(() => g.dispose()); this.flash(0.5); this.shake(0.14);
    this.tween(1, (k) => { m.material.opacity = 0.85 * (1 - k * k); }, away);
  }
  on_trap({ t }) {
    const q = at(t.s, t.lat); let m;
    if (t.look === 'smoke') {
      m = new THREE.Group(); const cloud = glass('#7d8496', 0.45);
      for (let i = 0; i < 9; i++) { const w = at(t.s + (i % 3) * 0.45 - 0.2, -0.9 + Math.floor(i / 3) * 0.9), c = new THREE.Mesh(this.shapes.ball, cloud); c.position.set(w.x, 0.32 + (i % 2) * 0.22, w.z); c.scale.setScalar(0.42 + (i % 3) * 0.08); m.add(c); }
      this.undo(() => cloud.dispose());
    } else if (t.look === 'snack') { m = new THREE.Mesh(this.shapes.food, this.app.world.paint.clone()); m.scale.setScalar(0.4); m.position.set(q.x, 0.03, q.z); } else {
      m = new THREE.Mesh(this.shapes.broth, new THREE.MeshLambertMaterial({ color: '#d98a3a' })); m.scale.set(0.42, 1, 0.42); m.position.set(q.x, 0.03, q.z);
      for (const [x, z] of [[0.3, 0.2], [-0.35, 0.1], [0.1, -0.4]]) { const n = new THREE.Mesh(this.shapes.ball, new THREE.MeshLambertMaterial({ color: '#fff0b8' })); n.scale.set(0.3, 0.012, 0.12); n.position.set(x, 0.01, z); m.add(n); }
    }
    this.traps.set(t, this.prop(m));
  }
  on_gone({ t }) { this.traps.get(t)?.(); this.traps.delete(t); }
  on_falling({ s, lat, secs }) {
    const q = at(s, lat), m = new THREE.Mesh(this.shapes.disc, glass('#ff3b4f', 0.5)), away = this.prop(m);
    m.rotation.x = -Math.PI / 2; m.position.set(q.x, 0.04, q.z);
    this.tween(secs, (k) => { m.scale.setScalar(0.5 * k + 0.05); this.app.fx.bits.burst([q.x, 4.6 * (1 - k) + 0.2, q.z], 1, { spread: 0.2, up: [0, 0.2], life: 0.3 }); }, () => { away(); this.app.fx.bits.burst([q.x, 0.2, q.z], 40, { spread: 2.6, up: [0.3, 3.4], gravity: 2, life: 0.9, scale: 1.3 }); this.shake(0.05); });
  }
  on_weather({ kind }) { this.sky = kind; if (kind === 'concert') { this.app.dim(0.6); this.shout('♪ ♫ ♪'); } }
  on_clear() { this.sky = null; this.app.dim(0); }
  on_quake() { this.shake(0.2); for (const v of this.view) this.app.fx.dust(this.spot(v, 0.1), 7, { spread: 1.2 }); }
  on_taxi({ r }) { this.app.world.city.cars[0].mesh.visible = !!r; if (r) this.shout('Taxi!'); }
  on_swap({ a, b }) { for (const r of [a, b]) this.app.fx.stars(this.spot(this.view[r.i], 0.6), 26); this.flash(0.35); }
  on_lead({ r }) { if (this.race.time - this.lastLead < 2.5) return; this.lastLead = this.race.time; this.line(r.i, 'takes the lead!'); }
  on_finish({ r }) {
    this.line(r.i, ['', 'wins!', 'is second', 'is third', 'is fourth'][r.place]);
    if (r.place > 1) return;
    this.shout(`${r.name} wins!`); this.rate = 0.3; this.slowLeft = 1.3; this.endLeft = 7;
    const q = at(0.2); this.app.fx.confetti([q.x, 1.8, q.z], 150, { wide: 0.9 });
  }

  // --- Per frame ------------------------------------------------------------

  update(real) {
    if (this.whiteLeft > 0) { this.whiteLeft -= real * 1.6; this.white.style.opacity = Math.max(0, this.whiteLeft); }
    if (this.stage === 'lobby') { this.clock = (this.clock || 0) + real; this.lobbyCamera(); return real; }
    this.clock += real;
    if (this.stage === 'count') {
      const words = ['3', '2', '1', 'GO!'], n = Math.floor((this.clock - 0.7) / 0.8);
      if (n >= 0 && words[n]) this.shout(words[n]);
      if (n >= 3) { this.stage = 'run'; this.clearShout = 0.9; this.shotLeft = 1.5; }
    }
    this.slowLeft -= real; if (this.slowLeft <= 0) this.rate = 1;
    const dt = real * this.rate * (this.fast && this.stage === 'run' ? 2 : 1);
    if (this.stage === 'run' || this.stage === 'end') {
      if (this.stage === 'run') for (let left = dt; left > 0.0001; left -= 0.04) this.race.step(Math.min(0.04, left));
      if (this.endLeft !== null) { this.endLeft -= dt; if (this.stage === 'run' && (this.endLeft < 0 || this.race.racers.every((r) => r.done))) { this.stage = 'end'; this.over = 3.2; this.snapTo = true; } }
      if (this.stage === 'end' && this.over > 0 && (this.over -= real) <= 0) this.showResults();
    }
    if (this.big.textContent && this.clearShout === undefined) this.clearShout = 1.3;
    if (this.clearShout !== undefined && (this.clearShout -= real) < 0) { this.big.textContent = ''; this.clearShout = undefined; }
    this.jobs = this.jobs.filter((job) => job(dt));
    this.view.forEach((v) => this.pose(v, dt));
    this.weather(dt); this.standings(); this.film(real);
    return dt;
  }

  pose(v, dt) {
    const { r, p } = v, st = p.stunt, t = this.clock;
    let speed = r.v;
    if (r.done || this.stage === 'end') {
      const goal = r.done ? LAP + 1.6 + (4 - r.place) * 0.85 : v.s; // roll on past the line, winner furthest
      speed = v.s < goal - 0.05 ? Math.min(2.3, (goal - v.s) * 2.5) : 0; v.s += speed * dt;
    } else v.s = Math.abs(r.s - v.s) > 6 ? r.s : damp(v.s, r.s, 13, dt);
    v.lat = damp(v.lat, r.lat, 10, dt);
    const q = at(v.s, v.lat); p.group.position.x = q.x; p.group.position.z = q.z;
    const mark = r.marks.find((m) => m.kind === 'stun'), resting = this.stage === 'end' && speed < 0.2;
    p.faceTo = q.h + (resting ? 0 : (r.lat - v.lat) * -0.9);
    if (!resting) p.group.rotation.y = p.faceTo;
    const running = speed > 0.35 && !mark;
    if (running) { p.play('walk'); p.hurry(Math.min(3.6, speed * 1.3)); } else if (p.current !== p.actions.reaction || !resting) p.play('idle');
    v.stunned += dt;
    let y = 0, tilt = running ? 0.06 + Math.max(0, speed - 2.4) * 0.09 : 0, roll = 0, spin = 0, pose = null;
    if (mark) {
      if (mark.how === 'spin') { const k = Math.min(1, v.stunned / 0.65); spin = (1 - (1 - k) ** 2) * Math.PI * 4; y = Math.sin(k * Math.PI) * 0.42; tilt = k < 1 ? 0 : 0.35; pose = k < 1 ? 'shock' : 'droop'; } else if (mark.how === 'dance') { roll = Math.sin(t * 9) * 0.16; y = Math.abs(Math.sin(t * 9)) * 0.08; pose = 'cheer'; } else if (mark.how === 'sleep') { tilt = 0.4; pose = 'droop'; } else if (mark.how === 'stumble') { roll = Math.sin(v.stunned * 14) * 0.4 * Math.max(0, 1 - v.stunned); pose = 'shock'; } else pose = 'sip';
    } else if (r.has('fly')) { y = 0.55 + Math.sin(t * 5) * 0.05; tilt = 0.55; pose = 'shock'; } else if (r.has('ram')) { tilt = 0.24; pose = 'push'; } else if (resting) pose = r.place === 1 ? 'cheer' : r.place === 4 || !r.done ? 'droop' : null;
    if (v.hop > 0) { v.hop -= dt * 2.2; const k = Math.max(0, v.hop); y += Math.sin(k * Math.PI) * 0.5; spin += k * Math.PI * 2; }
    st.y = damp(st.y, y, 18, dt); st.tilt = damp(st.tilt, tilt, 10, dt); st.roll = damp(st.roll, roll, 16, dt); st.spin = spin; p.pose = pose;
    v.bubble.visible = r.has('shield'); v.bomb.visible = r.has('bomb'); v.ring.visible = !resting;
    if (v.bomb.visible) v.bomb.material.color.set(Math.sin(t * 18) > 0 ? '#ff3b3b' : '#2b2f42');
    if (r.has('sure')) v.ring.material.opacity = 0.6 + Math.sin(t * 12) * 0.35;
    v.step -= dt * speed;
    if (running && y < 0.1 && v.step < 0) { const hot = r.boosts.some((b) => b.k > 1.25); v.step = hot ? 0.28 : 1.1; this.app.fx.dust([q.x - Math.sin(q.h) * 0.25, 0.06, q.z - Math.cos(q.h) * 0.25], hot ? 2 : 1, hot ? { colors: ['#ffd34d', '#ff8a3c', '#ffffff'], life: 0.5 } : { scale: 0.6 }); }
  }

  weather(dt) {
    const lead = this.leader(), q = at(lead.s);
    if (this.sky === 'petals') this.app.fx.bits.burst([q.x, 1.8, q.z], 3, { colors: ['#ffb3d1', '#ffd6e6', '#ff8fb8'], wide: 2.6, spread: 1.6, up: [-0.6, 0.4], gravity: 0.5, life: 2 });
    if (this.sky === 'concert') this.app.fx.bits.burst([q.x, 0.4, q.z], 2, { wide: 1.6, spread: 0.6, up: [1, 2.6], gravity: 0.4, life: 1.2 });
    const cab = this.race.cab, mesh = this.app.world.city.cars[0].mesh;
    if (cab) { const c = at(cab.s, cab.lat); mesh.visible = true; mesh.scale.setScalar(0.95); mesh.position.set(c.x, 0.02, c.z); mesh.rotation.y = c.h; if (Math.random() < dt * 20) this.app.fx.dust([c.x, 0.1, c.z], 1); } else mesh.visible = false;
  }

  short(name) { const base = name.replace(/ \(.*/, ''); return this.runners.filter((p) => p.name.startsWith(base)).length > 1 ? name : base; }

  leader() { return this.view.reduce((a, b) => (b.s > a.s ? b : a)); }

  standings() {
    const order = this.race.ranking();
    order.forEach((r, n) => {
      const tag = this.tags[r.i], mine = this.bet?.i === r.i, text = `${n + 1} ${r.name}`, kit = r.kit.abilities;
      if (this.chips.children[n] !== tag) this.chips.insertBefore(tag, this.chips.children[n]);
      const key = text + kit.map((_, i) => +r.ready(i)) + (this.watch === r.i);
      if (tag.key !== key) { tag.key = key; tag.replaceChildren(el('b', {}, String(n + 1)), el('span', { class: 'name' }, this.short(r.name) + (mine ? ' ★' : '')), ...kit.map((a, i) => el('span', { class: r.ready(i) ? 'set' : a.once && r.used[i] ? 'spent' : 'wait' }, a.icon))); tag.setAttribute('aria-pressed', String(this.watch === r.i)); }
      this.pins[r.i].style.left = `${Math.min(100, (r.s / LAP) * 100)}%`;
    });
  }

  // --- Cameras: always on or above the road, so buildings are never in the way ---

  lobbyCamera() {
    const { camera } = this.app, tall = this.app.h > this.app.w, sway = Math.sin(this.clock * 0.3) * 0.3, side = tall ? 0 : 1, a = at(tall ? 7.6 : 5.6, sway + side), b = at(-0.5, side); // on wide screens the panel is on the left
    camera.position.set(a.x, 1.5, a.z); camera.lookAt(b.x, tall ? -1.25 : -0.2, b.z);
  }

  film(dt) {
    const { camera } = this.app, tall = this.app.h > this.app.w, D = tall ? 6.6 : 4, lead = this.leader(), v = this.watch !== null ? this.view[this.watch] : lead;
    this.shotLeft -= dt; this.zoomLeft -= dt;
    if (this.zoomed && this.zoomLeft <= 0) { this.zoomed = null; this.snapTo = true; }
    if (this.shotLeft <= 0 && this.stage === 'run') {
      const all = ['front', 'chase', 'high', 'front'].filter((n) => n !== this.shot);
      this.shot = LAP - lead.s < 9 ? 'line' : all[Math.floor(Math.random() * all.length)]; this.shotLeft = this.shot === 'line' ? 99 : 5 + Math.random() * 2.5; this.snapTo = true;
    }
    // Watch the pack rather than one racer when people are close together
    const pack = this.watch !== null ? v.s : this.view.filter((o) => lead.s - o.s < 5 && !(o.r.done && this.stage === 'run')).reduce((t, o, _, l) => t + o.s / l.length, 0) || lead.s;
    this.focus = this.snapTo ? pack : damp(this.focus, pack, 5, dt);
    this.front = this.snapTo ? v.s : damp(this.front, v.s, 6, dt); this.side = this.snapTo ? v.lat : damp(this.side, v.lat, 2, dt);
    let eye, look;
    const f = this.focus, put = (s, lat, y) => { const q = at(s, lat); return new THREE.Vector3(q.x, y, q.z); };
    if (this.zoomed) { eye = put(this.zoomed.s + (tall ? 3.3 : 2.2), this.zoomed.lat * 0.4 + 0.3, 0.95); look = put(this.zoomed.s, this.zoomed.lat, 0.62); } else if (this.stage === 'end') {
      const w = this.view.find((o) => o.r.place === 1) || lead, z = this.over > 0 ? this.over / 3.2 : 0; eye = put(w.s + (tall ? 3.4 : 2.6) + z * 0.8, w.lat * 0.5 + 0.35, 1); look = put(w.s, w.lat, this.over > 0 ? 0.6 : tall ? -0.15 : 0.3);
    } else if (this.stage === 'count') { const k = Math.min(1, this.clock / 3); eye = put(7.5 - k * 2.6 + (tall ? 3.6 : 0), 0.9 - k * 0.5, 0.7 + k * 0.7); look = put(0, 0, 0.5); } else if (this.shot === 'line') { eye = put(LAP + D + 1.6, 0.3, 1.7); look = put(Math.min(f, LAP + 1), 0, 0.5); } else if (this.shot === 'chase') { eye = put(f - D - 0.6, 0.2, 2.3); look = put(f + 1.4, 0, 0.35); } else if (this.shot === 'high') { eye = put(f - 2.4, 0, tall ? 7 : 5.2); look = put(f + 0.8, 0, 0.2); } else { eye = put(this.front + D * 0.86, 0.3 + this.side * 0.3, 1.75); look = put(this.front - 0.7, this.side * 0.55, 0.4); }
    if (this.snapTo) { this.eye = eye; this.look = look; this.snapTo = false; } else { const k = 1 - Math.exp(-7 * dt); this.eye.lerp(eye, k); this.look.lerp(look, k); }
    this.shaking *= Math.exp(-5 * dt); const j = () => (Math.random() - 0.5) * 2 * this.shaking;
    camera.position.set(this.eye.x + j(), this.eye.y + j(), this.eye.z + j()); camera.lookAt(this.look);
    // Anyone right in front of the lens would block the view
    const subject = this.zoomed || (this.stage === 'end' ? this.view.find((o) => o.r.place === 1) : null);
    for (const o of this.view) { const q = o.p.group.position, d = Math.hypot(q.x - this.eye.x, q.z - this.eye.z), limit = subject ? Math.hypot(this.look.x - this.eye.x, this.look.z - this.eye.z) - 0.5 : 1.5; o.p.group.visible = o === subject || d > (this.eye.y > 1.7 && !subject ? 0 : limit); }
  }

  // --- After --------------------------------------------------------------------

  showResults() {
    const order = this.race.ranking(), first = order[0];
    const won = this.bet && this.bet.i === first.i, prize = won ? Math.round(this.bet.stake * this.bet.pays) : 0;
    if (won) this.pay(prize);
    this.store.set('stake', 0);
    this.verdict.textContent = !this.bet ? `${first.name} wins` : won ? `You won ${prize} coins!` : `${first.name} wins. You lost ${this.bet.stake} coins.`;
    this.verdictNote.textContent = `You have ${this.coins} coins.`;
    this.table.replaceChildren(...order.map((r, n) => { const row = el('div', {}, el('b', {}, String(n + 1)), el('span', { class: 'grow' }, r.name + (this.bet?.i === r.i ? ' ★' : '')), r.done ? `${r.done.toFixed(1)}s` : 'did not finish'); row.style.setProperty('--own', COLOURS[r.i]); return row; }));
    this.stage = 'end'; this.shown = true; this.app.layout();
  }
}
