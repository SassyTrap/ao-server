# Tiny Town

A userscript that adds a small 3D town to your phone's browser. A few characters
wander around it and do things: get ramen, sit in the café, chat, pet the cat.
You watch, follow whoever you like, and take photos to send elsewhere.

## Install

1. Use a browser with a userscript manager (Tampermonkey, Violentmonkey, or
   Userscripts on iPhone).
2. Open the raw `tiny-town.user.js` file and accept the install.
3. Open any https page and tap **Town** in the bottom left corner.

To show the button on one site only, change the `@match` line at the top of the
script, for example `// @match https://example.com/*`.

## Use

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

Edit `src/`, then run `npm install` and `npm run build`. The town layout is in
`src/world.js`, the city around it in `src/city.js`, events in `src/events.js`,
behaviour in `src/people.js`, Acro in `src/acro.js`, and the
camera, photos and buttons in `src/app.js`.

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
