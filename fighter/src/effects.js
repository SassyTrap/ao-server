// Hit sparks: a flat ink-edged star plus a few flying chips. Pooled, so fights allocate nothing.
import * as THREE from 'three';

function starShape(points, inner, outer) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2, r = i % 2 ? inner : outer * (i % 4 ? 0.78 : 1);
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(s);
}

export function createEffects(scene) {
  const flat = (color) => new THREE.MeshBasicMaterial({ color, depthTest: false, fog: false });
  const layers = [[0x2b1230, 1.16], [0xf2543d, 1], [0xffcf3f, 0.74], [0xfffbe8, 0.44]].map(([c, s]) => [flat(c), s]);
  const star = starShape(8, 0.42, 1), chip = new THREE.CircleGeometry(0.06, 7);
  const pool = Array.from({ length: 4 }, () => {
    const g = new THREE.Group();
    layers.forEach(([m, s], i) => { const x = new THREE.Mesh(star, m); x.scale.setScalar(s); x.renderOrder = 10 + i; g.add(x); });
    const chips = Array.from({ length: 7 }, (_, i) => { const c = new THREE.Mesh(chip, layers[i % 2 ? 2 : 3][0]); c.renderOrder = 15; scene.add(c); c.visible = false; return c; });
    g.visible = false;
    scene.add(g);
    return { g, chips, age: 9, size: 1 };
  });
  let next = 0;
  return {
    hit(position, size, facing) {
      const s = pool[next++ % pool.length];
      s.age = 0; s.size = size; s.facing = facing;
      s.g.position.copy(position); s.g.position.z = 0.9;
      s.g.rotation.z = Math.random() * 3;
    },
    update(dt) {
      for (const s of pool) {
        s.age += dt;
        const t = s.age / (0.16 + s.size * 0.14);
        s.g.visible = t < 1;
        s.g.scale.setScalar(Math.max(0.001, s.size * (t < 0.3 ? 0.6 + t * 1.5 : 1.05 * (1 - (t - 0.3) / 0.7))));
        s.chips.forEach((c, i) => {
          const life = s.age / 0.45;
          c.visible = life < 1;
          if (!c.visible) return;
          const a = -0.9 + i * 0.32, v = (1.5 + (i % 3) * 0.6) * s.size;
          c.position.set(s.g.position.x + Math.cos(a) * v * s.age * 2.2 * s.facing, s.g.position.y + Math.sin(a) * v * s.age * 2.2 - s.age * s.age * 5, 0.9);
          c.scale.setScalar(s.size * 1.4 * (1 - life));
        });
      }
    },
  };
}
