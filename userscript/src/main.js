import { el, sheet } from './ui.js';

let app = null, opening = false;
const host = el('div');
const root = host.attachShadow({ mode: 'open' });
root.adoptedStyleSheets = [sheet(`
  :host { all: initial; }
  button { position: fixed; left: 10px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); z-index: 2147483646; min-height: 44px; padding: 0 16px;
    border: 0; border-radius: 12px; background: #1673e6; color: #fff; font: 600 15px system-ui, sans-serif; box-shadow: 0 2px 8px #0004; }
`)];
const button = el('button', { onclick: () => open() }, 'Town');
root.append(button);

async function open() {
  if (app || opening) return app;
  opening = true;
  button.textContent = 'Opening…';
  try {
    // Nothing heavy runs on the page until this point.
    const { App } = await import('./app.js');
    app = new App(() => { app = null; host.hidden = false; button.style.display = ''; });
    button.style.display = 'none';
    button.textContent = 'Town';
  } catch (e) {
    console.error('[Tiny Town]', e);
    button.textContent = 'Town can\'t start here (no WebGL)';
  }
  opening = false;
  return app;
}

// For other userscripts: ask for the town or a photo, and listen for 'tinytown:photo'.
window.addEventListener('tinytown:open', open);
window.addEventListener('tinytown:snap', async () => (await open())?.snap());

document.documentElement.append(host);
