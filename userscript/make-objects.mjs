// Packs the town's furniture and buildings into assets/objects.bin.
// Usage: node make-objects.mjs <folder holding the four KayKit packs>
// Colours are baked from each pack's palette into the vertices, so at runtime
// everything can be merged into one mesh with no textures at all.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { PNG } from 'pngjs';

const names = JSON.parse(readFileSync('assets/objects.json', 'utf8'));
const files = new Map();
for (const f of readdirSync(process.argv[2], { recursive: true })) {
  if (!f.endsWith('.gltf')) continue;
  const name = f.split('/').pop().slice(0, -5), pack = /city/.test(f) ? 'city' : /restaurant/.test(f) ? 'food' : /furniture/.test(f) ? 'home' : 'land';
  files.set(`${pack}/${name}`, join(process.argv[2], f));
}
const pictures = new Map();
const picture = (path) => { if (!pictures.has(path)) pictures.set(path, PNG.sync.read(readFileSync(path))); return pictures.get(path); };

const index = {}, chunks = [];
let offset = 0;
for (const name of names) {
  const path = files.get(name);
  if (!path) throw new Error(`no such model: ${name}`);
  const g = JSON.parse(readFileSync(path, 'utf8'));
  const bins = g.buffers.map((b) => readFileSync(join(dirname(path), decodeURIComponent(b.uri))));
  const read = (i) => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const [size, get] = { 5121: [1, 'readUInt8'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] }[a.componentType];
    const out = [], bin = bins[v.buffer], start = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * size;
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out.push(bin[get](start + k * stride + c * size));
    return out;
  };
  const position = [], normal = [], color = [], order = [];
  const visit = (id, parent) => {
    const n = g.nodes[id], t = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
    if (n.matrix) throw new Error(`${name}: matrix nodes are not handled`);
    const spin = ([a, b, c]) => { // rotate by quaternion
      const ix = w * a + y * c - z * b, iy = w * b + z * a - x * c, iz = w * c + x * b - y * a, iw = -x * a - y * b - z * c;
      return [ix * w - iw * x - iy * z + iz * y, iy * w - iw * y - iz * x + ix * z, iz * w - iw * z - ix * y + iy * x];
    };
    const move = (p) => parent.move(spin([p[0] * s[0], p[1] * s[1], p[2] * s[2]]).map((v, i) => v + t[i]));
    const face = (p) => parent.face(spin(p));
    if (n.mesh !== undefined) for (const p of g.meshes[n.mesh].primitives) {
      const base = position.length / 3, P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), U = read(p.attributes.TEXCOORD_0);
      const m = g.materials[p.material].pbrMetallicRoughness, img = g.images[g.textures[m.baseColorTexture.index].source];
      const png = picture(join(dirname(path), decodeURIComponent(img.uri)));
      for (let i = 0; i < P.length / 3; i++) {
        position.push(...move(P.slice(i * 3, i * 3 + 3))); normal.push(...face(N.slice(i * 3, i * 3 + 3)));
        const wrap = (v, size) => Math.min(size - 1, Math.floor((v - Math.floor(v)) * size));
        const at = (wrap(U[i * 2 + 1], png.height) * png.width + wrap(U[i * 2], png.width)) * 4;
        color.push(png.data[at], png.data[at + 1], png.data[at + 2]);
      }
      for (const i of read(p.indices)) order.push(base + i);
    }
    for (const c of n.children || []) visit(c, { move, face });
  };
  for (const id of g.scenes[g.scene || 0].nodes) visit(id, { move: (p) => p, face: (p) => p });
  const count = position.length / 3;
  if (count > 65535) throw new Error(`${name} is too detailed`);
  const parts = [
    Buffer.from(Int16Array.from(position, (v) => Math.round(v * 2000)).buffer), // half-millimetre steps
    Buffer.from(Uint16Array.from(order).buffer),
    Buffer.from(Int8Array.from(normal, (v) => Math.round(v * 127)).buffer),
    Buffer.from(Uint8Array.from(color).buffer),
  ];
  const size = parts.reduce((a, b) => a + b.length, 0), pad = size % 2;
  index[name] = [offset, count, order.length];
  chunks.push(...parts, Buffer.alloc(pad)); offset += size + pad;
}
const head = Buffer.from(JSON.stringify(index)), padded = Buffer.concat([head, Buffer.alloc(head.length % 2, 0x20)]);
const size = Buffer.alloc(4); size.writeUInt32LE(padded.length);
writeFileSync('assets/objects.bin', Buffer.concat([size, padded, ...chunks]));
console.log(`${names.length} objects, ${(offset / 1024).toFixed(0)} KB`);
