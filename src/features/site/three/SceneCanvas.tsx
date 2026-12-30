'use client';
import { Center, useGLTF } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/core/utils/cn';
import { useQuality } from '../motion/use-quality';
import { CameraRig } from './CameraRig';
import { SceneLighting } from './SceneLighting';
import { defaultCamera, type SiteScene } from './types';

type Props = {
  scene: SiteScene;
  progress: { current: number };
  /** Densité de pixels maximale (qualité moyenne : 1 — US-183 CA2). */
  dpr: number;
  /** Rendu de secours (R12) : affiché pendant le chargement, et définitivement en cas d'échec. */
  fallback: ReactNode;
};

/** Périmètre d'erreur autour du canevas : modèle introuvable, contexte WebGL refusé… (US-182 CA3). */
class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[scène 3D] rendu de secours utilisé', error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Model({ url, onLoaded }: { url: string; onLoaded: () => void }) {
  // Draco désactivé (décodeur sur CDN tiers, refusé par la CSP) ; meshopt intégré.
  const gltf = useGLTF(url, false, true);
  useEffect(() => onLoaded(), [gltf, onLoaded]);
  return (
    <Center>
      <primitive object={gltf.scene} />
    </Center>
  );
}

/**
 * Scène 3D d'un chapitre (US-180, US-181), chargée via `next/dynamic` à l'approche du chapitre.
 * Le rendu de secours reste affiché tant que le modèle n'est pas prêt, puis s'efface ;
 * un échec (404, WebGL perdu) le rend définitif, sans message d'erreur (US-182).
 * Inclinaison mobile ± 6 px (US-181 CA2) ; aucune interaction en réduction des mouvements (CA3).
 */
export function SceneCanvas({ scene, progress, dpr, fallback }: Props) {
  const { reducedMotion } = useQuality();
  const [loaded, setLoaded] = useState(false);
  const [lost, setLost] = useState(false);
  const tilt = useRef<HTMLDivElement>(null);
  const first = scene.cameras[0] ?? defaultCamera;

  useEffect(() => {
    const el = tilt.current;
    if (!el || reducedMotion || !scene.deviceTilt || window.matchMedia('(pointer: fine)').matches) return;
    const onTilt = (e: DeviceOrientationEvent) => {
      const x = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 30));
      const y = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 30));
      el.style.transform = `translate3d(${(x * 6).toFixed(2)}px, ${(y * 6).toFixed(2)}px, 0)`;
    };
    // iOS : l'accès aux capteurs exige un geste de l'utilisateur (première touche).
    const Orientation = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> };
    const ask = () => {
      void Orientation.requestPermission?.().then((r) => r === 'granted' && window.addEventListener('deviceorientation', onTilt));
    };
    if (typeof Orientation.requestPermission === 'function') window.addEventListener('touchend', ask, { once: true });
    else window.addEventListener('deviceorientation', onTilt);
    return () => {
      window.removeEventListener('touchend', ask);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, [reducedMotion, scene.deviceTilt]);

  if (lost) return <>{fallback}</>;

  return (
    <div className="absolute inset-0">
      <div className={cn('absolute inset-0 transition-opacity duration-(--duration-slow)', loaded && 'opacity-0')}>{fallback}</div>
      <SceneBoundary fallback={fallback}>
        <div ref={tilt} className="absolute inset-0 will-change-transform">
          <Canvas
            frameloop="demand"
            dpr={[1, dpr]}
            gl={{ antialias: dpr > 1, alpha: true, powerPreference: 'high-performance' }}
            camera={{ position: first.position, fov: first.fov, near: 0.1, far: 200 }}
            onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => setLost(true), { once: true })}
            aria-hidden
          >
            <SceneLighting preset={scene.lighting} />
            <Suspense fallback={null}>
              <Model url={scene.modelUrl} onLoaded={() => setLoaded(true)} />
            </Suspense>
            <CameraRig cameras={scene.cameras} progress={progress} followPointer={scene.followPointer && !reducedMotion} />
          </Canvas>
        </div>
      </SceneBoundary>
    </div>
  );
}
