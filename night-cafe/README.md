# Moonbean's after hours

A first-person building to explore: a two-floor entertainment coffee shop at night, laid out from the architectural floor plan. There is no story, goal or free walking. Each place offers two to five choices on screen, to move on or use something, and the choices change with where you are. It is a base for a new game.

Run it from any static server: `cd night-cafe && python3 -m http.server`, then open the page. There is no build step.

Tap a choice, or press its number (1 to 5). Escape opens the menu.

## Changing the choices

`places.js` lists every place: where you stand, what you face, where you can go next and what you can use. Things to use are listed at the bottom, and what each one does is in `DO` in `main.js`. After editing places, run `node routes.mjs`. It checks that every place can be reached and offers two to five choices, then works out the walks and writes `routes.js`.

## House style: ink and lamplight

- **One palette.** `PAL` in `cafe.js` holds every colour. Any colour given to a prop is snapped to the nearest one.
- **One shape language.** Bean-back chairs, upside-down cup lamps, scalloped sofas, arched panels, brass lines.
- **Zones follow the plan's legend.** Teal service, amber seating, green aisles, red maintenance, violet offices.
- **One filter.** `paint.js` turns the picture into brush strokes, stepped light, hatched shadows and ink outlines. The strength is a slider in the menu.

## Files

- `cafe.js`: rooms, walls, props, lights and collision, as data. `ROOMS` is the floor plan
- `bake.mjs`: ray-traces the lighting into `light.png` (soft shadows, three bounces, four light circuits)
- `tex.js`: surfaces painted at load, and the sheet that holds all printed art
- `cast.js`: the five performers in 3D, built from their character sheets. They appear only in "Meet the performers" on the title screen; their spare heads sit on Beanie's shelf
- `art/`: posters, signs, menus, backdrops and patterns, scaled to game size. Replace a file to change it in the game. `ART-NEEDED.txt` lists what is still open
- `paint.js`: the ink and paint filter
- `places.js`: places and choices; `routes.mjs` turns them into the walking routes in `routes.js`
- `main.js`: walking, choices, flashlight, doors, lift, things to use
- `audio.js`: synthesised sound

**After any change to `cafe.js`, run `node bake.mjs`** (about 75 seconds on four cores), or the lighting will not line up. If furniture or walls moved, run `node routes.mjs` too.
