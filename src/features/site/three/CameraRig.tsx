'use client';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import { cameraAt, pointerOffset } from './camera-path';
import type { SceneCamera } from './types';

type Props = {
  cameras: SceneCamera[];
  /** Progression du chapitre (0 → 1), écrite par la narration à chaque défilement. */
  progress: { current: number };
  /** Orientation vers le curseur (US-181 CA1), déjà filtrée par la réduction des mouvements. */
  followPointer: boolean;
};

const target = new Vector3();
const desired = new Vector3();

/**
 * Caméra pilotée par le scroll (US-180 CA2) : interpolation entre les vues de l'éditeur.
 * Rendu à la demande : une image n'est calculée que si la progression ou le curseur ont bougé,
 * pour ne jamais concurrencer le défilement (US-180 CA4).
 */
export function CameraRig({ cameras, progress, followPointer }: Props) {
  const invalidate = useThree((s) => s.invalidate);
  const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const last = useRef(-1);

  useEffect(() => {
    if (!followPointer || !window.matchMedia('(pointer: fine)').matches) return;
    const onMove = (e: PointerEvent) => {
      pointer.current.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [followPointer]);

  // Demande une image quand la progression change (le canevas est en `frameloop="demand"`).
  useEffect(() => {
    let raf = 0;
    const watch = () => {
      const p = pointer.current;
      const moving = Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 0.001;
      if (progress.current !== last.current || moving) invalidate();
      raf = requestAnimationFrame(watch);
    };
    raf = requestAnimationFrame(watch);
    return () => cancelAnimationFrame(raf);
  }, [invalidate, progress]);

  useFrame((state) => {
    const camera = state.camera as PerspectiveCamera;
    const p = pointer.current;
    p.x += (p.tx - p.x) * 0.08;
    p.y += (p.ty - p.y) * 0.08;
    last.current = progress.current;
    const view = cameraAt(cameras, progress.current);
    const off = pointerOffset(p.x, p.y);
    desired.set(...view.position);
    camera.position.lerp(desired, 0.2);
    if (camera.position.distanceToSquared(desired) > 1e-6) state.invalidate(); // lissage pas encore terminé
    target.set(view.target[0] + off[0], view.target[1] + off[1], view.target[2]);
    camera.lookAt(target);
    if (Math.abs(camera.fov - view.fov) > 0.01) {
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}
