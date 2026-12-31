import * as THREE from 'three';
import { objectGeometry } from './objects.js';

const { lerp, smoothstep, clamp } = THREE.MathUtils;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
const paint = (color, options) => new THREE.MeshLambertMaterial({ color, ...options });
const LOOK = Math.PI; // facing away from the usual camera side

// Each script is a generator. `yield 1.5` waits that many seconds and
// `yield () => done` waits until something is true. d is the Director.
export const EVENTS = {
  race: {
    title: 'The Big Race', need: 2,
    * run(d, [a, b]) {
      const from = -8.6, to = 8.2, lanes = [3.55, 4.25];
      d.crowd((p, i) => d.mark(p, to - 1.1 - i * 0.62, 2.72, 0), [a, b]);
      [a, b].forEach((p, i) => d.mark(p, from, lanes[i], Math.PI / 2));
      const ribbon = new THREE.Group(), tape = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 1.9), paint('#ff4d5e'));
      tape.position.y = 0.55;
      for (const k of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), paint('#ffffff')); post.position.set(0, 0.65, k * 0.95); ribbon.add(post); }
      ribbon.add(tape); d.prop(ribbon, to, 0, 3.9);
      d.shot({ at: [from + 0.1, 0.55, 3.9], width: 1.9, angle: 1.0, rise: 0.28, zoom: 0.85, over: 4 });
      d.talk(a, 'Loser buys the ramen.');
      yield 1.9;
      d.talk(b, 'Hope you brought your wallet.');
      yield 1.9;
      for (const n of ['3', '2', '1']) { d.big(n, 0.75); yield 0.75; }
      d.big('GO!', 0.8); d.caption('');
      const winner = pick([a, b]), loser = winner === a ? b : a, secs = 7.5;
      for (const p of [a, b]) { p.play('walk'); p.hurry(3.2); p.pose = null; }
      let t = 0;
      const place = (p) => { // the loser leads until just before the end
        const k = clamp(t / secs, 0, 1), swap = Math.sin(k * 9 + (p === a ? 0 : Math.PI)) * 0.03 * (1 - k);
        return lerp(from, to + 0.35, clamp(k + swap - (p === winner ? 0.05 * (1 - smoothstep(k, 0.62, 0.86)) : 0.09 * smoothstep(k, 0.66, 0.9)), 0, 1.1));
      };
      d.each((dt) => {
        if (t >= secs) return false;
        t += dt;
        for (const p of [a, b]) {
          p.group.position.x = place(p);
          p.stunt.tilt = 0.16;
          if (Math.random() < dt * 14) d.fx.dust([p.group.position.x - 0.2, 0.06, p.group.position.z], 1, { push: [-0.8, 0] });
        }
        return true;
      });
      const middle = () => [(a.group.position.x + b.group.position.x) / 2, 0.5, 3.9];
      d.shot({ follow: middle, width: 2.3, angle: 1.38, rise: 0.3 });
      yield 2.6;
      d.shot({ follow: middle, width: 1.9, angle: 1.42, rise: 0.1 });
      d.say(loser, '😏'); d.say(winner, '🔥');
      yield 2.3;
      d.shot({ at: [to - 0.5, 0.5, 3.9], width: 2.5, angle: 1.2, rise: 0.2, zoom: 0.8, over: 3 });
      yield () => t > secs - 0.75;
      d.rate = 0.3; // slow motion over the line
      yield () => winner.group.position.x > to - 0.1;
      tape.visible = false; d.fx.confetti([to, 1, 3.9], 120); d.shake(0.05);
      yield () => t >= secs;
      d.rate = 1;
      for (const p of [a, b]) { p.play('idle'); p.stunt.tilt = 0; p.faceTo = 1.1; }
      winner.pose = 'cheer'; loser.pose = 'droop'; d.crowdDo((p) => { p.pose = 'cheer'; });
      winner.play('reaction'); d.big(`${winner.name} wins!`, 2.6);
      d.shot({ at: d.near(winner, 0.55), width: 1.5, angle: 1.1, rise: 0.2, zoom: 0.8, over: 4 });
      d.say(winner, '🏆', 4); d.say(loser, '😭', 4);
      d.fx.confetti([to, 1.5, 3.9], 90);
      yield 2.4;
      d.shot({ at: d.near(loser, 0.5), width: 1.3, angle: 1.1, rise: 0.15 });
      d.talk(loser, 'I tripped. That didn\'t count.');
      yield 2.6;
    },
  },

  ramen: {
    title: 'Ramen Eating Contest', need: 2,
    * run(d, pair) {
      const [a, b] = pair[0].wheels ? [pair[1], pair[0]] : pair, X = -5.3, Z = 2;
      const seat = (p, x) => { if (p.wheels) d.mark(p, x, Z + 0.72, LOOK); else { d.mark(p, x, Z + 0.56, LOOK); p.seat = { x, z: Z + 0.56, h: 0.29 }; p.sit = 1; } };
      seat(a, X - (b.wheels ? 0.0 : 0.65)); seat(b, X + (b.wheels ? 0.75 : 0));
      d.crowd((p, i) => d.mark(p, X - 1.1 + i * 0.75, Z + 1.9 + (i % 2) * 0.2, LOOK), [a, b]);
      const bowl = objectGeometry('food/food_stew'), stacks = [[], []], mid = (a.group.position.x + b.group.position.x) / 2;
      const add = (i) => {
        const p = [a, b][i], n = stacks[i].length, mesh = new THREE.Mesh(bowl, d.app.world.paint);
        mesh.scale.setScalar(0.24);
        d.prop(mesh, p.group.position.x + 0.27, 0.5 + n * 0.062, Z + 0.02); mesh.rotation.y = n;
        stacks[i].push(mesh);
        d.fx.dust([mesh.position.x, mesh.position.y + 0.05, Z], 2, { scale: 0.5 });
      };
      d.shot({ at: [mid, 0.72, Z + 0.4], width: 1.75, angle: LOOK + 0.12, rise: 0.12, zoom: 0.85, over: 5 });
      d.talk(b, 'I skipped breakfast for this.');
      yield 2.1;
      d.talk(a, 'I skipped yesterday.');
      yield 2;
      d.big('EAT!', 0.9); d.caption('');
      const winner = pick([a, b]), w = winner === a ? 0 : 1, loser = [a, b][1 - w];
      a.pose = b.pose = 'sip';
      let wild = 0;
      d.each((dt) => { wild += dt; for (const p of [a, b]) if (p.pose === 'sip') { p.stunt.tilt = 0.07 + Math.sin(wild * 15 + (p === a ? 0 : 2)) * 0.06; if (Math.random() < dt * 5) d.fx.bits.burst([p.group.position.x, 0.75, Z + 0.35], 1, { colors: ['#ffe9a8', '#fff6d8'], spread: 0.5, up: [0.8, 1.6], life: 0.7, scale: 0.6 }); } return !d.over; });
      for (let n = 0; n < 5; n++) {
        add(w); if (n !== 3) add(1 - w);
        if (n === 1) { d.shot({ at: d.near(a, 0.65), width: 1.05, angle: LOOK - 0.35, rise: 0.05 }); d.say(a, '🔥'); }
        if (n === 2) { d.shot({ at: d.near(b, 0.65), width: 1.05, angle: LOOK + 0.35, rise: 0.05 }); d.say(b, '🍜'); }
        if (n === 3) { d.shot({ at: [mid, 0.75, Z + 0.3], width: 1.9, angle: LOOK, rise: 0.16, zoom: 0.85, over: 4 }); d.say(loser, '🥵'); d.crowdDo((p) => { p.pose = 'cheer'; }); }
        yield 1.25;
      }
      loser.pose = 'droop'; d.say(loser, '🤢', 3); d.caption(`${loser.name} has stopped chewing.`);
      yield 1.2;
      d.tween(0.7, (k) => { loser.stunt.tilt = k * k * 0.55; });
      yield 0.7;
      d.shake(0.05); d.fx.stars([loser.group.position.x, 0.8, Z + 0.2], 14);
      add(w); yield 0.4; add(w); yield 0.4;
      winner.pose = 'cheer'; winner.stunt.tilt = 0; winner.play('reaction');
      d.big(`${winner.name}: ${stacks[w].length} bowls!`, 2.8);
      d.shot({ at: d.near(winner, 0.72), width: 1.3, angle: LOOK + 0.2, rise: 0.08, zoom: 0.8, over: 4 });
      d.fx.confetti([mid, 1.3, Z + 0.3], 110); d.say(winner, '👑', 4);
      yield 2.4;
      d.talk(winner, 'Is there dessert?');
      yield 2.2;
    },
  },

  concert: {
    title: 'Live on Stage', need: 1, most: 2,
    * run(d, stars) {
      const Z = 7.3, xs = stars.length > 1 ? [-0.55, 0.55] : [0];
      stars.forEach((p, i) => { d.mark(p, xs[i], Z + 0.25, 0); p.stunt.y = 0.22; });
      d.crowd((p, i) => d.mark(p, [-0.95, 0.95, -1.7, 1.7][i % 4], 9.1 + (i % 2) * 0.12, LOOK), stars);
      d.dark(0.72);
      const cones = [-1.3, 0, 1.3].map((x, i) => {
        const g = new THREE.ConeGeometry(0.62, 3.2, 18, 1, true); g.translate(0, -1.6, 0);
        const beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: ['#ff7fae', '#ffe9a0', '#7fc8ff'][i], transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
        d.prop(beam, x, 3.3, Z + 0.1); return beam;
      });
      let t = 0, beat = 0, playing = false;
      d.each((dt) => {
        t += dt;
        cones.forEach((c, i) => { c.rotation.z = Math.sin(t * 1.4 + i * 2) * 0.24; c.rotation.x = Math.cos(t * 1.1 + i) * 0.12; });
        if (!playing) return true;
        const bounce = Math.abs(Math.sin(t * 6.3));
        stars.forEach((p, i) => { p.stunt.y = 0.22 + bounce * 0.05; p.stunt.roll = Math.sin(t * 6.3 + i) * 0.07; });
        d.crowdDo((p, i) => { p.stunt.y = Math.abs(Math.sin(t * 6.3 + i * 0.4)) * 0.1; });
        beat -= dt;
        if (beat < 0) { beat = 1; const p = pick(stars); d.say(p, pick(['🎵', '🎶', '🎤', '✨']), 0.9); d.fx.bits.burst([p.group.position.x, 1.1, Z + 0.3], 8, { spread: 1, up: [0.6, 1.8], gravity: 0.6, life: 1.4 }); }
        return true;
      });
      stars.forEach((p) => { p.setProp('mic'); p.pose = 'mic'; });
      const face = d.near(stars[0], 0.85);
      d.shot({ at: [0, 1, Z], width: 3, angle: 0, rise: 0.16, zoom: 0.85, over: 4 });
      yield 1.6;
      d.talk(stars[0], pick(['Hello, Tiny Town!', 'This one\'s about a sandwich I lost.', 'Everybody make some noise!']));
      yield 2.3;
      playing = true; d.caption(''); d.big('♪ ♫ ♪', 1.2); d.crowdDo((p) => { p.pose = 'cheer'; });
      d.shot({ at: face, width: 1.25, angle: 0.2, rise: 0.1, drift: -0.05 });
      yield 3.2;
      if (stars[1]) { d.shot({ at: d.near(stars[1], 0.85), width: 1.25, angle: -0.2, rise: 0.1, drift: 0.05 }); yield 2.6; }
      stars.forEach((p) => p.play('reaction'));
      d.shot({ at: [0, 0.8, Z + 1], width: 3.1, angle: 0.45, rise: 0.3, drift: -0.12 });
      yield 2.8;
      d.caption('And for the finale…');
      d.tween(1, (k) => stars.forEach((p) => { p.stunt.spin = k * Math.PI * 2; }));
      d.shot({ at: [0, 1.9, Z], width: 4.2, angle: 0, rise: 0.03, zoom: 0.9, over: 6 });
      stars.forEach((p) => { p.pose = 'cheer'; });
      for (let i = 0; i < 9; i++) { d.fx.firework([(Math.random() - 0.5) * 3.6, 2.9 + Math.random() * 1.1, Z - 1.4]); if (i % 3 === 0) d.shake(0.03); yield 0.45; }
      d.big('Encore!', 1.8); d.fx.confetti([0, 2.4, Z + 0.6], 130, { up: [0, 1.5] });
      yield 2.4;
    },
  },

  jackpot: {
    title: 'The Vending Machine Snaps', need: 1, most: 2,
    * run(d, [a, b]) {
      const machine = d.app.world.machine, X = machine.position.x, Z = -4;
      d.mark(a, X, Z + 0.78, LOOK); a.pose = 'reach';
      if (b) d.mark(b, X + 2.1, Z + 1.9, -2.4);
      d.undo(() => { machine.rotation.set(0, 0, 0); machine.position.set(X, 0, Z); machine.scale.setScalar(1); });
      d.shot({ at: [X, 0.6, Z + 0.4], width: 1.6, angle: -0.75, rise: 0.12, zoom: 0.85, over: 4 });
      d.talk(a, 'One lemon soda, please.');
      yield 2;
      d.caption('…'); d.say(a, '❓', 2);
      yield 1.5;
      d.talk(a, 'It ate my coin.'); d.say(a, '💢', 2);
      yield 1.7;
      d.caption(''); a.pose = 'push';
      for (let i = 0; i < 3; i++) {
        d.tween(0.32, (k) => { a.stunt.tilt = Math.sin(k * Math.PI) * 0.3; });
        yield 0.16;
        d.shake(0.035); d.fx.stars([X, 0.7, Z + 0.35], 7);
        d.tween(0.4, (k) => { machine.rotation.z = Math.sin(k * 16) * 0.09 * (1 - k); });
        yield 0.42;
      }
      a.pose = null;
      d.shot({ at: [X, 0.62, Z + 0.2], width: 1.1, angle: -0.5, rise: 0.05, zoom: 0.75, over: 2.4 });
      d.caption('The machine is making a noise.');
      let shaking = 0;
      d.each((dt) => { shaking += dt; const k = Math.min(1, shaking / 2) * (shaking > 5.2 ? 0 : 1); machine.rotation.z = Math.sin(shaking * 47) * 0.05 * k; machine.scale.set(1 + 0.06 * k * Math.abs(Math.sin(shaking * 21)), 1, 1 + 0.06 * k); return shaking < 5.4; });
      a.pose = 'shock'; d.say(a, '😨', 2);
      yield 2;
      d.caption(''); d.big('JACKPOT!', 2); d.shake(0.09);
      d.tween(0.5, (k) => { a.group.position.z = lerp(Z + 0.78, Z + 1.75, k); a.stunt.tilt = -Math.sin(k * Math.PI) * 0.6; a.stunt.y = Math.sin(k * Math.PI) * 0.35; });
      d.shot({ at: [X + 0.1, 0.6, Z + 1.2], width: 2.5, angle: -0.55, rise: 0.25, zoom: 0.9, over: 3 });
      for (let i = 0; i < 26; i++) { d.fx.cans.burst([X, 0.35, Z + 0.3], 3, { colors: ['#e2483d', '#3d7fe2', '#f2c14e', '#5cae58', '#e58fb0'], spread: 0.9, up: [1.2, 4.2], push: [0, 1.5], gravity: 7, life: 9, floor: 0.06, scale: 1.15 }); yield 0.1; }
      a.faceTo = -0.35; a.pose = 'cheer'; a.play('reaction'); d.say(a, '🤑', 4);
      d.shot({ at: d.near(a, 0.55), width: 1.7, angle: -0.3, rise: 0.2, zoom: 0.8, over: 4 });
      if (b) {
        b.play('walk'); b.hurry(2.4); b.faceTo = -2.0;
        d.tween(0.9, (k) => { b.group.position.set(lerp(X + 2.1, X + 0.85, k), 0, lerp(Z + 1.9, Z + 1.75, k)); });
        yield 0.9;
        b.play('idle'); b.faceTo = -0.7; b.pose = 'shock'; d.talk(b, 'What did you DO?');
        yield 2;
      }
      d.talk(a, 'Drinks are on me!');
      d.fx.confetti([X, 1.4, Z + 1.4], 60);
      yield 2.4;
    },
  },

  ufo: {
    title: 'Unidentified!', need: 1, most: 2,
    * run(d, [a, b]) {
      const X = 5.7, Z = 8.4;
      d.mark(a, X, Z, 0.05); if (b) d.mark(b, X - 1.1, Z + 0.25, 0.4);
      d.shot({ at: [X - (b ? 0.5 : 0), 0.55, Z], width: b ? 2.2 : 1.6, angle: 0, rise: 0.14, zoom: 0.92, over: 4 });
      d.talk(a, pick(['What a nice, normal evening.', 'Nothing ever happens in this town.']));
      yield 2.2;
      d.tween(1.4, (k) => d.dark(k * 0.66));
      d.caption(''); d.say(a, '❓'); if (b) { d.say(b, '❗'); b.faceTo = 1.6; }
      yield 1.4;
      const ship = new THREE.Group(), hull = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 12), new THREE.MeshLambertMaterial({ color: '#b9c0d6', emissive: '#4a4f70' }));
      hull.scale.y = 0.27;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.48, 18, 10, 0, 6.29, 0, 1.6), new THREE.MeshBasicMaterial({ color: '#9ff5e2', transparent: true, opacity: 0.75 })); dome.position.y = 0.16;
      const pilot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), new THREE.MeshBasicMaterial({ color: '#7be06a' })); pilot.position.y = 0.32;
      ship.add(hull, dome, pilot);
      const lamps = Array.from({ length: 9 }, (_, i) => { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshBasicMaterial({ color: '#fff' })), w = (i / 9) * 6.283; l.position.set(Math.sin(w) * 0.98, -0.05, Math.cos(w) * 0.98); ship.add(l); return l; });
      const cone = new THREE.CylinderGeometry(0.28, 0.72, 1, 24, 1, true); cone.translate(0, -0.5, 0);
      const beam = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: '#a5ffcf', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      ship.add(beam); d.prop(ship, X, 9, Z);
      let t = 0; const at = { y: 9, x: X };
      d.each((dt) => { t += dt; ship.position.set(at.x, at.y + Math.sin(t * 2) * 0.05, Z); ship.rotation.y = t * 0.7; lamps.forEach((l, i) => l.material.color.set((Math.floor(t * 7) + i) % 3 ? '#5a6bff' : '#fff2a0')); beam.scale.set(1, at.y, 1); return true; });
      d.shot({ at: [X, 1.55, Z], width: 3.2, height: 4, angle: 0, rise: 0.04 });
      d.tween(1.8, (k) => { at.y = lerp(9, 3, 1 - (1 - k) ** 3); });
      yield 1.8;
      d.big('?!', 1); a.pose = 'shock'; if (b) b.pose = 'shock';
      d.tween(0.4, (k) => { beam.material.opacity = k * 0.4; }); d.shake(0.03);
      yield 0.7;
      d.talk(a, 'Not again.');
      d.tween(3, (k) => { a.stunt.y = smoothstep(k, 0, 1) * 1.75; a.stunt.spin = k * k * 9; a.stunt.roll = Math.sin(k * 8) * 0.25; a.stunt.stretch = 1 + Math.sin(k * 20) * 0.04; });
      yield 1.3;
      d.shot({ follow: () => [X, 0.6 + a.stunt.y, Z], width: 1.7, angle: 0, rise: 0 });
      yield 1.7;
      d.caption(''); a.model.visible = false; if (a.prop) a.prop.visible = false;
      d.undo(() => { a.model.visible = true; });
      d.fx.stars([X, 2.5, Z], 30); d.tween(0.2, (k) => { beam.material.opacity = 0.4 * (1 - k); });
      yield 0.4;
      if (b) { d.shot({ at: d.near(b, 0.6), width: 1.2, angle: 0.1, rise: 0.05 }); b.faceTo = 0.15; d.talk(b, '…I\'ll tell the others you said bye.'); d.say(b, '👋', 2); b.pose = 'wave'; yield 2.4; } else { d.caption('A moment of silence.'); yield 1.4; }
      d.shot({ at: [X, 1.55, Z], width: 3.2, height: 4, angle: 0, rise: 0 });
      d.caption('');
      for (let i = 0; i < 3; i++) { d.tween(0.3, (k) => { hull.scale.set(1 + Math.sin(k * 3.14) * 0.15, 0.27 + Math.sin(k * 3.14) * 0.1, 1); }); yield 0.38; }
      a.model.visible = true; d.shake(0.05);
      d.tween(0.55, (k) => { a.stunt.y = 2.3 * (1 - k * k); a.stunt.spin = 0; a.stunt.roll = (1 - k) * 2.2; a.stunt.stretch = 1; });
      yield 0.55;
      d.fx.dust([X, 0.1, Z], 24, { spread: 1.6 }); d.shake(0.08); d.big('REJECTED', 1.8);
      d.tween(0.5, (k) => { a.stunt.stretch = 1 - Math.sin(k * 3.14) * 0.4; });
      d.tween(0.9, (k) => { at.y = lerp(3, 13, k * k); at.x = X + k * k * 9; });
      yield 1.1;
      d.tween(1, (k) => d.dark(0.66 * (1 - k)));
      a.pose = null; d.shot({ at: d.near(a, 0.55), width: 1.2, angle: 0.1, rise: 0.08, zoom: 0.85, over: 3 });
      d.say(a, '👽', 3); d.talk(a, 'They said I\'m "too much".');
      yield 2.8;
    },
  },

  geyser: {
    title: 'The Fountain Blows', need: 1, most: 2,
    * run(d, [a, b]) {
      d.mark(a, 0, 1.35, LOOK); if (b) d.mark(b, 1.25, 1.45, -2.2);
      d.app.world.city.pigeons.forEach((p) => d.app.world.city.scatter(p));
      d.shot({ at: [0.2, 0.6, 0.9], width: 2.3, angle: 0.8, rise: 0.16, zoom: 0.85, over: 4 });
      d.talk(a, 'Is it meant to make that sound?');
      let t = 0, power = 0.3;
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.2, 1, 14, 1), new THREE.MeshLambertMaterial({ color: '#8fdcf5', emissive: '#2b7fa0', transparent: true, opacity: 0.8 }));
      column.geometry.translate(0, 0.5, 0); d.prop(column, 0, 0.2, 0); column.visible = false;
      d.each((dt) => { t += dt; if (Math.random() < dt * 25 * power) d.fx.splash([0, column.visible ? 0.2 + column.scale.y : 0.85, 0], power > 0.6 ? 4 : 2, { spread: 1.2 + power, up: [0.6, 1.4 + power * 2] }); if (power) d.shakeNow(0.008 * power); return true; });
      yield 2.3;
      power = 0.7; d.caption('It is not.'); d.say(a, '😰', 2); a.pose = 'shock';
      yield 1.3;
      d.caption(''); d.big('WHOOSH!', 1.6); d.shake(0.1); power = 1.6; column.visible = true;
      let height = 0;
      d.tween(0.5, (k) => { a.group.position.z = 1.35 * (1 - k); a.stunt.y = Math.max(height + 0.2, Math.sin(k * Math.PI) * 1.2); });
      d.tween(1.2, (k) => { height = 2.6 * (1 - (1 - k) ** 3); });
      let riding = true;
      d.each((dt) => { if (!riding) return false; column.scale.set(1 + Math.sin(t * 22) * 0.08, Math.max(0.01, height + Math.sin(t * 6) * 0.12), 1); if (a.group.position.z < 0.05) { a.stunt.y = 0.2 + column.scale.y; a.stunt.roll = Math.sin(t * 5) * 0.24; a.stunt.spin += dt * 2.2; } return true; });
      d.shot({ at: [0, 1.7, 0], width: 3, height: 4.2, angle: 1.2, rise: 0.02 });
      yield 2;
      d.shot({ follow: () => [0, 0.65 + a.stunt.y, 0], width: 1.7, angle: 1.2, rise: 0.05 });
      a.pose = 'cheer'; d.say(a, '🤩', 3); d.talk(a, 'Actually, this is great!');
      yield 2.6;
      if (b) { b.faceTo = 0.55; d.shot({ at: d.near(b, 0.6), width: 1.3, angle: 0.7, rise: 0.05 }); d.talk(b, 'My turn! My turn!'); d.say(b, '✨', 2); b.pose = 'cheer'; yield 1.9; }
      d.caption('');
      d.shot({ at: [0, 1.3, 0.2], width: 2.8, height: 3.6, angle: 1.2, rise: 0.08 });
      yield 0.5;
      riding = false; column.visible = false; power = 0; a.pose = 'shock'; d.say(a, '😶', 1.2);
      yield 0.8; // hangs in the air for a moment
      const high = a.stunt.y, spin = a.stunt.spin % (Math.PI * 2);
      d.tween(0.45, (k) => { a.stunt.y = lerp(high, 0.12, k * k); a.group.position.z = k * 0.55; a.stunt.roll = 0; a.stunt.spin = spin * (1 - k); });
      yield 0.45;
      a.faceTo = a.group.rotation.y = 0.35;
      d.fx.splash([0, 0.35, 0.5], 80, { spread: 2.4, up: [2, 4.6] }); d.shake(0.1); d.big('SPLASH', 1.4);
      d.shot({ at: [0, 0.6, 0.6], width: 1.6, angle: 0.35, rise: 0.12, zoom: 0.82, over: 3.5 });
      a.pose = 'droop';
      yield 1.3;
      d.talk(a, 'Again.'); d.say(a, '💦', 3);
      yield 2.2;
      d.undo(() => a.group.position.set(0, 0, 1.4));
    },
  },

  gift: {
    title: 'A Mysterious Box', need: 2,
    * run(d, [a, b]) {
      const X = 0, Z = 9.3;
      d.mark(a, X - 0.62, Z, Math.PI / 2 - 0.4); d.mark(b, X + 0.62, Z, -Math.PI / 2 + 0.4);
      const box = new THREE.Group(), side = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.5), paint('#5aa9ff')); side.position.y = 0.21;
      const lid = new THREE.Group(), top = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), paint('#3f86e0'));
      const strap = (w, h, l, y) => { const s = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), paint('#ffd84d')); s.position.y = y; return s; };
      box.add(side, strap(0.1, 0.42, 0.51, 0.211), strap(0.51, 0.42, 0.1, 0.211)); lid.add(top, strap(0.11, 0.105, 0.57, 0), strap(0.57, 0.105, 0.11, 0));
      for (const k of [-1, 1]) { const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.026, 6, 12), paint('#ffd84d')); loop.position.set(k * 0.07, 0.1, 0); loop.rotation.set(0.4, k * 0.5, k * 0.5); lid.add(loop); }
      lid.position.y = 0.45; box.add(lid); d.prop(box, X, 0, Z + 0.1);
      d.shot({ at: [X, 0.5, Z], width: 1.9, angle: 0.1, rise: 0.2, zoom: 0.85, over: 4 });
      d.talk(b, 'I found this. It has your name on it.');
      yield 2.2;
      d.caption('The box moves.');
      let t = 0, alive = true;
      d.each((dt) => { t += dt; box.rotation.z = alive ? Math.sin(t * 26) * 0.07 * Math.max(0, Math.sin(t * 3.2)) : 0; return alive; });
      d.say(a, '❗', 2);
      d.shot({ at: [X, 0.3, Z + 0.1], width: 0.95, angle: 0.2, rise: 0.22, zoom: 0.75, over: 2.4 });
      yield 2.2;
      d.shot({ at: d.near(a, 0.65), width: 1.0, angle: 0.55, rise: 0.02 });
      d.talk(a, pick(['It\'s ticking.', 'Did it just sneeze?', 'You open it.']));
      yield 2;
      d.shot({ at: [X, 0.55, Z], width: 2, angle: 0, rise: 0.15, zoom: 0.8, over: 2.4 });
      d.caption(''); a.pose = 'reach';
      yield 1.5;
      alive = false; d.big('POP!', 1.3); d.shake(0.08);
      d.fx.confetti([X, 0.5, Z + 0.1], 150, { up: [2.5, 5] });
      d.tween(1.1, (k) => { lid.position.set(k * 0.9, 0.45 + Math.sin(k * Math.PI) * 1.7 - k * 0.4, k * 0.5); lid.rotation.set(k * 9, 0, k * 6); });
      for (const p of [a, b]) { p.pose = 'shock'; d.tween(0.45, (k) => { p.stunt.y = Math.sin(k * Math.PI) * 0.25; }); }
      const { cat, catHome } = d.app.world;
      d.undo(() => { cat.position.set(catHome[0], catHome[1], catHome[2]); cat.rotation.y = catHome[3]; });
      cat.rotation.y = 0.1;
      d.tween(0.6, (k) => { cat.position.set(X, 0.08 + Math.sin(k * Math.PI * 0.72) * 0.42, Z + 0.1); });
      yield 1.3;
      d.shot({ at: [X, 0.55, Z + 0.1], width: 0.95, angle: 0.1, rise: 0.12, zoom: 0.8, over: 3 });
      d.caption('Cat: "Mrow."');
      yield 2;
      d.shot({ at: [X, 0.55, Z], width: 1.9, angle: 0, rise: 0.15, zoom: 0.85, over: 4 });
      a.pose = 'cheer'; b.pose = 'cheer'; a.play('reaction'); d.say(a, '❤️', 4); d.say(b, '😂', 4);
      d.talk(a, 'BEST. PRESENT. EVER.');
      yield 2.8;
    },
  },

  cat: {
    title: 'Cat Stuck in a Tree', need: 1, most: 2,
    * run(d, [a, b]) {
      const { cat, catHome } = d.app.world, X = 3.6, Z = 5.8, top = 1.92;
      d.undo(() => { cat.position.set(catHome[0], catHome[1], catHome[2]); cat.rotation.set(0, catHome[3], 0); });
      const spot = { x: X - 0.05, z: Z + 0.95 };
      d.mark(a, spot.x, spot.z, LOOK); if (b) d.mark(b, X + 1.0, Z + 0.75, -2.3);
      cat.position.set(X, top, Z); cat.rotation.y = 0.3;
      d.shot({ at: [X, top + 0.1, Z], width: 1.25, angle: 0.45, rise: 0.02, zoom: 0.85, over: 3 });
      let t = 0, stuck = true;
      d.each((dt) => { t += dt; if (stuck) cat.rotation.z = Math.sin(t * 9) * 0.06; return !d.over; });
      d.caption('Cat: "MROOOW!"');
      yield 2.3;
      d.shot({ at: [X, 1, Z + 0.4], width: 2.4, height: 2.8, angle: 0.75, rise: 0.05, zoom: 0.92, over: 6 });
      d.talk(a, 'Hang on! I\'m coming!'); d.say(a, '❗', 2); a.pose = 'cheer';
      yield 1.8;
      d.caption('');
      for (let i = 0; i < 3; i++) { d.tween(0.55, (k) => { a.stunt.y = Math.sin(k * Math.PI) * (0.25 + i * 0.13); }); yield 0.55; d.fx.dust([spot.x, 0.05, spot.z], 5); yield 0.18; }
      if (b) { d.say(b, '🙄', 2); d.talk(b, 'You could just call it.'); yield 1.9; }
      a.pose = null; d.shot({ at: d.near(a, 0.6), width: 1.15, angle: 0.6, rise: 0.02 });
      a.faceTo = 0.5; d.talk(a, 'Here, kitty. I have fish.'); d.say(a, '🐟', 2.4);
      yield 2.4;
      d.caption(''); a.faceTo = 0.35;
      d.shot({ at: [X, 1.25, Z + 0.5], width: 2, height: 2.6, angle: 0.55, rise: 0.05 });
      yield 0.7;
      stuck = false; cat.rotation.z = 0; d.rate = 0.45; d.big('LEAP OF FAITH', 1.6);
      const head = a.top;
      d.tween(0.8, (k) => { cat.position.set(lerp(X, spot.x, k), lerp(top, head, k) + Math.sin(k * Math.PI) * 0.7, lerp(Z, spot.z, k)); cat.rotation.x = k * Math.PI * 2; });
      yield 0.8;
      d.rate = 1; cat.rotation.x = 0; cat.rotation.y = 0.35; d.shake(0.05); d.fx.stars([spot.x, head, spot.z], 22);
      d.tween(0.4, (k) => { a.stunt.stretch = 1 - Math.sin(k * Math.PI) * 0.2; });
      d.shot({ at: [spot.x, 0.8, spot.z], width: 1.35, angle: 0.4, rise: 0.05, zoom: 0.82, over: 4 });
      a.pose = 'shock';
      yield 1.6;
      d.big('Saved!', 1.6); d.say(a, null); a.pose = null; d.fx.bits.burst([spot.x, head + 0.2, spot.z], 26, { colors: ['#ff6b8b', '#ff9db3'], spread: 1, up: [0.8, 2.2], gravity: 0.6, life: 2 });
      d.talk(a, 'I live like this now.');
      yield 3;
    },
  },

  duel: {
    title: 'Showdown', need: 2,
    * run(d, [a, b]) {
      const X = 0, Z = 9.4, gap = 0.95;
      d.mark(a, X - gap, Z, Math.PI / 2); d.mark(b, X + gap, Z, -Math.PI / 2);
      d.tween(1, (k) => d.dark(k * 0.4));
      d.shot({ at: [X, 0.55, Z], width: 3, angle: 0, rise: 0.15, zoom: 0.95, over: 5 });
      d.talk(a, 'You ate the last pudding.');
      yield 2.1;
      d.shot({ at: d.near(b, 0.68), width: 0.95, angle: -0.75, rise: 0 });
      d.talk(b, 'It didn\'t have a name on it.'); d.say(b, '😏', 2);
      yield 2.1;
      d.shot({ at: d.near(a, 0.68), width: 0.95, angle: 0.75, rise: 0 });
      d.talk(a, 'It had MY name on it.'); d.say(a, '💢', 2);
      yield 2;
      d.caption('There is only one way to settle this.');
      d.shot({ at: [X, 0.6, Z], width: 3, angle: 0, rise: 0.13, zoom: 0.92, over: 5 });
      let t = 0, charging = true;
      d.each((dt) => { t += dt; for (const p of [a, b]) if (charging && Math.random() < dt * 20) d.fx.bits.burst([p.group.position.x, 0.1, Z], 1, { colors: p === a ? ['#ff8a5c', '#ffd166'] : ['#5aa9ff', '#b5f0ff'], spread: 0.35, up: [1.4, 2.6], gravity: 0, life: 0.8, wide: 0.3 }); return charging; });
      yield 1.6;
      d.caption(''); a.pose = b.pose = 'push';
      const hands = ['✊', '✋', '✌️'];
      for (const word of ['ROCK', 'PAPER', 'SCISSORS']) { d.big(word, 0.6); for (const p of [a, b]) d.tween(0.4, (k) => { p.stunt.y = Math.sin(k * Math.PI) * 0.12; }); d.shake(0.02); yield 0.65; }
      const i = Math.floor(Math.random() * 3), winner = pick([a, b]), loser = winner === a ? b : a;
      d.say(winner, hands[(i + 1) % 3], 3); d.say(loser, hands[i], 3); // paper beats rock, scissors beat paper, rock beats scissors
      charging = false; d.rate = 0.35; d.shake(0.1); d.fx.stars([X, 0.7, Z], 50, { spread: 3 });
      yield 0.6;
      d.rate = 1; const way = loser === a ? -1 : 1, start = loser.group.position.x;
      loser.pose = 'shock'; winner.pose = 'cheer';
      d.tween(1, (k) => { loser.group.position.x = start + way * k * 1.5; loser.stunt.y = Math.sin(k * Math.PI) * 1.1; loser.stunt.roll = -way * k * Math.PI * 2; });
      d.shot({ at: [X + way * 1.3, 0.75, Z], width: 2.9, angle: 0, rise: 0.15 });
      yield 1;
      loser.stunt.roll = 0; d.fx.dust([loser.group.position.x, 0.08, Z], 18, { spread: 1.3 }); d.shake(0.07);
      d.tween(0.4, (k) => { loser.stunt.stretch = 1 - Math.sin(k * Math.PI) * 0.35; });
      loser.pose = 'droop'; loser.faceTo = 0.2; d.say(loser, '😵', 3);
      yield 1;
      winner.faceTo = 0; winner.play('reaction'); d.big(`${winner.name} wins!`, 2.4); d.say(winner, '🍮', 4);
      d.shot({ at: d.near(winner, 0.6), width: 1.3, angle: 0.15, rise: 0.06, zoom: 0.8, over: 4 });
      d.fx.confetti([winner.group.position.x, 1.3, Z], 80);
      yield 1.8;
      d.talk(winner, 'You owe me a pudding.');
      yield 2.4;
    },
  },
};

