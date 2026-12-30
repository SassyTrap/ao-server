# Kite's training deck

A 3D third-person hero shooter training range for phones and desktop. One hero, Kite, with a returning boomerang, a blade, two abilities and a glide passive.

## Run

No build step: `cd boomerang-hero && python3 -m http.server 8000`, then open <http://localhost:8000>.

## Controls

| | Desktop | Touch |
|---|---|---|
| Move / look | WASD / mouse | left thumb / drag right side or any button |
| Attack | left click or F | orange button |
| Jump, hold in air to glide | Space | jump button |
| Updraft leap | Shift | up-arrow button |
| Tornado | E or right click | funnel button |
| Switch weapon | Q, 1, 2 or wheel | blade/boomerang button |

## Files

- `tuning.js`: every balance number (damage, range, cooldowns, speeds)
- `main.js`: Kite's kit, camera, input, HUD
- `hero.js`: Kite's model and animation
- `dummies.js`: the `LIST` of dummies (name, health, colour, position, movement) and health bars
- `world.js`: map and collision
- `fx.js`, `audio.js`, `kit.js`: effects, synthesised sound, modelling helpers
- `vendor/`: three.js r180 (MIT)
