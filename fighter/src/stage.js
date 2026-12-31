// The town street. Scenery only; nothing here affects the fight.
// Built from "Town Arena TDM Shooting Map" by 00amza (CC-BY-4.0), see tools/town.py.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const url = (name) => new URL(`../assets/town/${name}`, import.meta.url).href;

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 512);
  s.addColorStop(0, '#d9527a'); s.addColorStop(0.4, '#f98a5c'); s.addColorStop(0.72, '#ffc766'); s.addColorStop(1, '#fff0b0');
  g.fillStyle = s; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#ffd9a870';
  for (let i = 0; i < 36; i++) {
    const bank = Math.floor(i / 4), x = (bank * 397) % 1024, y = 60 + (bank * 173) % 300, n = 50 + (bank * 61) % 70;
    g.beginPath(); g.ellipse(x + (i % 4 - 1.5) * n * 0.55, y + (i % 2) * 7, n * 0.5, n * 0.13, 0, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export async function createStage(scene) {
  const gltf = await new GLTFLoader().loadAsync(url('town.glb'));
  const textures = new THREE.TextureLoader(), waits = [];
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    waits.push(textures.loadAsync(url(`${o.material.name}.jpg`)).then((map) => {
      map.flipY = false;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      o.material = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide });
      o.material.color.setScalar(1.35); // the source textures are dark; lift them for evening sun
    }));
    o.receiveShadow = true;
  });
  await Promise.all(waits);
  scene.add(gltf.scene);

  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(170, 85), new THREE.MeshBasicMaterial({ map: skyTexture(), fog: false }));
  backdrop.position.set(0, 26, -60);
  scene.add(backdrop);

  // Dust hanging in the evening light.
  const N = 60, pts = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) pts.set([(i * 7.31) % 22 - 11, (i * 1.93) % 5, (i * 3.17) % 8 - 6.5], i * 3);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)),
    new THREE.PointsMaterial({ color: 0xfff2c8, size: 0.035, transparent: true, opacity: 0.7 }));
  dust.frustumCulled = false;
  scene.add(dust);

  scene.add(new THREE.HemisphereLight(0xffe6d0, 0xa86a80, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.position.set(3, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 6, bottom: -4, near: 1, far: 22 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  return {
    update(t, cameraX) {
      backdrop.position.x = cameraX * 0.75;
      for (let i = 0; i < N; i++) {
        pts[i * 3 + 1] = (pts[i * 3 + 1] + 0.002) % 5;
        pts[i * 3] += Math.sin(t * 0.6 + i) * 0.0012;
      }
      dust.geometry.attributes.position.needsUpdate = true;
    },
  };
}
