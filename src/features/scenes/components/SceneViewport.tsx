'use client';
import { Center, OrbitControls, useGLTF } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, Suspense, useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import type { PerspectiveCamera } from 'three';
import type { LightingKey } from '@/config/three/lighting';
import { cameraAt } from '@/features/site/three/camera-path';
import { SceneLighting } from '@/features/site/three/SceneLighting';
import { defaultCamera, type SceneCamera, type Vec3 } from '@/features/site/three/types';
import { captureView } from '../rules';

/** Pilotage de la vue depuis les panneaux (US-211). */
export type ViewportHandle = {
  capture: () => SceneCamera;
  goTo: (c: SceneCamera) => void;
  play: (cameras: SceneCamera[], onEnd: () => void) => void;
  stop: () => void;
};

type Props = { modelUrl: string; lighting: LightingKey; initial: SceneCamera; handle: Ref<ViewportHandle>; onError: () => void };

/** Durée de lecture d'un segment entre deux vues (« Lire le parcours »). */
const SEGMENT_S = 1.6;

class ModelBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Model({ url }: { url: string }) {
  const gltf = useGLTF(url, false, true);
  return (
    <Center>
      <primitive object={gltf.scene} />
    </Center>
  );
}

type OrbitLike = { target: { set: (x: number, y: number, z: number) => void; toArray: () => number[] }; update: () => void };

/** Accès caméra + contrôles, et lecture du parcours image par image. */
function Controller({ handle }: { handle: Ref<ViewportHandle> }) {
  const get = useThree((s) => s.get);
  const path = useRef<{ cameras: SceneCamera[]; t: number; onEnd: () => void } | null>(null);

  const apply = (c: SceneCamera) => {
    const { camera, controls, invalidate } = get();
    const cam = camera as PerspectiveCamera;
    cam.position.set(...c.position);
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
    const orbit = controls as unknown as OrbitLike | null;
    orbit?.target.set(...c.target);
    orbit?.update();
    invalidate();
  };

  useImperativeHandle(handle, () => ({
    capture: () => {
      const { camera, controls } = get();
      const cam = camera as PerspectiveCamera;
      const target = ((controls as unknown as OrbitLike | null)?.target.toArray() ?? [0, 0, 0]) as Vec3;
      return captureView(cam.position.toArray() as Vec3, target, cam.fov);
    },
    goTo: apply,
    play: (cameras, onEnd) => {
      if (cameras.length < 2) return onEnd();
      path.current = { cameras, t: 0, onEnd };
      get().invalidate();
    },
    stop: () => {
      const p = path.current;
      path.current = null;
      p?.onEnd();
    },
  }));

  useFrame((state, delta) => {
    const p = path.current;
    if (!p) return;
    p.t = Math.min(1, p.t + delta / (SEGMENT_S * (p.cameras.length - 1)));
    apply(cameraAt(p.cameras, p.t));
    if (p.t >= 1) {
      path.current = null;
      p.onEnd();
    } else state.invalidate();
  });
  return null;
}

/**
 * Vue de l'éditeur (US-210 CA3) : modèle, ambiance appliquée immédiatement (US-212 CA2),
 * caméra orbitale par glisser (US-211 CA1). Même éclairage et même interpolation que le site.
 */
export function SceneViewport({ modelUrl, lighting, initial, handle, onError }: Props) {
  const start = initial ?? defaultCamera;
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} gl={{ antialias: true, alpha: true }} camera={{ position: start.position, fov: start.fov, near: 0.1, far: 200 }}>
      <SceneLighting preset={lighting} />
      <ModelBoundary key={modelUrl} onError={onError}>
        <Suspense fallback={null}>
          <Model url={modelUrl} />
        </Suspense>
      </ModelBoundary>
      <OrbitControls makeDefault target={start.target} enableDamping={false} />
      <Controller handle={handle} />
    </Canvas>
  );
}
