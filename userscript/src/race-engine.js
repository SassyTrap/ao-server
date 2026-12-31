import { kitFor } from './kits.js';

// The race itself, with no graphics: positions, abilities, dodges and hits.
// The same code runs the race on screen and the quick practice races that set the odds.
export const LANES = [-0.81, -0.27, 0.27, 0.81];
const SPEED = 2.45, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

class Racer {
  constructor(name, i) {
    this.name = name; this.i = i; this.kit = kitFor(name);
    this.s = 0; this.lane = i; this.lat = LANES[i]; this.v = 0; this.power = 1; this.clean = 0; this.done = 0; this.place = 0;
    this.marks = []; this.boosts = []; // things affecting them: {kind, left} and {k, left}
    this.phase = Math.random() * 6; this.safe = 0; this.think = Math.random() * 0.6; this.laneIn = 2 + Math.random() * 3;
    this.cools = this.kit.abilities.map((a) => 3 + Math.random() * (a.once ? 8 : 7)); this.used = [0, 0];
    this.rest = 2 + Math.random() * 3; this.held = 0;
  }
  has(kind) { return this.marks.some((m) => m.kind === kind); }
  ready(i) { const a = this.kit.abilities[i]; return !(a.once && this.used[i]) && this.cools[i] <= 0; }
}

export class Race {
  // form: how good a day each racer is having, as a small change in speed (0.01 is 1%)
  constructor(names, length, emit = () => {}, form = []) {
    this.length = length; this.emit = emit; this.time = 0; this.finished = 0;
    // Shuffle the lanes, so nobody always gets the inside
    const lanes = names.map((_, i) => i).sort(() => Math.random() - 0.5);
    this.racers = names.map((n, i) => { const r = new Racer(n, i); r.lane = lanes[i]; r.lat = LANES[lanes[i]]; return r; });
    form.forEach((k, i) => { this.racers[i].power += k; });
    this.timers = []; this.traps = []; this.sky = null; this.cab = null;
    this.order = this.ranking();
  }

  others(r) { return this.racers.filter((o) => o !== r && !o.done); }
  ranking() { return [...this.racers].sort((a, b) => (a.place || 9) - (b.place || 9) || b.s - a.s); }
  place(r) { return this.ranking().indexOf(r) + 1; }
  after(secs, fn) { this.timers.push({ at: this.time + secs, fn }); }

