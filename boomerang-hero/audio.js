// All sound is synthesised.
let c, out, nz; const loops = {};
export function unlock() {
  if (c) return void c.resume(); const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A(); c.resume(); const l = c.createDynamicsCompressor(); l.threshold.value = -14; l.connect(c.destination); out = c.createGain(); out.gain.value = .8; out.connect(l);
  nz = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (n, f, q, lfo, depth) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), v = c.createGain(), o = c.createOscillator(), og = c.createGain(); s.buffer = nz; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.value = 1 - depth; o.frequency.value = lfo; og.gain.value = depth; o.connect(og).connect(a.gain); v.gain.value = 0; s.connect(b).connect(a).connect(v).connect(out); s.start(); o.start(); loops[n] = v; };
  loop('fly', 900, 1.6, 15, .5); loop('glide', 520, 1.1, 9, .4); loop('tornado', 260, .8, 3.5, .35); loop('wind', 400, .4, .13, .5); level('wind', .03);
}
export const level = (n, v) => loops[n]?.gain.setTargetAtTime(v, c.currentTime, .06);
export const mute = m => out && out.gain.setTargetAtTime(m ? 0 : .8, c.currentTime, .02);
export const pause = p => c && (p ? c.suspend() : c.resume());
function hiss(d, f0, f1, g, q = 1, at = 0) { if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = nz; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); v.gain.setValueAtTime(.0001, t); v.gain.linearRampToValueAtTime(g, t + d * .2); v.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + d); }
function tone(d, w, f0, f1, g, at = 0) { if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), v = c.createGain(); o.type = w; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(out); o.start(t); o.stop(t + d); }
export const toss = () => { hiss(.28, 500, 1900, .5); tone(.14, 'triangle', 260, 420, .1); };
export const hit = () => { tone(.13, 'square', 330, 90, .2); hiss(.09, 2600, 900, .6, 1.5); tone(.09, 'sine', 1250, 1150, .14); };
export const wall = () => { tone(.1, 'triangle', 210, 90, .3); hiss(.07, 1500, 600, .4); };
export const grab = () => { tone(.07, 'triangle', 300, 500, .25); hiss(.05, 1800, 1200, .3); };
export const ready = () => tone(.09, 'sine', 880, 1180, .07);
export const deny = () => tone(.12, 'square', 150, 120, .06);
export const jump = () => hiss(.12, 400, 800, .15);
export const land = () => tone(.1, 'sine', 120, 55, .3);
export const leap = () => { hiss(.6, 250, 2600, .9, .7); tone(.4, 'sine', 90, 340, .4); };
export const cast = () => { hiss(.8, 300, 1500, .8, .6); tone(.6, 'sawtooth', 110, 240, .06); };
export const slash = () => hiss(.17, 3400, 1300, .5, 1.2);
export const swap = () => { tone(.05, 'square', 700, 900, .05); hiss(.07, 3000, 4500, .15); };
export const kill = () => { tone(.16, 'triangle', 620, 620, .18); tone(.28, 'triangle', 930, 930, .18, .08); hiss(.3, 700, 200, .5, .6); };
