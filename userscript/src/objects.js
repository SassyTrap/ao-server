import * as THREE from 'three';
import packed from '../assets/objects.bin';

// Reads assets/objects.bin (see make-objects.mjs): furniture and buildings with baked colours.
let bytes = null, index = null, start = 0;

export function objectGeometry(name) {
  if (!bytes) {
    bytes = packed.slice().buffer;
    const size = new DataView(bytes).getUint32(0, true);
    index = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size)));
    start = 4 + size;
  }
  if (!index[name]) throw new Error(`no object called ${name}`);
  const [offset, count, corners] = index[name];
  let at = start + offset;
  const position = Float32Array.from(new Int16Array(bytes, at, count * 3), (v) => v / 2000); at += count * 6;
  const order = new Uint16Array(bytes, at, corners); at += corners * 2;
  const normal = Float32Array.from(new Int8Array(bytes, at, count * 3), (v) => v / 127); at += count * 3;
  const paint = new Uint8Array(bytes, at, count * 3), c = new THREE.Color();
  const color = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.setRGB(paint[i * 3] / 255, paint[i * 3 + 1] / 255, paint[i * 3 + 2] / 255, THREE.SRGBColorSpace).toArray(color, i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setIndex(new THREE.BufferAttribute(order.slice(), 1));
  return g;
}