// Runs the scripts above: moves people to their marks behind a quick fade, drives the
// camera, then puts everything back.
export class Director {
  constructor(app, screen) {
    this.app = app; this.screen = screen; this.fx = app.fx;
    this.on = false; this.recent = []; this.wait = 22; this.fade = 0; this.dim = 0;
    this.eye = new THREE.Vector3(); this.aim = new THREE.Vector3();
  }

  ready() { return this.app.people.filter((p) => p.state !== 'act'); }
  choose() {
    const n = this.ready().length;
    const names = Object.keys(EVENTS).filter((k) => EVENTS[k].need <= n);
    const fresh = names.filter((k) => !this.recent.includes(k));
    return pick(fresh.length ? fresh : names);
  }

  start(name = this.choose()) {
    if (this.on || !name) return false;
    const event = EVENTS[name], people = shuffle(this.ready());
    if (people.length < event.need) return false;
    // Whoever you're following is always in it.
    people.sort((a, b) => (b === this.app.followed) - (a === this.app.followed));
    this.cast = people.slice(0, event.most || event.need);
    this.recent = [...this.recent, name].slice(-4);
    Object.assign(this, { on: true, over: false, name, time: 0, rate: 1, jobs: [], undos: [], extras: [], hold: 0, until: null, camera: null, stage: 'out', trembling: 0, bigLeft: 0 });
    this.before = { eye: this.app.camera.position.clone(), aim: this.app.controls.target.clone() };
    this.app.controls.enabled = false;
    this.screen.open(event.title, this.cast.map((p) => p.name).join(this.cast.length > 1 ? ' & ' : ''));
    return true;
  }
  stop() { if (this.on && this.stage !== 'end') { this.over = true; this.stage = 'end'; } }

