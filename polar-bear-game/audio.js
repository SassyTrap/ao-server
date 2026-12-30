// Tape clips plus synthesised workshop sounds. Everything still runs, captioned, if audio is unavailable.
let ctx, out, tapeBus, noise, hiss, current;
const clips = {}, raw = {};
export const NAMES = ['intro', 'clamp', 'scarf', 'paw', 'latch', 'open', 'screws', 'wires', 'stop', 'resume', 'pull', 'fetch', 'seat', 'plug', 'test', 'close', 'relatch', 'outro', 'fail', 'b_test', 'b_broken', 'b_night'];

export const download = tick => Promise.all(NAMES.map(async n => {
  try { const r = await fetch(`audio/${n}.mp3`); if (r.ok) raw[n] = await r.arrayBuffer(); } catch { /* captions carry on alone */ }
  tick();
}));

export async function unlock() {
  if (ctx) return ctx.resume();
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); ctx.resume();
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.connect(ctx.destination);
  out = ctx.createGain(); out.connect(lim);
  tapeBus = ctx.createGain(); tapeBus.gain.value = 1.1; tapeBus.connect(out);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (type, f, g, q = .7) => {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain();
    s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = g;
    s.connect(b).connect(v).connect(out); s.start(); return v;
  };
  loop('lowpass', 130, .22); loop('bandpass', 420, .012, 3); hiss = loop('highpass', 3800, 0);
  for (const [f, g] of [[50, .035], [100, .018], [151, .006]]) { const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.value = f; v.gain.value = g; o.connect(v).connect(out); o.start(); }
  await Promise.all(Object.entries(raw).map(async ([n, b]) => { try { clips[n] = await ctx.decodeAudioData(b.slice(0)); } catch { /* skip */ } }));
}
export const mute = m => { if (out) out.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, .02); };
export const sleep = s => ctx && (s ? ctx.suspend() : ctx.resume());
export const length = (n, text) => clips[n]?.duration ?? text.length * .068 + 1;

export function stopTape() { if (current) { try { current.stop(); } catch { /* ended */ } current = null; } if (hiss) hiss.gain.setTargetAtTime(0, ctx.currentTime, .08); }
export function playTape(n) {
  stopTape(); if (!ctx) return;
  click(.25, 900); hiss.gain.setTargetAtTime(.011, ctx.currentTime, .03);
  if (clips[n]) { current = ctx.createBufferSource(); current.buffer = clips[n]; current.connect(tapeBus); current.start(ctx.currentTime + .15); }
}
export function playBear(n) { if (!ctx || !clips[n]) return; const s = ctx.createBufferSource(); s.buffer = clips[n]; s.connect(out); s.start(); }

function burst(dur, type, f0, f1, g, q = 1, at = 0) {
  if (!ctx) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain();
  s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + dur);
}
function tone(dur, type, f0, f1, g, at = 0, dest = out) {
  if (!ctx) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), v = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .012); v.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(v).connect(dest); o.start(t); o.stop(t + dur);
}
export const click = (g = .4, f = 1800) => { burst(.04, 'bandpass', f, f * .6, g, 2); tone(.03, 'square', f * .3, f * .15, g * .15); };
export const clank = () => { burst(.09, 'bandpass', 2400, 700, .6, 2); tone(.35, 'triangle', 640, 590, .12); tone(.25, 'sine', 1510, 1480, .06); };
export const thunk = () => { tone(.22, 'sine', 120, 45, .7); burst(.1, 'lowpass', 900, 200, .5); };
export const cloth = () => burst(.7, 'bandpass', 900, 2200, .16, .6);
export const creak = () => { for (let i = 0; i < 16; i++) tone(.05, 'sawtooth', 190 + i * 9 + Math.random() * 30, 140, .035, i * .045 + Math.random() * .02); };
export const servo = (d = .5, g = .06) => { tone(d, 'sawtooth', 210, 330, g); tone(d, 'square', 424, 655, g * .3); };
export const ratchet = () => { for (let i = 0; i < 5; i++) burst(.025, 'highpass', 2600, 2000, .14, 1, i * .055); };
export const spark = () => { for (let i = 0; i < 4; i++) burst(.03, 'highpass', 5000, 2500, .3, 1, i * .04 + Math.random() * .03); };
export const dread = () => { tone(2.6, 'sine', 58, 41, .5); tone(2.4, 'sawtooth', 87, 82, .05); tone(2.4, 'sawtooth', 92, 88, .05); };
export const powerDown = () => { tone(1.3, 'sawtooth', 160, 28, .16); clank(); };
export function roar() {
  if (!ctx) return; const t = ctx.currentTime, sh = ctx.createWaveShaper(), c = new Float32Array(257), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  for (let i = 0; i < 257; i++) c[i] = Math.tanh((i / 128 - 1) * 5);
  sh.curve = c; bp.type = 'peaking'; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(420, t + 1.3); bp.gain.value = 14; g.gain.value = .55;
  sh.connect(bp).connect(g).connect(out);
  for (const [a, b, l] of [[95, 60, .5], [143, 78, .4], [610, 380, .22], [647, 350, .22], [1130, 700, .1]]) tone(1.5, 'sawtooth', a, b, l, 0, sh);
  burst(1.4, 'bandpass', 1500, 300, .9, .8);
}
