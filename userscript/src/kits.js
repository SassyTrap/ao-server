import EVERYONE from './roster.json';
import PACES from './paces.json'; // speeds that make the mixed kits fair, found by simulating many races

// What each racer can do. Each has two abilities and one passive.
//   type: attack (hits others) | self | others (affects others without an attack roll) | stage (changes the track)
//   cool: seconds before it can be used again, or once: true for the strongest ones
//   when: only tried if this is true. odds: chance to use it each time they think about it (default 0.4)
//   big: gets the camera's attention. r is the racer using it, g the race (see race-engine.js).
const near = (r, g, d) => g.others(r).filter((o) => Math.abs(o.s - r.s) < d);
const ahead = (r, g, d = 99) => g.others(r).filter((o) => o.s > r.s && o.s - r.s < d).sort((a, b) => a.s - b.s);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const chasing = (r, g) => ahead(r, g, 14).length > 0;

const A = (name, icon, type, text, rule, use, more = {}) => ({ name, icon, type, text, ...(rule === 'once' ? { once: true, big: true } : { cool: rule }), use, ...more });
const P = (name, icon, text, tick) => ({ name, icon, text, ...tick });

export const KITS = {
  Acro: { pace: 0.973, dodge: 0.1,
    abilities: [
      A('Chariot Charge', '🛞', 'attack', 'Charges at full speed for 3s and knocks over anyone in the way.', 16, (r, g) => { g.boost(r, 1.42, 3); g.status(r, 'ram', 3); }),
      A('Red Jewel Flare', '💎', 'attack', 'A blinding red flash. Everyone ahead is dazzled for 1.8s.', 'once', (r, g) => { g.emit('flash', { r }); for (const o of ahead(r, g)) g.strike(r, o, { stun: 1.8, icon: '💫' }); }, { when: (r, g) => ahead(r, g).length > 1 || (r.s > g.length * 0.6 && ahead(r, g).length) }),
    ],
    passive: P('Rolling Momentum', '⚙️', 'Keeps speeding up, by as much as 9%, until something hits.', { speed: (r) => 1 + Math.min(0.09, r.clean * 0.0075) }) },
  Shiroko: { pace: 1.008, dodge: 0.2,
    abilities: [
      A('Bike Sprint', '🚲', 'self', 'Pedal-to-the-metal burst of speed for 3s.', 14, (r, g) => g.boost(r, 1.42, 3)),
      A('Drone Strike', '🚀', 'attack', 'A drone fires a missile at the racer ahead and spins them out.', 13, (r, g) => g.shoot(r, ahead(r, g)[0], { stun: 1.5, icon: '🚀', color: '#5ad1ff' }), { when: chasing }),
    ],
    passive: P('Slipstream', '💨', 'After 2s close behind someone, slingshots forward.', { every: 6, hold: 2, near: (r, g) => ahead(r, g, 2.4).length, use: (r, g) => g.boost(r, 1.3, 1.4) }) },
  Hoshino: { pace: 0.999, dodge: 0.12,
    abilities: [
      A('Tactical Shield', '🛡️', 'self', 'Blocks the next attack or trap for up to 8s, with a small push forward.', 14, (r, g) => { g.status(r, 'shield', 8); g.boost(r, 1.16, 3); }),
      A('Nap Time', '😴', 'others', 'Yawns. Everyone nearby gets sleepy and slows down for 3s.', 16, (r, g) => near(r, g, 7).forEach((o) => g.slow(o, 0.58, 3, '💤')), { when: (r, g) => near(r, g, 7).length }),
    ],
    passive: P('Second Wind', '🐳', 'After 4s in last place, wakes up and sprints.', { every: 11, hold: 4, near: (r, g) => g.place(r) === g.racers.length, use: (r, g) => g.boost(r, 1.36, 2.4) }) },
  Serika: { pace: 1.014, dodge: 0.15,
    abilities: [
      A('Rage Dash', '💢', 'self', 'Very fast for 2.5s, then out of breath for 1.5s.', 14, (r, g) => { g.boost(r, 1.68, 2.5); g.after(2.5, () => g.slow(r, 0.82, 1.5, '😮‍💨')); }),
      A('Ramen Spill', '🍜', 'stage', 'Spills hot broth across two lanes behind. Whoever steps in it slips.', 11, (r, g) => { g.trap(r, { back: 0.8, wide: 0.62, life: 14, look: 'broth', stun: 1.3, icon: '🍜' }); }, { when: (r, g) => g.others(r).some((o) => o.s < r.s) }),
    ],
    passive: P('Elbow Room', '😾', 'Shoves anyone who runs alongside for 2s, so they lose balance and slow down.', { every: 6, hold: 2, near: (r, g) => near(r, g, 1).length, use: (r, g) => g.strike(r, near(r, g, 1.3)[0], { stun: 0.7, slow: [0.7, 1.4], icon: '👊', push: true }) }) },
  Yuuka: { pace: 0.962, dodge: 0.14,
    abilities: [
      A('Perfect Calculation', '🧮', 'self', 'Works out the ideal line: dodges everything for 5s and runs a bit faster.', 17, (r, g) => { g.status(r, 'sure', 5); g.boost(r, 1.2, 5); }),
      A('Tax Audit', '🧾', 'others', 'Audits whoever is in first. They slow down for 3s, and the refund is a small boost.', 17, (r, g) => { const o = g.ranking()[0]; g.slow(o, 0.55, 3, '🧾'); g.boost(r, 1.2, 3); }, { when: (r, g) => g.place(r) > 1 }),
    ],
    passive: P('Balanced Budget', '💰', 'Every 9s without being hit pays out a small boost.', { every: 9, near: (r) => r.clean > 6, use: (r, g) => g.boost(r, 1.24, 1.8) }) },
  Hina: { pace: 1.045, dodge: 0.13,
    abilities: [
      A('Suppressing Fire', '🔫', 'attack', 'Sprays everyone within reach ahead. Each hit slows for 2.5s.', 15, (r, g) => ahead(r, g, 14).forEach((o, i) => g.shoot(r, o, { slow: [0.55, 2.5], icon: '💥', color: '#c59bff', delay: i * 0.15 })), { when: chasing }),
      A('Wings Out', '🦇', 'self', 'Flies for 3.5s: faster, and safe from everything on the ground.', 18, (r, g) => { g.status(r, 'fly', 3.5); g.boost(r, 1.26, 3.5); }),
    ],
    passive: P('Prefect\'s Glare', '👁️', 'Anyone who overtakes may freeze up for a moment.', { passed: (r, o, g) => { if (Math.random() < 0.45) g.strike(r, o, { stun: 0.9, icon: '🥶' }); } }) },
  Aru: { pace: 1.033, dodge: 0.12,
    abilities: [
      A('Hard-boiled Shot', '💼', 'attack', 'An exploding shot at the racer ahead. One in four backfires.', 11, (r, g) => { if (Math.random() < 0.25) { g.emit('boom', { r }); g.stun(r, 1.1, '💥'); } else g.shoot(r, ahead(r, g)[0], { stun: 1.9, icon: '💥', color: '#ff7a5c' }); }, { when: chasing }),
      A('Getaway Taxi', '🚕', 'stage', 'A taxi tears down the track in one lane. Better not be in it.', 21, (r, g) => g.taxi(r), { big: true }),
    ],
    passive: P('Happy Accident', '😎', 'When hit, sometimes gets blasted forward instead, as if that was the plan.', { struck: (r, g) => { if (Math.random() < 0.35) { g.boost(r, 1.7, 1.3); return true; } return false; } }) },
  Arisu: { pace: 0.994, dodge: 0.1,
    abilities: [
      A('Sword of Light', '⚡', 'attack', 'A giant beam down the whole track. Hits everyone ahead very hard.', 'once', (r, g) => { g.emit('beam', { r }); g.after(0.35, () => ahead(r, g).forEach((o) => g.strike(r, o, { stun: 2.3, icon: '⚡', aim: 0.1 }))); }, { when: (r, g) => ahead(r, g).length > 1 || (r.s > g.length * 0.6 && ahead(r, g).length) }),
      A('Level Up!', '🆙', 'self', 'Gains 3% speed for the rest of the race, up to three times.', 11, (r, g) => { r.level = (r.level || 0) + 1; r.power += 0.03; g.boost(r, 1.2, 1); }, { when: (r) => (r.level || 0) < 3, odds: 0.7 }),
    ],
    passive: P('Quest Item', '🧪', 'Sometimes finds a potion that clears slowdowns and gives a boost.', { every: 9, near: () => Math.random() < 0.04, use: (r, g) => { g.cleanse(r); g.boost(r, 1.28, 1.8); } }) },
  Koyuki: { pace: 1.019, dodge: 0.2,
    abilities: [
      A('Lucky Dice', '🎲', 'self', 'Rolls a die. High is a huge boost, a one is a fall.', 9, (r, g) => { const n = 1 + Math.floor(Math.random() * 6); g.emit('note', { r, text: `rolled a ${n}` }); if (n === 1) g.stun(r, 1.1, '😭'); else g.boost(r, 1 + n * 0.1, 2.4); }),
      A('Number Bomb', '💣', 'attack', 'Sticks a bomb on the nearest racer. It goes off 3s later and hits anyone close.', 16, (r, g) => g.bomb(r, near(r, g, 9).sort((a, b) => Math.abs(a.s - r.s) - Math.abs(b.s - r.s))[0]), { when: (r, g) => near(r, g, 9).length }),
    ],
    passive: P('Nihaha!', '🤣', 'Laughs when someone else gets hit, and often gets a little faster.', { othersHit: (r, g) => { if (Math.random() < 0.45) g.boost(r, 1.2, 1.4); } }) },
  Mimori: { pace: 0.982, dodge: 0.24,
    abilities: [
      A('Paper Wards', '📜', 'self', 'Clears slowdowns and blocks the next hit.', 15, (r, g) => { g.cleanse(r); g.status(r, 'shield', 7); g.boost(r, 1.18, 2.5); }),
      A('Petal Storm', '🌸', 'stage', 'Blossoms blow against everyone else for 5s.', 21, (r, g) => { g.weather(r, 'petals', 5, 0.84); g.boost(r, 1.1, 5); }, { big: true }),
    ],
    passive: P('Graceful Step', '🪭', 'Every dodged attack gives a burst of speed.', { dodged: (r, g) => g.boost(r, 1.34, 1.8) }) },
  Reisa: { pace: 0.998, dodge: 0.13,
    abilities: [
      A('Justice Barrage', '🎆', 'stage', 'Fireworks rain on the track ahead of the pack for 5s.', 19, (r, g) => g.barrage(r, 7), { big: true, when: chasing }),
      A('Challenger Appears!', '🌟', 'others', 'Swaps places with the racer just ahead.', 'once', (r, g) => g.swap(r, ahead(r, g)[0]), { when: (r, g) => { const o = ahead(r, g)[0]; return o && o.s - r.s > 1.8; } }),
    ],
    passive: P('Rival Spirit', '🔥', 'Runs 4% faster while someone is just ahead.', { speed: (r, g) => (ahead(r, g, 6).length ? 1.04 : 1) }) },
  'Hatsune Miku': { pace: 1.003, dodge: 0.14,
    abilities: [
      A('World Is Mine', '🎤', 'stage', 'Turns the track into a concert. Everyone else may have to stop and dance.', 'once', (r, g) => { g.weather(r, 'concert', 3, 1); g.others(r).forEach((o) => { if (Math.random() < 0.72) g.stun(o, 2, '💃', 'dance'); else g.emit('dodge', { r: o }); }); }, { when: (r, g) => r.s > g.length * 0.25 }),
      A('Encore Beat', '🎵', 'self', 'Runs to the beat, faster for 4s.', 14, (r, g) => g.boost(r, 1.3, 4)),
    ],
    passive: P('Crowd Favourite', '📣', 'Every so often the crowd cheers and gives a boost.', { every: 8, near: () => Math.random() < 0.05, use: (r, g) => g.boost(r, 1.26, 1.7) }) },
  Chiaki: { pace: 0.992, dodge: 0.17,
    abilities: [
      A('Flash Photo', '📸', 'attack', 'Blinds everyone close by, then slows them.', 13, (r, g) => { g.emit('flash', { r }); near(r, g, 5).forEach((o) => g.strike(r, o, { stun: 0.8, slow: [0.65, 1.6], icon: '📸' })); }, { when: (r, g) => near(r, g, 5).length }),
      A('Breaking News', '📰', 'others', 'Reporters crowd whoever is leading and slow them for 3.5s.', 17, (r, g) => { const o = g.ranking()[0]; g.slow(o, 0.58, 3.5, '🎙️'); }, { when: (r, g) => g.place(r) > 1 }),
    ],
    passive: P('Scoop!', '🏃', 'Hurries whenever another racer uses an ability.', { othersUse: (r, g) => { if (Math.random() < 0.5) g.boost(r, 1.2, 1.5); } }) },
  Hanae: { pace: 0.997, dodge: 0.15,
    abilities: [
      A('Vitamin Shot', '💊', 'self', 'Clears slowdowns and runs faster for 3s.', 12, (r, g) => { g.cleanse(r); g.boost(r, 1.34, 3); }),
      A('Wrong Syringe', '💉', 'attack', 'Jabs the racer ahead. Usually sleep medicine. Sometimes it was the vitamins.', 12, (r, g) => { const o = ahead(r, g)[0]; if (Math.random() < 0.25) { g.boost(o, 1.4, 2); g.emit('note', { r, text: 'grabbed the vitamins by mistake' }); } else g.shoot(r, o, { stun: 2, icon: '💤', color: '#ff9dbb', how: 'sleep' }); }, { when: chasing }),
    ],
    passive: P('First Aid', '🩹', 'Recovers from stuns twice as fast.', { tough: 0.5 }) },
  'Natsu (Band)': { pace: 1.000, dodge: 0.13,
    abilities: [
      A('Milk Break', '🥛', 'self', 'Stops for a drink, then goes very fast for 4s.', 16, (r, g) => { g.stun(r, 0.7, '🥛', 'drink'); g.after(0.7, () => g.boost(r, 1.52, 4)); }),
      A('Drum Solo', '🥁', 'stage', 'Shakes the ground. Everyone else on foot may stumble.', 18, (r, g) => { g.emit('quake', { r }); g.others(r).forEach((o) => { if (!o.has('fly')) g.strike(r, o, { stun: 1.1, icon: '🥁', aim: -0.15 }); }); }, { big: true }),
    ],
    passive: P('On the Beat', '🎶', 'A tiny boost every 4 seconds.', { every: 4, near: () => true, use: (r, g) => g.boost(r, 1.13, 1.2) }) },
  'Kayoko (New Year)': { pace: 1.002, dodge: 0.16,
    abilities: [
      A('Scary Face', '😠', 'attack', 'Turns around and glares. Racers nearby freeze for 1.4s.', 14, (r, g) => near(r, g, 6).forEach((o) => g.strike(r, o, { stun: 1.4, icon: '😱' })), { when: (r, g) => near(r, g, 6).length }),
      A('Smoke Screen', '🌫️', 'stage', 'Leaves smoke over the whole track that slows anyone running through.', 15, (r, g) => g.trap(r, { back: 1, wide: 9, life: 12, look: 'smoke', slow: [0.55, 2.4], icon: '🌫️', keep: true }), { when: (r, g) => g.others(r).some((o) => o.s < r.s) }),
    ],
    passive: P('Keep Your Distance', '🖤', 'Racers right alongside run 7% slower.', { aura: [1.8, 0.93] }) },
  'Haruna (New Year)': { pace: 0.979, dodge: 0.13,
    abilities: [
      A('Gourmet Bomb', '🍱', 'attack', 'Lobs a lunch box at the leader. The blast catches anyone nearby.', 14, (r, g) => { const o = g.ranking()[0]; g.shoot(r, o, { stun: 1.6, icon: '💥', color: '#ffd166', blast: 2 }); }, { when: (r, g) => g.place(r) > 1 }),
      A('Free Samples', '🍡', 'stage', 'Sets up snacks on the track ahead. Racers may stop to eat.', 15, (r, g) => { for (let i = 0; i < 3; i++) g.trap(r, { at: r.s + 6 + i * 3.5, lat: (Math.random() * 2 - 1) * 0.8, wide: 0.4, life: 22, look: 'snack', stun: 1.6, icon: '😋', how: 'eat' }); }),
    ],
    passive: P('Dinner Awaits', '🍽️', 'Gets hungrier, and 11% faster, over the last third of the race.', { speed: (r, g) => (r.s > g.length * 0.66 ? 1.11 : 1) }) },
};

// Everyone else gets their own mix of the abilities above. No two mixes are the same.
const moves = Object.values(KITS).flatMap((k) => k.abilities), habits = Object.values(KITS).map((k) => k.passive);
const rest = EVERYONE.filter((n) => !KITS[n]);
const made = new Map();
export function kitFor(name) {
  if (!made.has(name)) made.set(name, mix(name));
  return made.get(name);
}
function mix(name) {
  if (KITS[name]) return KITS[name];
  const i = Math.max(0, rest.indexOf(name)), round = Math.floor(i / moves.length), first = i % moves.length;
  return { pace: PACES[name] || 1, dodge: 0.11 + (i % 7) * 0.015, abilities: [moves[first], moves[(first + 1 + round * 5) % moves.length]], passive: habits[(i * 5 + round) % habits.length] };
}
