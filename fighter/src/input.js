// Keyboard, touch buttons and gamepad, merged into
// { left, right, up, down } while held, plus { light, heavy } once per press.
const KEYS = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyW: 'up', ArrowUp: 'up', Space: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyJ: 'light', KeyK: 'heavy',
};

export function createInput({ onPause, onRestart }) {
  const presses = [];         // attack presses not yet read by the game
  const press = (act) => { if ((act === 'light' || act === 'heavy') && presses.length < 3) presses.push(act); };
  const held = new Map(); // source (key code or pointer id) -> action
  const buttons = [...document.querySelectorAll('[data-act]')];
  const paint = () => {
    const on = new Set(held.values());
    for (const b of buttons) b.classList.toggle('on', on.has(b.dataset.act));
  };
  const release = (source) => { if (held.delete(source)) paint(); };

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) press(KEYS[e.code]); held.set(e.code, KEYS[e.code]); paint(); }
    else if (e.repeat) return;
    else if (e.code === 'KeyP' || e.code === 'Escape') onPause();
    else if (e.code === 'KeyR') onRestart();
  });
  addEventListener('keyup', (e) => release(e.code));
  addEventListener('blur', () => { held.clear(); paint(); });

  // A thumb can slide from one button to the next without lifting.
  const track = (e) => {
    const act = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-act]')?.dataset.act;
    if (act && held.get(e.pointerId) !== act) press(act);
    if (act) held.set(e.pointerId, act); else held.delete(e.pointerId);
    paint();
  };
  const pad = document.getElementById('pad');
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
    track(e);
  });
  addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) track(e); });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => release(e.pointerId));
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  function gamepad(act) {
    let pads = [];
    try { pads = navigator.getGamepads?.() ?? []; } catch { /* blocked by the host page */ }
    for (const p of pads) {
      if (!p) continue;
      const [x = 0, y = 0] = p.axes, b = (i) => p.buttons[i]?.pressed;
      if ({ left: x < -0.5 || b(14), right: x > 0.5 || b(15), up: y < -0.5 || b(12), down: y > 0.5 || b(13) }[act]) return true;
    }
    return false;
  }

  const padWas = {};
  function pollPadAttacks() {
    let pads = [];
    try { pads = navigator.getGamepads?.() ?? []; } catch { /* blocked by the host page */ }
    for (const [act, ids] of [['light', [0, 2]], ['heavy', [1, 3]]]) {
      const down = [...pads].some((p) => p && ids.some((i) => p.buttons[i]?.pressed));
      if (down && !padWas[act]) press(act);
      padWas[act] = down;
    }
  }

  return {
    clear() { presses.length = 0; },
    read() {
      pollPadAttacks();
      const on = new Set(held.values());
      const out = Object.fromEntries(['left', 'right', 'up', 'down'].map((a) => [a, on.has(a) || gamepad(a)]));
      const next = presses.shift(); // one press per frame, so none is swallowed
      return { ...out, light: next === 'light', heavy: next === 'heavy' };
    },
  };
}
