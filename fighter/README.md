# Burrow Brawl

A 3D fighting game played on a flat 2D plane. Browser only; it is separate from the tsuserver code in this repository.

Run it from this folder, then open http://localhost:8000 (three.js loads from a CDN, so you need to be online):

    python3 -m http.server 8000

| Action | Keys |
| --- | --- |
| Walk | A / D or left / right |
| Jump (hold a direction for a diagonal somersault) | W, up or Space |
| Crouch | S or down |
| Pause / restart | P / R |

Touch buttons appear on phones, and a gamepad stick or d-pad works too.

- `src/movement.js`: movement rules at a fixed 60 Hz, with all tuning numbers in `MOVE`
- `src/monster.js`: the creature, its palettes and its poses
- `src/stage.js`: scenery and lights
- `src/input.js`, `src/main.js`: controls, round flow, camera

Tests: `node --test test/movement.test.mjs`