  // --- For scripts --------------------------------------------------------
  mark(p, x, z, face) { p.act(); p.group.position.set(x, 0, z); p.group.rotation.y = p.faceTo = face; p.was = null; }
  crowd(fn, except) { this.extras = this.ready().filter((p) => !except.includes(p)); this.extras.forEach(fn); }
  crowdDo(fn) { this.extras.forEach(fn); }
  prop(object, x, y, z) { object.position.set(x, y, z); this.app.scene.add(object); this.undo(() => { object.removeFromParent(); object.traverse((o) => { o.geometry?.dispose(); if (o.material && o.material !== this.app.world.paint) o.material.dispose(); }); }); }
  undo(fn) { this.undos.push(fn); }
  each(fn) { this.jobs.push(fn); }
  tween(secs, fn) { let t = 0; this.jobs.push((dt) => { t += dt; fn(Math.min(1, t / secs)); return t < secs; }); }
  say(p, icon, secs) { if (icon) p.say(icon, secs); else p.bubbleLeft = 0; }
  talk(p, text) { this.screen.caption(p.name, text); }
  caption(text) { this.screen.caption('', text); }
  big(text, secs) { this.screen.big(text); this.bigLeft = secs; }
  shake(k) { if (!this.app.calm) this.trembling = Math.max(this.trembling, k); }
  shakeNow(k) { this.shake(k); }
  dark(k) { this.dim = k; this.app.dim(k); }
  near(p, y) { return [p.group.position.x, y, p.group.position.z]; }

