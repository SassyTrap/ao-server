import * as THREE from 'three';

const ramp = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });

// Ink outline: the same mesh again, inside out and slightly inflated along its normals.
const outlines = new Map();
export function outlineMaterial(width) {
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
