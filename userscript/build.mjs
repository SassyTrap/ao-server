import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
await build({
  entryPoints: ['src/main.js'],
  outfile: 'tiny-town.user.js',
  bundle: true, minify: true, format: 'iife', target: ['chrome100', 'firefox101', 'safari16.4'], legalComments: 'inline',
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
