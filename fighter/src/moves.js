// Attack data, in frames at 60 Hz. An attack connects between `hitFrom` and `hitTo`.
// `chain` names the follow-up a queued light press leads to, allowed from frame `chainAt`.
export const ATTACKS = {
  light1: { total: 19, hitFrom: 4, hitTo: 7, reach: 2.0, damage: 5, stun: 27, push: 0.045, stop: 5, lunge: 0.03, chain: 'light2', chainAt: 10 },
  light2: { total: 22, hitFrom: 5, hitTo: 8, reach: 2.05, damage: 6, stun: 31, push: 0.05, stop: 6, lunge: 0.045, chain: 'light3', chainAt: 11 },
  light3: { total: 34, hitFrom: 7, hitTo: 11, reach: 2.05, damage: 9, stun: 32, push: 0.13, stop: 9, lunge: 0.05 },
  heavy: { total: 46, hitFrom: 17, hitTo: 22, reach: 2.35, damage: 18, stun: 38, push: 0.19, stop: 12, lunge: 0.03 },
};
export const isAttack = (state) => state in ATTACKS;