  // at/follow: what to look at. width: how much must fit across. angle: 0 looks from the
  // usual side. rise: steepness. zoom+over: slow push in. drift: slow turn, per second.
  shot({ at, follow, width, height = width * 0.8, angle = 0, rise = 0.15, zoom = 1, over = 4, drift = 0.015 }) {
    const look = follow ? follow() : at, up = Math.tan((this.app.camera.fov * Math.PI) / 360), across = up * this.app.camera.aspect;
    const far = Math.max(width / 2 / across, height / 2 / (up * 0.78), 1.5), target = new THREE.Vector3(...look);
    let best = angle;
    for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95]) { // step aside if a wall or tree is in the way
      const eye = new THREE.Vector3(look[0] + Math.sin(angle + turn) * far, look[1] + Math.sin(rise) * far, look[2] + Math.cos(angle + turn) * far);
      if (this.app.world.sees(eye, target)) { best = angle + turn; break; }
    }
    this.camera = { at, follow, far, angle: best, rise, zoom, over, drift, t: 0, cut: true };
  }

  // --- Per frame ------------------------------------------------------------
  update(dt) {
    if (!this.on) return;
    if (this.stage === 'out') { // fade out, move everyone, fade in
      this.fade += dt * 3.2;
      if (this.fade >= 1.25) {
        const event = EVENTS[this.name];
        this.stage = 'play';
        this.script = event.run(this, this.cast);
        this.step(0);
      }
    } else if (this.stage === 'end') {
      this.fade += dt * 3.6;
      if (this.fade >= 1.15) this.finish();
    } else {
      this.fade = Math.max(0, this.fade - dt * 2.6);
      if ([...this.cast, ...this.extras].some((p) => !this.app.people.includes(p))) this.stop(); // someone moved out
      else this.step(dt);
    }
    if (this.on) { this.bigLeft -= dt; if (this.bigLeft <= 0) this.screen.big(''); }
    this.screen.fade(Math.min(1, this.fade));
    if (this.on) this.frame(dt);
  }

  step(dt) {
    this.jobs = this.jobs.filter((job) => job(dt) !== false);
    this.hold -= dt;
    while (this.until ? this.until() : this.hold <= 0) {
      const { value, done } = this.script.next();
      if (done) { this.over = true; this.stage = 'end'; return; }
      this.until = typeof value === 'function' ? value : null;
      this.hold = this.until ? 0 : value;
    }
  }

  frame(dt) {
    const c = this.camera, camera = this.app.camera;
    if (!c) return;
    c.t += dt;
    const look = c.follow ? c.follow() : c.at, k = smoothstep(c.t / c.over, 0, 1), far = c.far * lerp(1, c.zoom, k), a = c.angle + c.drift * c.t;
    this.aim[c.cut ? 'copy' : 'lerp'](new THREE.Vector3(...look), 1 - Math.exp(-9 * dt)); c.cut = false;
    this.trembling *= Math.exp(-5 * dt);
    const s = this.trembling, r = () => (Math.random() - 0.5) * 2 * s;
    camera.position.set(this.aim.x + Math.sin(a) * Math.cos(c.rise) * far + r(), Math.max(0.12, this.aim.y + Math.sin(c.rise) * far + r()), this.aim.z + Math.cos(a) * Math.cos(c.rise) * far + r());
    camera.lookAt(this.aim);
    // Anyone else who strolls in front of the lens is left out of the shot.
    const x = this.aim.x - camera.position.x, z = this.aim.z - camera.position.z, long = x * x + z * z;
    for (const p of this.app.people) {
      if (this.cast.includes(p) || this.extras.includes(p)) continue;
      const px = p.group.position.x - camera.position.x, pz = p.group.position.z - camera.position.z, t = (px * x + pz * z) / long;
      p.group.visible = !(t > 0 && t < 1.12 && Math.hypot(px - x * t, pz - z * t) < 0.4 + 0.5 * t);
    }
  }

  finish() {
    this.undos.reverse().forEach((fn) => fn());
    for (const p of [...this.cast, ...this.extras]) p.release();
    this.app.people.forEach((p) => { p.group.visible = true; });
    this.dark(0); this.rate = 1; this.camera = null; this.on = false; this.script = null; this.fade = 0;
    this.app.camera.position.copy(this.before.eye); this.app.controls.target.copy(this.before.aim);
    this.app.controls.enabled = true;
    this.screen.close();
  }
}
