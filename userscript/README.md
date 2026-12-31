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
- **Take photos** pauses the town. Drag a box around any part of the view, take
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
`src/world.js`, behaviour in `src/people.js`, and the camera, photos and buttons
in `src/app.js`.

Models are downloaded when needed from
[lihaohong6/BlueArchiveModels](https://github.com/lihaohong6/BlueArchiveModels)
and are not included here. The characters belong to their owners (Blue Archive,
Nexon Games).
