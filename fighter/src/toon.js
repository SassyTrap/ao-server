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
