# Moonbean's after hours

A first-person horror exploration game set in a two-floor entertainment coffee shop at night, laid out from the architectural floor plan. Nobody is on screen: the five performers are away for repair. Find six notes, then leave.

Run it from any static server: `cd night-cafe && python3 -m http.server`, then open the page. There is no build step.

| Action | Computer | Phone |
| --- | --- | --- |
| Walk, run | W A S D, Shift | left thumb, push all the way |
| Look | mouse | drag on the right |
| Use | E or click | Use button, or tap |
| Flashlight | F | Light button |

## House style: ink and lamplight

- **One palette.** `PAL` in `cafe.js` holds every colour. Any colour given to a prop is snapped to the nearest one.
- **One shape language.** Bean-back chairs, upside-down cup lamps, scalloped sofas, arched panels, brass lines.
- **Zones follow the plan's legend.** Teal service, amber seating, green aisles, red maintenance, violet offices.
- **One filter.** `paint.js` turns the picture into brush strokes, stepped light, hatched shadows and ink outlines. The strength is a slider in the menu.

## Files

- `cafe.js`: rooms, walls, props, lights, notes and collision, as data. `ROOMS` is the floor plan
- `bake.mjs`: ray-traces the lighting into `light.png` (soft shadows, three bounces, four light circuits)
- `tex.js`: surfaces, posters and signs, painted at load
- `paint.js`: the ink and paint filter
- `main.js`: movement, flashlight, doors, lift, events, arcade game
- `audio.js`: synthesised sound; `audio/` holds the phone message

**After any change to `cafe.js`, run `node bake.mjs`** (about 75 seconds on four cores), or the lighting will not line up.
