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
@media (max-width: 480px) { .bottom { gap: 6px; padding: 10px 6px; } .bottom button { padding: 0 11px; } }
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
.cine { position: absolute; inset: 0; color: #fff; pointer-events: none; }
.cine::before { content: ''; position: absolute; left: 0; right: 0; top: 0; height: calc(26px + env(safe-area-inset-top, 0px)); background: #0b0d18f2; }
.band { position: absolute; left: 0; right: 0; bottom: 0; background: #0b0d18f2; padding: 12px 14px calc(12px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 10px; align-items: center; }
.band p { min-height: 1.4em; font-size: 18px; font-weight: 600; text-align: center; text-wrap: balance; }
.band b { color: #ffd34d; font-weight: 700; margin-right: 4px; }
.band button { pointer-events: auto; background: #2a2f45; color: #fff; }
.band button.main { background: #1673e6; }
.fade { position: absolute; inset: 0; background: #0b0d18; opacity: 0; }
.title { position: absolute; left: 16px; right: 16px; top: 36%; text-align: center; font-size: 19px; font-weight: 600; opacity: 0; text-shadow: 0 2px 10px #000a; }
.title b { display: block; font-size: clamp(32px, 9.5vw, 60px); line-height: 1.05; font-weight: 900; color: #ffd34d; margin-bottom: 8px; text-wrap: balance; }
.title.go { animation: title 2.5s ease-out; }
@keyframes title { 0% { opacity: 0; transform: scale(1.5); } 12% { opacity: 1; transform: none; } 80% { opacity: 1; } 100% { opacity: 0; } }
.big { position: absolute; left: 10px; right: 10px; top: 13%; text-align: center; font-size: clamp(40px, 13vw, 92px); line-height: 1; font-weight: 900; color: #fff; -webkit-text-stroke: 8px #1d2a44; paint-order: stroke fill; text-wrap: balance; }
.big.go { animation: slam .28s ease-out; }
@keyframes slam { from { transform: scale(2.1) rotate(-5deg); opacity: 0; } }
.hud { position: absolute; inset: 0; pointer-events: none; }
.hud button, .hud .chip { pointer-events: auto; }
.white { position: absolute; inset: 0; background: #fff; opacity: 0; }
.raceTop { position: absolute; left: 0; right: 0; top: env(safe-area-inset-top, 0); padding: 8px; }
.standings { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; max-width: 560px; margin: 0 auto; }
.chip { display: flex; align-items: center; gap: 5px; min-height: 38px; padding: 0 8px 0 0; border-radius: 10px; background: #ffffffee; overflow: hidden; font-size: 14px; text-align: left; }
.chip b { align-self: stretch; display: grid; place-items: center; width: 26px; background: var(--own); color: #14203a; }
.chip .name { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.chip[aria-pressed=true] { box-shadow: 0 0 0 3px #1673e6; }
.chip .wait { opacity: .3; filter: grayscale(1); } .chip .spent { display: none; }
.progress { position: relative; height: 8px; margin: 12px auto 0; max-width: 540px; border-radius: 4px; background: #0b0d1899; }
.progress span { position: absolute; top: -4px; width: 16px; height: 16px; margin-left: -8px; border-radius: 50%; border: 2px solid #fff; }
.raceLow { position: absolute; left: 0; right: 0; bottom: 0; padding: 10px 10px calc(10px + env(safe-area-inset-bottom, 0px)); display: flex; flex-direction: column; gap: 8px; align-items: center; }
.feed { display: flex; flex-direction: column; gap: 4px; align-items: center; }
.feed div { background: #0b0d18cc; color: #fff; border-radius: 8px; padding: 4px 10px; font-size: 15px; }
.feed b { color: var(--own); }
.hud .big { top: 24%; left: 0; right: 0; transform-origin: 50% 50%; padding: 0 12px; text-align: center; white-space: normal; font-size: min(17vw, 92px); line-height: 1; }
.cut { position: absolute; left: 0; top: 60%; max-width: 88%; display: flex; gap: 10px; align-items: center; padding: 8px 26px 8px 14px; color: #14203a; background: var(--own); clip-path: polygon(0 0, 100% 0, calc(100% - 18px) 100%, 0 100%); opacity: 0; }
.cut span { font-size: 28px; } .cut small { display: block; font-size: 13px; font-weight: 600; } .cut b { font-size: 21px; font-weight: 900; line-height: 1.1; }
.cut.huge { padding: 14px 40px 14px 18px; } .cut.huge b { font-size: 31px; } .cut.huge span { font-size: 44px; }
.cut.go { animation: cut 1.5s ease-out; }
@keyframes cut { 0% { transform: translateX(-100%); opacity: 1; } 14%, 78% { transform: none; opacity: 1; } 100% { transform: translateX(-100%); opacity: 1; } }
.panel.lobby { max-height: 66%; padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }
.coins { font-size: 16px; }
.cards { flex: 1; min-height: 90px; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 8px; padding: 3px; }
.panel .card { display: flex; flex-direction: column; gap: 5px; width: 100%; padding: 10px 12px; text-align: left; font-weight: 500; background: #f1f5fa; flex: none; }
.panel .card[aria-pressed=true] { box-shadow: 0 0 0 3px #1673e6; background: #e6f0ff; }
.who { display: flex; align-items: center; gap: 8px; width: 100%; } .who > b { font-size: 17px; }
.dot { width: 24px; height: 24px; flex: none; border-radius: 50%; display: grid; place-items: center; background: var(--own); font-size: 13px; font-weight: 700; color: #14203a; }
.form { font-size: 13px; color: #56627a; white-space: nowrap; } .form.f4, .form.f3 { color: #0b7a46; } .form.f0, .form.f1 { color: #b3372e; }
.pays { margin-left: auto; text-align: right; font-size: 20px; font-weight: 800; line-height: 1.05; white-space: nowrap; } .pays small { display: block; font-size: 12px; font-weight: 500; color: #56627a; }
.move { display: flex; gap: 8px; font-size: 14px; line-height: 1.3; color: #3d4962; } .move .icon { width: 22px; flex: none; text-align: center; font-size: 16px; }
.move b { color: #1d2a44; } .move i { font-style: normal; font-size: 12px; color: #56627a; margin: 0 6px; } .move .what { display: block; }
.brief { display: flex; flex-wrap: wrap; gap: 2px 12px; font-size: 14px; color: #3d4962; }
@media (min-aspect-ratio: 1/1) { .panel.lobby, .panel.results { left: 12px; right: auto; bottom: 12px; margin: 0; width: min(400px, 44%); max-height: calc(100% - 80px); border-radius: 18px; } }
.chips button { flex: 1; padding: 0 6px; } .chips button[aria-pressed=true] { background: #1d2a44; color: #fff; }
.go { flex: none; }
.places { display: flex; flex-direction: column; gap: 6px; } .places div { display: flex; gap: 10px; align-items: center; padding: 6px 12px 6px 6px; background: #f1f5fa; border-radius: 10px; }
.places b { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 8px; background: var(--own); } .places .grow { flex: 1; }
.flash { animation: flash .35s ease-out; }
@keyframes flash { from { background: #fff; } }
@media (prefers-reduced-motion: reduce) { .flash, .big.go { animation: none; } .cut.go { animation-name: still; } .title.go { animation-name: plain; } }
@keyframes still { 0%, 90% { opacity: 1; } 100% { opacity: 0; } }
@keyframes plain { 0%, 80% { opacity: 1; } 100% { opacity: 0; } }
`;
