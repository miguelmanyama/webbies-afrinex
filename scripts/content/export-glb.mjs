/**
 * Exporte les 4 scènes de chapitre en GLB autonomes (≤ 5 Mo, sans Draco — refusé par la CSP).
 *   node scripts/content/export-glb.mjs <dossier-de-sortie>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { builders } from './scenes.mjs';

// GLTFExporter lit ses Blob avec FileReader, absent de Node.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onload?.({ target: this });
      this.onloadend?.({ target: this });
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(buf).toString('base64')}`;
      this.onload?.({ target: this });
      this.onloadend?.({ target: this });
    });
  }
};

const out = process.argv[2] ?? 'content-build/models';
mkdirSync(out, { recursive: true });
const exporter = new GLTFExporter();

for (const [name, build] of Object.entries(builders)) {
  const { group } = build();
  // Les impulsions animées ne servent qu'aux films.
  group.traverse((o) => o.userData?.curve && (o.visible = false));
  const scene = new THREE.Scene();
  scene.add(group);
  const glb = await exporter.parseAsync(scene, { binary: true, onlyVisible: true });
  let triangles = 0;
  group.traverse((o) => {
    if (o.isMesh && o.visible) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  const file = join(out, `${name}.glb`);
  writeFileSync(file, Buffer.from(glb));
  console.log(`${name}.glb  ${(glb.byteLength / 1024 / 1024).toFixed(2)} Mo  ${Math.round(triangles).toLocaleString('fr-FR')} triangles`);
}