  // --- What abilities can do ------------------------------------------------
  boost(r, k, secs) { if (!r.done) { r.boosts.push({ k, left: secs }); this.emit('boost', { r, k, secs }); } }
  status(r, kind, secs) { r.marks = r.marks.filter((m) => m.kind !== kind); r.marks.push({ kind, left: secs }); }
  cleanse(r) { r.boosts = r.boosts.filter((b) => b.k > 1); r.marks = r.marks.filter((m) => m.kind !== 'stun'); }
  slow(r, k, secs, icon) {
    if (r.done || this.blocked(r)) return;
    r.boosts.push({ k, left: secs }); this.emit('slow', { r, icon, secs });
  }
  stun(r, secs, icon, how = 'spin') {
    if (r.done) return;
    r.marks = r.marks.filter((m) => m.kind !== 'stun' && m.kind !== 'fly' && m.kind !== 'ram');
    const left = secs * (r.kit.passive.tough || 1);
    r.marks.push({ kind: 'stun', left, how }); r.safe = left + 1.1; r.clean = 0;
    this.emit('hit', { r, icon, how, secs: left });
    for (const o of this.others(r)) if (o.kit.passive.othersHit) { const n = o.boosts.length; o.kit.passive.othersHit(o, this); if (o.boosts.length > n) this.emit('passive', { r: o }); }
  }
  blocked(r) {
    if (!r.has('shield')) return false;
    r.marks = r.marks.filter((m) => m.kind !== 'shield'); this.emit('block', { r }); return true;
  }
  // One attack on one racer. Returns true if it landed.
  strike(from, r, { stun = 0, slow, icon, how, aim = 0, push = false, ground = false }) {
    if (!r || r.done || r.safe > 0) return false; // no hitting someone who is already down
    if (ground && r.has('fly')) return false;
    if (this.blocked(r)) return false;
    if (r.has('sure') || Math.random() < r.kit.dodge - aim) {
      this.emit('dodge', { r });
      if (r.kit.passive.dodged) { r.kit.passive.dodged(r, this); this.emit('passive', { r }); }
      return false;
    }
    if (r.kit.passive.struck?.(r, this)) { this.emit('passive', { r }); return false; }
    if (slow) r.boosts.push({ k: slow[0], left: slow[1] + stun });
    if (stun) this.stun(r, stun, icon, push ? 'stumble' : how); else { r.clean = 0; r.safe = 0.6; this.emit('slow', { r, icon, secs: slow[1] }); }
    return true;
  }
  shoot(from, to, { delay = 0, blast = 0, icon, color, ...hit }) {
    if (!to) return;
    const secs = 0.45 + Math.min(0.6, Math.abs(to.s - from.s) * 0.04);
    this.after(delay, () => this.emit('shot', { from, to, color, secs, blast }));
    this.after(delay + secs, () => {
      this.strike(from, to, { icon, ...hit });
      if (blast) for (const o of this.others(from)) if (o !== to && Math.abs(o.s - to.s) < blast) this.strike(from, o, { icon, ...hit });
    });
  }
  bomb(from, to) {
    if (!to) return;
    this.status(to, 'bomb', 3);
    this.after(3, () => { this.emit('boom', { r: to }); for (const o of [to, ...this.others(to)]) if (o !== from && Math.abs(o.s - to.s) < 1.8) this.strike(from, o, { stun: 1.6, icon: '💥' }); });
  }
  trap(from, { at, back = 0, lat = from.lat, life, ...rest }) {
    const s = at ?? from.s - back;
    if (s < 1 || s > this.length - 1.5) return;
    const t = { from, s, lat, left: life, met: new Set([from]), ...rest };
    this.traps.push(t); this.emit('trap', { t });
  }
  weather(from, kind, secs, k) { this.sky = { from, kind, left: secs, k }; this.emit('weather', { r: from, kind, secs }); }
  barrage(from, n) {
    for (let i = 0; i < n; i++) this.after(0.4 + i * 0.65, () => {
      const targets = this.others(from); if (!targets.length) return;
      const o = targets[Math.floor(Math.random() * targets.length)], s = o.s + o.v * 0.7 + (Math.random() - 0.4) * 1.6, lat = o.lat + (Math.random() - 0.5) * 0.7;
      this.emit('falling', { s, lat, secs: 0.7 });
      this.after(0.7, () => { for (const p of this.others(from)) if (Math.abs(p.s - s) < 0.75 && Math.abs(p.lat - lat) < 0.5) this.strike(from, p, { stun: 1.3, icon: '🎆' }); });
    });
  }
  taxi(from) {
    const last = Math.min(...this.racers.filter((r) => !r.done).map((r) => r.s)), lanes = this.others(from).map((o) => o.lane);
    this.cab = { from, s: last - 9, lat: LANES[lanes[Math.floor(Math.random() * lanes.length)] ?? 0], left: 6.5, met: new Set([from]) };
    this.emit('taxi', { r: from });
  }
  swap(a, b) {
    if (!b || this.blocked(b)) return;
    [a.s, b.s] = [b.s, a.s]; [a.lane, b.lane] = [b.lane, a.lane]; this.emit('swap', { a, b });
  }

  // --- Each step --------------------------------------------------------------
  step(dt) {
    this.time += dt;
    const due = this.timers.filter((t) => t.at <= this.time);
    this.timers = this.timers.filter((t) => t.at > this.time);
    due.forEach((t) => t.fn());
    if (this.sky && (this.sky.left -= dt) <= 0) { this.sky = null; this.emit('clear', {}); }
    const lead = Math.max(...this.racers.map((r) => r.s));
    for (const r of this.racers) if (!r.done) this.run(r, dt, lead);
    this.passing(); this.hazards(dt);
  }

  run(r, dt, lead) {
    for (const m of r.marks) m.left -= dt;
    for (const b of r.boosts) b.left -= dt;
    r.marks = r.marks.filter((m) => m.left > 0); r.boosts = r.boosts.filter((b) => b.left > 0);
    r.safe -= dt; r.clean += dt;
    const passive = r.kit.passive, down = r.has('stun');
    let want = SPEED * r.kit.pace * r.power * (1 + Math.sin(this.time * 0.35 + r.phase) * 0.035 + Math.sin(this.time * 0.83 + r.phase * 2) * 0.02);
    want *= 1 + clamp((lead - r.s) / 10, 0, 1) * 0.05; // keeps the pack from falling apart
    // Boosts don't multiply each other: the best counts in full, the rest a little.
    const ups = r.boosts.filter((b) => b.k > 1).map((b) => b.k - 1).sort((a, b) => b - a);
    want *= 1 + (ups[0] || 0) + ups.slice(1).reduce((t, k) => t + k * 0.35, 0);
    want *= Math.max(0.45, r.boosts.filter((b) => b.k < 1).reduce((t, b) => t * b.k, 1));
    if (passive.speed) want *= passive.speed(r, this);
    if (this.sky && this.sky.from !== r) want *= this.sky.k;
    for (const o of this.others(r)) { const a = o.kit.passive.aura; if (a && Math.abs(o.s - r.s) < a[0]) want *= a[1]; }
    if (down) want = 0;
    r.v += (want - r.v) * Math.min(1, dt * (down ? 9 : 3.2));
    this.steer(r, dt, down);
    r.s += r.v * dt;
    if (r.s >= this.length) { r.done = this.time; r.place = ++this.finished; r.marks = []; r.boosts = []; this.emit('finish', { r }); return; }
    if (!down) this.act(r, dt);
  }

