// The painted HUD. Positions are pixels in the artist's 1672 x 941 canvas (see tools/hud.py),
// and each panel is scaled as one piece to fit the window.
import { MOVE } from './movement.js';

const WIDTH = 1672;
// [x, y, width, height] of every live layer. Power is measured inside its own panel.
const LAYERS = {
  left: {
    health: [119, 48, 609, 40], wins: [[273, 106], [312, 106]],
    stamina: [[427, 111, 80, 25], [505, 111, 81, 25], [583, 111, 77, 25]],
    power: [[222, 57, 92, 39], [303, 57, 92, 39], [382, 57, 90, 39]],
  },
  right: {
    health: [945, 48, 609, 40], wins: [[1368, 106], [1329, 106]],
    stamina: [[1049, 111, 80, 25], [1127, 111, 80, 25], [1205, 111, 77, 25]],
    power: [[39, 57, 91, 39], [118, 57, 91, 39], [197, 57, 90, 39]],
  },
};
const $ = (id) => document.getElementById(id);
const url = (name) => new URL(`../assets/hud/${name}.png`, import.meta.url).href;

function layer(parent, [x, y, w, h], image, className = '') {
  const el = document.createElement('i');
  el.className = `layer ${className}`;
  Object.assign(el.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  if (image) el.style.backgroundImage = `url("${url(image)}")`;
  parent.append(el);
  return el;
}

export function createHud() {
  const sides = ['left', 'right'].map((s) => {
    const at = LAYERS[s], power = $(`power-${s}`);
    return {
      s,
      ghost: layer($('hud'), at.health, `${s}_health_fill`, 'ghost'),
      health: layer($('hud'), at.health, `${s}_health_fill`, 'health'),
      stamina: at.stamina.map((r, i) => layer($('hud'), r, `${s}_stamina_${i + 1}`)),
      power: at.power.map((r, i) => layer(power, r, `${s}_power_${i + 1}`)),
      wins: at.wins.map(([x, y]) => layer($('hud'), [x + 6, y + 6, 22, 22], null, 'win')),
    };
  });
  // Meters empty toward each player's own edge of the screen.
  const crop = (el, amount, s) => {
    const cut = `${((1 - Math.min(1, Math.max(0, amount))) * 100).toFixed(1)}%`;
    const clip = s === 'left' ? `inset(0 ${cut} 0 0)` : `inset(0 0 0 ${cut})`;
    if (el.dataset.clip !== clip) { el.dataset.clip = clip; el.style.clipPath = clip; }
  };

  function fit() {
    const w = innerWidth, h = innerHeight, touch = matchMedia('(pointer:coarse)').matches;
    const k = Math.min(1, (w - 12) / WIDTH, (h * 0.27) / 220);
    document.documentElement.style.setProperty('--k', k);
    document.documentElement.classList.toggle('touch', touch);
  }
  addEventListener('resize', fit);
  fit();

  return {
    paint(fighters, wins, seconds) {
      sides.forEach((side, i) => {
        const f = fighters[i], { s } = side;
        crop(side.health, f.health / MOVE.maxHealth, s);
        crop(side.ghost, f.health / MOVE.maxHealth, s);
        for (const meter of ['stamina', 'power']) {
          side[meter].forEach((el, n) => crop(el, f[meter] - (s === 'left' ? n : 2 - n), s));
        }
        side.wins.forEach((el, n) => el.classList.toggle('on', n < wins[i]));
      });
      const shown = String(Math.ceil(seconds));
      if ($('timer').textContent !== shown) $('timer').textContent = shown;
    },
    combo(n) {
      if (n > 1) $('combo').firstElementChild.textContent = n;
      $('combo').classList.toggle('on', n > 1);
    },
    // Flash the stamina bar when there is not enough left for a heavy.
    denied() { for (const el of sides[0].stamina) el.parentElement.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], 220); },
  };
}
