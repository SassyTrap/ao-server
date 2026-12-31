# Tiny Town

A userscript for your phone's browser: automatic street races between up to four
characters, with play money to bet on them. Every racer has two abilities and a
passive of their own. Between races you can visit the small 3D town they live in
and take photos to send elsewhere.

## Install

1. Use a browser with a userscript manager (Tampermonkey, Violentmonkey, or
   Userscripts on iPhone).
2. Open the raw `tiny-town.user.js` file and accept the install.
3. Open any https page and tap **Town** in the bottom left corner.

To show the button on one site only, change the `@match` line at the top of the
script, for example `// @match https://example.com/*`.

## Race

- Tap a racer to read their abilities and bet on them, choose how much, and start.
  Coins are pretend and stay on your phone. If you run out you get 100 more.
- The odds come from 300 quick practice races with the same rules, so they count
  the line-up and how each racer feels today (from Tired to On fire).
- Abilities either recharge or work once per race. Racers use them on their own,
  and can dodge or block what is aimed at them.
- During the race, tap a name at the top to follow that racer. **Photo** takes a
  picture, **Speed** doubles the pace, and **Skip** goes straight to the result.
- **Racers** picks who runs, **Shuffle** picks four at random, and **Visit town**
  goes to the town. Tap **Race** there to come back.

## Town

- Drag to look around, pinch to zoom, drag two fingers to move.
- Tap someone to follow them. While following, tap a place or a piece of
  furniture to send them there, or tap the sky to stop.
- Every so often something big happens to one or two people, such as a race, a
  concert or a UFO, and the camera zooms in. Tap **Event** to start one yourself,
  **Photo** to capture it, or **Skip** to leave. To stop them starting on their
  own, use the switch at the bottom of **People**.
- **Photo** pauses the town. Drag a box around any part of the view, take
  the whole view, or take a portrait of everyone.
- **Album** sends photos through the phone's share menu, or saves them.

## Connect another userscript

```js
// Every photo arrives as a JPEG data: URL.
window.addEventListener('tinytown:photo', (e) => { console.log(e.detail); });

window.dispatchEvent(new Event('tinytown:open')); // open the town
window.dispatchEvent(new Event('tinytown:snap')); // photograph the current view
```

Any script on the page can listen for these events, including the site's own.

## Change it

Edit `src/`, then run `npm install` and `npm run build`. Abilities are in
`src/kits.js`, the race rules in `src/race-engine.js`, what a race looks like in
`src/race.js` and the circuit in `src/track.js`. The town layout is in
`src/world.js`, the city around it in `src/city.js`, events in `src/events.js`,
behaviour in `src/people.js`, Acro in `src/acro.js`, and the
camera, photos and buttons in `src/app.js`.

- **Abilities:** each racer's `pace` keeps the races fair. If you make an ability
  stronger, lower the pace a little (0.01 is about four points of win chance).
- **Objects:** list the KayKit models you want in `assets/objects.json`, then run
  `node make-objects.mjs <folder with the KayKit packs>`.
- **Standalone page:** `page/` works on any web host. Its character files aren't
  in this repository. Make them with
  `node make-page-models.mjs <folder with the original .glb files>`.

## Credits

Furniture, food, buildings, cars and trees are from the City Builder, Restaurant,
Furniture and Medieval Hexagon packs by [Kay Lousberg](https://www.kaylousberg.com)
(CC0).

Characters other than Acro are downloaded when needed from
[lihaohong6/BlueArchiveModels](https://github.com/lihaohong6/BlueArchiveModels)
and are not included here. The characters belong to their owners (Blue Archive,
Nexon Games).
