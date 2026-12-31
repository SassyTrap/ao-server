# Burrow Brawl

A 3D fighting game played on a flat 2D plane. Browser only; it is separate from the tsuserver code in this repository.

Run it from this folder, then open http://localhost:8000 (three.js loads from a CDN, so you need to be online):

    python3 -m http.server 8000

| Action | Keys |
| --- | --- |
| Walk | A / D or left / right |
| Jump (hold a direction for a diagonal somersault) | W, up or Space |
| Crouch | S or down |
| Light attack (press up to three times for jab, cross, uppercut) | J |
| Heavy attack, a spinning tail whip (uses one stamina segment) | K |
| Pause / restart | P / R |

Touch buttons appear on phones, and a gamepad stick or d-pad works too (A/X light, B/Y heavy).

- `src/moves.js`: attack timing, reach and damage
- `src/movement.js`: movement, hits, health and meters at a fixed 60 Hz, with tuning numbers in `MOVE`
- `src/poses.js`: every pose and attack animation, as keyframes
- `src/monster.js`: loads the fighter and turns poses into bone rotations; the rival is the same model with hues inverted
- `src/hud.js`: the painted HUD; `src/effects.js`: hit sparks; `src/stage.js`: scenery
- `src/input.js`, `src/main.js`: controls, round flow, camera

`assets/` is generated. `tools/rig.py` adds the skeleton and skin weights to the original static model, and
`tools/hud.py` assembles the HUD artwork, and `tools/town.py` cuts the stage out of the town map. Run them again only if the source art changes.

Tests: `node --test test/movement.test.mjs`

## Credits

Stage adapted from [Town Arena TDM Shooting Map](https://sketchfab.com/3d-models/town-arena-tdm-shooting-map-0bff6d8e0c244642bd254ba967ccbe2d)
by [00amza](https://sketchfab.com/00amza), licensed [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/).
Changes: cropped to one street, merged by texture, relit, and a truncated texture recovered.
