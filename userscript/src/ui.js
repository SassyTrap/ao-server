// Tiny DOM helpers. No innerHTML and no <style> tags, so strict sites can't block them.
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k.startsWith('aria-')) node.setAttribute(k, v);
    else node[k] = v;
  }
  node.append(...children);
  return node;
}

export function sheet(css) { const s = new CSSStyleSheet(); s.replaceSync(css); return s; }

export const CSS = `
:host { all: initial; }
* { box-sizing: border-box; margin: 0; }
[hidden] { display: none !important; }
.app { position: fixed; inset: 0; z-index: 2147483647; background: #9fd4f3; color: #1d2a44; overflow: hidden;
  font: 500 15px/1.35 system-ui, -apple-system, Roboto, sans-serif; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; overscroll-behavior: contain; }
canvas.view { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
button { font: inherit; font-weight: 600; color: inherit; border: 0; background: #fff; border-radius: 12px; min-height: 44px; padding: 0 14px; cursor: pointer; touch-action: manipulation; }
button:active { transform: scale(.97); }
button:focus-visible, input:focus-visible { outline: 3px solid #1673e6; outline-offset: 2px; }
button:disabled { opacity: .45; }
button.main { background: #1673e6; color: #fff; }
.top, .bottom { position: absolute; left: 0; right: 0; display: flex; gap: 8px; align-items: center; padding: 10px; pointer-events: none; }
.top > *, .bottom > * { pointer-events: auto; }
.top { top: env(safe-area-inset-top, 0); justify-content: space-between; align-items: flex-start; }
.bottom { bottom: env(safe-area-inset-bottom, 0); justify-content: center; }
.status { background: #fffffff0; border-radius: 12px; padding: 11px 14px; min-width: 0; max-width: 74vw; }
.status b { font-weight: 700; }
.panel { position: absolute; left: 0; right: 0; bottom: 0; max-height: 72%; margin: 0 auto; max-width: 560px; background: #fff; border-radius: 18px 18px 0 0; padding: 14px 14px calc(14px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 10px; }
.row { display: flex; gap: 8px; align-items: center; }
.row > .grow { flex: 1; min-width: 0; }
.panel h2 { font-size: 18px; }
.panel p { color: #56627a; font-size: 14px; }
.panel button { background: #eaf0f8; }
.panel button.main { background: #1673e6; }
.panel input { width: 100%; height: 44px; border: 1.5px solid #b9c5d8; border-radius: 12px; padding: 0 12px; font: inherit; font-size: 16px; color: inherit; background: #fff; }
.list { overflow-y: auto; display: flex; flex-wrap: wrap; gap: 8px; align-content: flex-start; min-height: 120px; overscroll-behavior: contain; padding: 2px; }
.list button[aria-pressed=true] { background: #1673e6; color: #fff; }
.list figure { width: calc(33.33% - 6px); }
.list figure button { display: block; padding: 0; width: 100%; height: 100px; overflow: hidden; border: 3px solid transparent; background: #dfe7f2; }
.list figure button[aria-pressed=true] { border-color: #1673e6; background: #dfe7f2; }
.list canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
.crop { position: absolute; inset: 0; touch-action: none; cursor: crosshair; background: #0a152b33; }
.box { position: absolute; border: 2px solid #fff; box-shadow: 0 0 0 9999px #0a152b66; pointer-events: none; }
.flash { animation: flash .35s ease-out; }
@keyframes flash { from { background: #fff; } }
@media (prefers-reduced-motion: reduce) { .flash { animation: none; } }
`;
