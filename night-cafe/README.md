# Moonbean's after hours

A first-person horror exploration game set in a modern two-floor coffee shop and family entertainment venue at night. Nobody is on screen: the three performers are away for repair. Find six notes, then leave.

Run it from any static server: `cd night-cafe && python3 -m http.server`, then open the page. There is no build step.

| Action | Computer | Phone |
| --- | --- | --- |
| Walk, run | W A S D, Shift | left thumb, push all the way |
| Look | mouse | drag on the right |
| Use | E or click | Use button, or tap |
| Flashlight | F | Light button |

- `cafe.js`: the building, props, lights, notes and collision, as data
- `bake.mjs`: ray-traces the lighting into `light.png` (soft shadows, three bounces, four light circuits)
- `tex.js`: surfaces, posters and signs, painted at load
- `main.js`: movement, flashlight, doors, events, arcade game, picture effects
- `audio.js`: synthesised sound; `audio/` holds the phone message

**After any change to `cafe.js`, run `node bake.mjs`** (about 45 seconds), or the lighting will not line up.
