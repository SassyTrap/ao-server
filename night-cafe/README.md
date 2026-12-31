# Moonbean's after hours

An animatronic repair game with a two-floor coffee shop around it. The page opens on the **repair bench**: Moka the cat has three faults (chest, left eye, right arm), and every step offers two to five choices of tool or action. Harmless mistakes give a hint. Dangerous ones cost a slip, and the third slip wakes him; finished repairs are kept. **Walk the café** opens the explorable building, which loads only when asked for.

Run it from any static server: `cd night-cafe && python3 -m http.server`, then open the page. There is no build step.

Tap a choice, or press its number (1 to 5). Escape opens the menu.

## Changing the repair

`options()` in `repair.js` lists every choice for every station and what it does. `slip(text)` is a dangerous mistake, `finish(job, text)` completes a repair, and `VIEW` holds the camera framing.

## Changing the café choices

`places.js` lists every place: where you stand, what you face, where you can go next and what you can use. Things to use are listed at the bottom, and what each one does is in `DO` in `main.js`. After editing places, run `node routes.mjs`. It checks that every place can be reached and offers two to five choices, then works out the walks and writes `routes.js`.

## House style: lamplight

- **One palette.** `PAL` in `cafe.js` holds every colour. Any colour given to a prop is snapped to the nearest one.
- **One shape language.** Bean-back chairs, upside-down cup lamps, scalloped sofas, arched panels, brass lines.
- **Zones follow the plan's legend.** Teal service, amber seating, green aisles, red maintenance, violet offices.
- **No filter over the picture.** `paint.js` only does exposure, a little glow and a soft vignette.

## Files

- `repair.js`: the repair bench: scene, lights, tiled floor, Moka's joints and insides, choices, finale
- `moka/works.mjs`: models his insides (music box, wiring, eye housing, forearm drive), bakes their shading and writes `works.js`. Run `node moka/works.mjs` after changing it (about 35 seconds). Their worn materials are `WORKS` in `tools.js`
- His movement is sprung: `aim` is the pose he wants, `kick()` shakes him, `fidget()` is what he does by himself. `S.look = 'react'` cuts the camera to his face
- The bench has three light sources: the hanging lamp (`LAMP`, brightness `LP`), your torch in close-ups, and his eyes. The room behind is left black on purpose
- `tools.js`: the hand tools, fuses, bulbs and gears
- `moka/`: Moka's supplied sculpt (`source.glb`). `prep.mjs` cuts it into 14 moving parts and writes `data.js`; `moka.jpg` is its texture; `load.js` reads both
- `cafe.js`: rooms, walls, props, lights and collision, as data. `ROOMS` is the floor plan
- `bake.mjs`: ray-traces the lighting into `light.png` (soft shadows, three bounces, four light circuits)
- `tex.js`: surfaces painted at load, and the sheet that holds all printed art
- `cast.js`: the five performers in 3D, built from their character sheets. They appear only in "Meet the performers" in the café menu; their spare heads sit on Beanie's shelf
- `art/`: posters, signs, menus, backdrops and patterns, scaled to game size. Replace a file to change it in the game. `ART-NEEDED.txt` lists what is still open
- `paint.js`: final colour and glow for the café
- `places.js`: places and choices; `routes.mjs` turns them into the walking routes in `routes.js`
- `main.js`: the café: walking, choices, flashlight, doors, lift, things to use
- `audio.js`: synthesised sound

**After any change to `cafe.js`, run `node bake.mjs`** (about 75 seconds on four cores), or the lighting will not line up. If furniture or walls moved, run `node routes.mjs` too.