  steer(r, dt, down) {
    const free = (lane) => lane >= 0 && lane < 4 && !this.others(r).some((o) => o.lane === lane && Math.abs(o.s - r.s) < 1.1);
    const front = this.others(r).find((o) => o.lane === r.lane && o.s > r.s && o.s - r.s < 1.5);
    r.laneIn -= dt;
    if (!down && (r.laneIn < 0 || front)) {
      const options = [r.lane - 1, r.lane + 1].filter(free);
      if (options.length) { r.lane = options[Math.floor(Math.random() * options.length)]; r.laneIn = 2.5 + Math.random() * 4; } else if (front && front.s - r.s < 0.75) r.v = Math.min(r.v, front.v);
    }
    r.lat += clamp(LANES[r.lane] - r.lat, -dt * 0.9, dt * 0.9);
  }

  act(r, dt) {
    const p = r.kit.passive;
    r.rest -= dt;
    if (p.use && r.rest <= 0) {
      r.held = p.near(r, this) ? r.held + dt : 0;
      if (r.held > (p.hold || 0)) { r.held = 0; r.rest = p.every; this.emit('passive', { r }); p.use(r, this); }
    }
    r.cools.forEach((c, i) => { r.cools[i] = c - dt; });
    r.think -= dt;
    if (r.think > 0) return;
    r.think = 0.6;
    if (this.time < 2.5 || this.length - r.s < 2) return;
    for (const i of Math.random() < 0.5 ? [0, 1] : [1, 0]) {
      const a = r.kit.abilities[i];
      if (!r.ready(i) || (a.when && !a.when(r, this)) || Math.random() > (a.odds || 0.4)) continue;
      r.used[i]++; r.cools[i] = a.once ? Infinity : a.cool * (0.9 + Math.random() * 0.25); r.think = 1.4;
      this.emit('use', { r, a }); a.use(r, this);
      for (const o of this.others(r)) if (o.kit.passive.othersUse) { const n = o.boosts.length; o.kit.passive.othersUse(o, this); if (o.boosts.length > n) this.emit('passive', { r: o }); }
      break;
    }
  }

  passing() {
    const now = this.ranking();
    for (const r of this.order) for (const o of this.order) {
      if (r === o || r.done || o.done) continue;
      if (!r.kit.passive.passed || r.has('stun') || this.order.indexOf(o) < this.order.indexOf(r) || now.indexOf(o) > now.indexOf(r)) continue;
      const was = o.safe;
      r.kit.passive.passed(r, o, this);
      if (o.safe !== was) this.emit('passive', { r });
    }
    if (now[0] !== this.order[0]) this.emit('lead', { r: now[0] });
    this.order = now;
  }

  hazards(dt) {
    for (const r of this.racers) if (r.has('ram')) for (const o of this.others(r)) if (Math.abs(o.s - r.s) < 0.7 && Math.abs(o.lat - r.lat) < 0.62) this.strike(r, o, { stun: 1.3, icon: '💥' });
    for (const t of this.traps) {
      t.left -= dt;
      for (const r of this.racers) {
        if (t.met.has(r) || r.done || r.s < t.s || r.s > t.s + 1.2 || Math.abs(r.lat - t.lat) > t.wide) continue;
        t.met.add(r);
        if (this.strike(t.from, r, { ...t, ground: true }) && !t.keep) t.left = 0;
      }
      if (t.left <= 0) this.emit('gone', { t });
    }
    this.traps = this.traps.filter((t) => t.left > 0);
    if (this.cab) {
      const c = this.cab; c.s += 6.4 * dt; c.left -= dt;
      for (const r of this.racers) if (!c.met.has(r) && !r.done && Math.abs(r.s - c.s) < 0.7 && Math.abs(r.lat - c.lat) < 0.5) { c.met.add(r); this.strike(c.from, r, { stun: 1.8, icon: '🚕', ground: true }); }
      if (c.left <= 0) { this.cab = null; this.emit('taxi', { r: null }); }
    }
  }
}

// Runs quick practice races, a few at a time so the phone doesn't freeze, and counts the wins.
export async function chances(names, length, form, runs = 300, pause = () => new Promise((r) => { setTimeout(r, 0); })) {
  const wins = names.map(() => 0);
  for (let i = 0; i < runs; i++) {
    const race = new Race(names, length, undefined, form);
    while (!race.finished && race.time < 240) race.step(0.1);
    const first = race.racers.find((r) => r.place === 1);
    if (first) wins[first.i]++;
    if (i % 12 === 11) await pause();
  }
  return wins.map((w) => (w + 1) / (runs + names.length));
}
export const payout = (chance) => Math.round(Math.min(15, Math.max(1.1, 0.95 / chance)) * 10) / 10;
