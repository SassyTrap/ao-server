import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const shared = { bundle: true, minify: true, format: 'iife', target: ['chrome100', 'firefox101', 'safari16.4'], legalComments: 'inline', loader: { '.glb': 'binary', '.bin': 'binary' } };

await build({
  ...shared,
  entryPoints: ['src/main.js'],
  outfile: 'tiny-town.user.js',
  banner: { js: `// ==UserScript==
// @name         Tiny Town
// @namespace    tiny-town
// @version      ${version}
// @description  A small 3D town where characters wander about, with a photo tool for sending pictures of them.
// @match        https://*/*
// @noframes
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @connect      raw.githubusercontent.com
// ==/UserScript==` },
});

// The standalone page: page/index.html + page/town.js + page/models/
await build({ ...shared, entryPoints: ['src/page.js'], outfile: 'page/town.js' });
