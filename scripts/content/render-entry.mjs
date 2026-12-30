/**
 * Rendu navigateur (empaqueté par esbuild, piloté par render.mjs via Playwright).
 * Expose `window.AFX.setup(comp, w, h, lighting)` puis `window.AFX.frame(t, camera)` → JPEG data URL.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { lighting } from '../../src/config/three/lighting';
import { buildMonoliths, buildNetwork, buildSkyline, buildTerrain, palette } from './scenes.mjs';

function compose(name) {
  const updates = [];
  const root = new THREE.Group();
  const add = (built, transform) => {
    transform?.(built.group);
    root.add(built.group);
    updates.push(built.update);
    return built;
  };
  switch (name) {
    case 'origine':
      add(buildTerrain());
      break;
    case 'vision':
      add(buildNetwork());
      break;
    case 'produits':
      add(buildMonoliths());
      break;
    case 'produits:onecollect':
    case 'produits:wizee':
    case 'produits:meneja':
    case 'produits:looma':
      add(buildMonoliths({ highlight: name.split(':')[1] }));
      break;
    case 'impact':
      add(buildSkyline());
      break;
    case 'hero':
      // Le relief en bas, la constellation suspendue au-dessus : du terrain au réseau.
      add(buildTerrain());
      add(buildNetwork({ count: 340, radius: 7 }), (g) => {
        g.position.set(0, 9.5, -5);
        g.scale.setScalar(0.9);
      });
      break;
    case 'suite': {
      const city = add(buildSkyline({ grid: 30, clearCenter: 9 }));
      const floor = new THREE.Box3().setFromObject(city.group).min.y;
      add(buildMonoliths(), (g) => {
        const box = new THREE.Box3().setFromObject(g);
        g.position.y = floor - box.min.y + 0.01;
      });
      break;
    }
    default:
      throw new Error(`composition inconnue : ${name}`);
  }
  return { root, update: (t) => updates.forEach((u) => u(t)) };
}

let state = null;

window.AFX = {
  setup(comp, width, height, lightKey = 'DUSK', { bloom = 0.38 } = {}) {
    document.body.innerHTML = '';
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(1);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const l = lighting[lightKey] ?? lighting.DUSK;
    // Ciel = couleur du brouillard assombrie : pas de ligne d'horizon entre le sol et le fond.
    scene.background = new THREE.Color(l.fog.color).lerp(new THREE.Color(palette.night), 0.35);
    scene.add(new THREE.AmbientLight(l.ambient.color, l.ambient.intensity));
    const sun = new THREE.DirectionalLight(l.sun.color, l.sun.intensity);
    sun.position.set(...l.sun.position);
    scene.add(sun);
    // Contre-jour froid : détache les reliefs et les volumes du fond de nuit.
    const rim = new THREE.DirectionalLight('#6CB4FF', 0.9);
    rim.position.set(-6, 8, -14);
    scene.add(rim);
    scene.add(new THREE.HemisphereLight(l.ambient.color, l.fog.color, l.ambient.intensity * 0.6));
    // Brouillard un peu plus lointain que sur le site : les plans larges des films restent lisibles.
    scene.fog = new THREE.Fog(l.fog.color, l.fog.near * 1.4, l.fog.far * 1.3);

    const { root, update } = compose(comp);
    scene.add(root);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 300);
    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(1);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), bloom, 0.6, 0.32));
    composer.addPass(new OutputPass());
    state = { renderer, composer, camera, update };
    return renderer.getContext().getParameter(renderer.getContext().VERSION);
  },

  frame(t, cam, quality = 0.93) {
    const { composer, camera, update, renderer } = state;
    update(t);
    camera.position.set(...cam.position);
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(new THREE.Vector3(...cam.target));
    composer.render();
    return renderer.domElement.toDataURL('image/jpeg', quality);
  },

  gpu() {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'inconnu';
  },
};
