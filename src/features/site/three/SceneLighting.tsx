'use client';
import { lighting, type LightingKey } from '@/config/three/lighting';

/** Ambiance lumineuse prédéfinie (US-212), partagée par le site et l'éditeur de scènes. */
export function SceneLighting({ preset }: { preset: LightingKey }) {
  const l = lighting[preset] ?? lighting.DUSK;
  return (
    <>
      <ambientLight color={l.ambient.color} intensity={l.ambient.intensity} />
      <directionalLight color={l.sun.color} intensity={l.sun.intensity} position={l.sun.position} />
      <hemisphereLight args={[l.ambient.color, l.fog.color, l.ambient.intensity * 0.6]} />
      <fog attach="fog" args={[l.fog.color, l.fog.near, l.fog.far]} />
    </>
  );
}
