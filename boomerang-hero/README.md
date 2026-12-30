# Kite's training deck

A first-person 3D hero shooter training range in chunky pixel art for phones and desktop. One hero, Kite, with a returning boomerang, a blade, two abilities and a hover passive.

## Run

No build step: `cd boomerang-hero && python3 -m http.server 8000`, then open <http://localhost:8000>.

## Controls

| | Desktop | Touch |
|---|---|---|
| Move / look | WASD / mouse | left thumb / drag right side or any button |
| Attack | left click or F | Throw/Slash button |
| Jump, hold in air to hover | Space | Jump/Hover button |
| Boost | Shift | Boost button |
| Tornado | E or right click | Tornado button |
| Switch weapon | Q, 1, 2 or wheel | Melee/Ranged button |

## Files

- `tuning.js`: every balance number (damage, range, cooldowns, speeds)
- `main.js`: Kite's kit, camera, input, HUD
- `view.js`: first-person arm and held weapon
- `hero.js`: Kite's full model (hero screen and portrait), boomerang and blade
- `dummies.js`: the `LIST` of dummies (name, health, colour, position, movement) and health bars
- `world.js`: map and collision
- `fx.js`, `audio.js`, `kit.js`: effects, synthesised sound, modelling helpers and the pixel surface shader
- `vendor/`: three.js r180 (MIT)
