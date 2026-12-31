import * as THREE from 'three';

const ramp = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });

// Ink outline: the same mesh again, inside out and slightly inflated along its normals.
const outlines = new Map();
function outlineMaterial(width) {
  if (!outlines.has(width)) {
    const m = new THREE.MeshBasicMaterial({ color: 0x2b1230, side: THREE.BackSide });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>',
        `vec3 transformed = position + normal * ${width.toFixed(4)};`);
    };
    m.customProgramCacheKey = () => `outline${width}`;
    outlines.set(width, m);
  }
  return outlines.get(width);
}

export function mesh(geometry, material, outline = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  if (outline) m.add(new THREE.Mesh(geometry, outlineMaterial(outline)));
  return m;
}

export const ball = (x, y = x, z = x, detail = 24) => new THREE.SphereGeometry(1, detail, Math.ceil(detail * 0.7)).scale(x, y, z);

// A curved, tapering spike through the given points. Used for horns, tufts and the tail.
export function spike(points, radius, tip = 0.04, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 10, g = new THREE.TubeGeometry(curve, steps, radius, sides);
  const pos = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (sides + 1)) / steps;
    curve.getPointAt(t, c);
    v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(1 - (1 - tip) * t ** 1.4).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
