// Makes slim copies of downloaded models for the standalone page.
// Usage: node make-page-models.mjs <folder of original .glb files>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
const roster = JSON.parse(readFileSync('page/roster.json', 'utf8'));
const CLIPS = ['Cafe_Idle', 'Cafe_Walk', 'Cafe_Reaction'];
const pad = (n) => (n + 3) & ~3;
mkdirSync('page/models', { recursive: true });

roster.forEach((name, index) => {
  const glb = readFileSync(join(folder, `${name}.glb`));
  const jsonLength = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + jsonLength));
  const bin = glb.subarray(28 + jsonLength);
  json.animations = json.animations.filter((a) => CLIPS.includes(a.name));
  // Weapons are never shown, so leave their geometry out.
  for (const n of json.nodes) if (n.mesh !== undefined && /weapon/i.test(n.name)) { delete n.mesh; delete n.skin; }

  // Keep only the data something still refers to, renumbering as we go.
  const views = [], accessors = [], chunks = [], viewMap = new Map(), accessorMap = new Map(), meshMap = new Map(), meshes = [];
  let size = 0;
  const view = (i) => {
    if (!viewMap.has(i)) {
      const v = json.bufferViews[i], start = v.byteOffset || 0, bytes = bin.subarray(start, start + v.byteLength);
      viewMap.set(i, views.push({ ...v, buffer: 0, byteOffset: size }) - 1);
      chunks.push(bytes, Buffer.alloc(pad(bytes.length) - bytes.length));
      size += pad(bytes.length);
    }
    return viewMap.get(i);
  };
  const accessor = (i) => {
    if (!accessorMap.has(i)) {
      const a = { ...json.accessors[i] };
      if (a.bufferView !== undefined) a.bufferView = view(a.bufferView);
      if (a.sparse) throw new Error('sparse accessors are not handled');
      accessorMap.set(i, accessors.push(a) - 1);
    }
    return accessorMap.get(i);
  };
  const each = (o) => { for (const k in o) o[k] = accessor(o[k]); };
  for (const n of json.nodes) {
    if (n.mesh === undefined) continue;
    if (!meshMap.has(n.mesh)) {
      const mesh = json.meshes[n.mesh];
      for (const p of mesh.primitives) { each(p.attributes); (p.targets || []).forEach(each); if (p.indices !== undefined) p.indices = accessor(p.indices); }
      meshMap.set(n.mesh, meshes.push(mesh) - 1);
    }
    n.mesh = meshMap.get(n.mesh);
  }
  for (const s of json.skins || []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = accessor(s.inverseBindMatrices);
  for (const a of json.animations) {
    const used = new Map(), samplers = [];
    a.channels = a.channels.filter((c) => !(c.target.path === 'weights' && json.nodes[c.target.node].mesh === undefined));
    for (const c of a.channels) {
      if (!used.has(c.sampler)) { const s = a.samplers[c.sampler]; used.set(c.sampler, samplers.push({ ...s, input: accessor(s.input), output: accessor(s.output) }) - 1); }
      c.sampler = used.get(c.sampler);
    }
    a.samplers = samplers;
  }
  for (const i of json.images || []) i.bufferView = view(i.bufferView);
  Object.assign(json, { bufferViews: views, accessors, meshes, buffers: [{ byteLength: size }] });

  const text = Buffer.from(JSON.stringify(json));
  const body = Buffer.concat([text, Buffer.alloc(pad(text.length) - text.length, 0x20)]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + body.length + size, 8);
  head.writeUInt32LE(body.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  mid.writeUInt32LE(size, 0); mid.writeUInt32LE(0x004e4942, 4);
  const out = Buffer.concat([head, body, mid, ...chunks]);
  writeFileSync(`page/models/${index}.glb`, out);
  console.log(`${name}: ${(glb.length / 1e6).toFixed(1)} MB -> ${(out.length / 1e6).toFixed(2)} MB`);
});
