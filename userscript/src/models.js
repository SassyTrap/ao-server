import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const BASE = 'https://raw.githubusercontent.com/lihaohong6/BlueArchiveModels/HEAD/';
const CACHE = 'tiny-town-models-v1';

// Decodes textures straight from memory. The stock loader goes through blob: URLs,
// which many sites block with their Content-Security-Policy.
class InlineTextures {
  constructor(parser) { this.parser = parser; this.name = 'INLINE_TEXTURES'; this.cache = new Map(); }
  loadTexture(index) {
    if (!this.cache.has(index)) this.cache.set(index, this.load(index));
    return this.cache.get(index);
  }
  async load(index) {
    const { json } = this.parser;
    const image = json.images[json.textures[index].source];
    const bytes = await this.parser.getDependency('bufferView', image.bufferView);
    const bitmap = await createImageBitmap(new Blob([bytes], { type: image.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    const tex = new THREE.Texture(bitmap);
    tex.flipY = false;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  }
}

function gmDownload(url, onProgress) {
  /* global GM, GM_xmlhttpRequest */
  const request = typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest
    : typeof GM === 'object' && GM && GM.xmlHttpRequest ? GM.xmlHttpRequest.bind(GM) : null;
  if (!request) return null;
  return new Promise((resolve, reject) => {
    const fail = (why) => reject(new Error(why));
    const pending = request({
      method: 'GET', url, responseType: 'arraybuffer', timeout: 90000,
      onprogress: (e) => e.total > 0 && onProgress?.(e.loaded / e.total),
      onload: (r) => (r.status === 200 && r.response ? resolve(r.response) : fail(`HTTP ${r.status}`)),
      onerror: () => fail('network error'),
      ontimeout: () => fail('timed out'),
    });
    pending?.catch?.(() => fail('network error'));
  });
}

// The standalone page can't reach GitHub, so it ships its own copies of some models.
let localUrl = null;
export function useLocalModels(urlFor) { localUrl = urlFor; }

async function download(name, onProgress) {
  if (localUrl) {
    const res = await fetch(localUrl(name));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.arrayBuffer();
  }
  const url = BASE + encodeURIComponent(`${name}.glb`);
  let cache = null;
  try {
    cache = await caches.open(CACHE);
    const hit = await cache.match(url);
    if (hit) return await hit.arrayBuffer();
  } catch { cache = null; }

  let bytes = null;
  try { bytes = await gmDownload(url, onProgress); } catch (e) { console.warn('[Tiny Town]', e); }
  if (!bytes) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    bytes = await res.arrayBuffer();
  }
  // Best effort: private tabs and full disks refuse this, which is fine.
  try { await cache?.put(url, new Response(bytes.slice(0))); } catch { /* not cached */ }
  return bytes;
}

// Drops every animation we don't use before parsing: most of each file is animation data.
function keepClips(glb, wanted) {
  const view = new DataView(glb);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('not a model file');
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb, 20, jsonLength)));
  const lower = wanted && wanted.map((n) => n.toLowerCase());
  json.animations = (json.animations || []).filter((a) => !lower || lower.includes(a.name.toLowerCase()));
  let text = new TextEncoder().encode(JSON.stringify(json));
  const padded = (text.length + 3) & ~3;
  const rest = new Uint8Array(glb, 20 + jsonLength);
  const out = new Uint8Array(20 + padded + rest.length).fill(0x20);
  const head = new DataView(out.buffer);
  head.setUint32(0, 0x46546c67, true); head.setUint32(4, 2, true); head.setUint32(8, out.length, true);
  head.setUint32(12, padded, true); head.setUint32(16, 0x4e4f534a, true);
  out.set(text, 20); out.set(rest, 20 + padded);
  return out.buffer;
}

export async function loadCharacter(name, clips, onProgress) {
  return parseModel(keepClips(await download(name, onProgress), clips));
}

export async function parseModel(glb) {
  const loader = new GLTFLoader().register((p) => new InlineTextures(p));
  const gltf = await loader.parseAsync(glb, '');
  return { root: gltf.scene, clips: gltf.animations };
}
