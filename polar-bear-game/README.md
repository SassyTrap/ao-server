# Night service: Bjorn

A first-person 3D repair horror demo for phones and desktop. Follow the service tape, open up a switched-off polar bear animatronic and replace his voice box without waking him.

## Run

Any static file server works; there is no build step.

    cd polar-bear-game && python3 -m http.server 8000

Then open <http://localhost:8000>. To play on a phone, open the same port on your computer's local IP address.

## Controls

Drag to look, tap to touch or pick up, press and hold when the tape says so. **Lean in** (or mouse wheel / Space) gets closer; **Replay tape** (or R, or tapping the tape deck) repeats the instruction.

## Files

- `main.js`: player, input, the `steps` array (every instruction, right answer and fatal mistake), game over
- `bear.js`: Bjorn, his internals and the props you handle
- `room.js`: workshop and lighting
- `sdf.js`: shape sculpting and fur
- `audio.js`: tape playback and synthesised sound effects
- `audio/`: narrator and bear lines, generated with Kokoro-82M (Apache-2.0)
- `vendor/`: three.js r180 (MIT)
