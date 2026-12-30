/**
 * Ambiances d'éclairage prédéfinies des scènes 3D (US-212). Valeurs de rendu (three.js),
 * pas des couleurs d'interface : elles ne passent pas par les tokens du thème.
 */
export const lightingKeys = ['DAWN', 'NOON', 'DUSK'] as const;
export type LightingKey = (typeof lightingKeys)[number];

export type LightingPreset = {
  label: string;
  ambient: { color: string; intensity: number };
  sun: { color: string; intensity: number; position: [number, number, number] };
  fog: { color: string; near: number; far: number };
};

export const lighting: Record<LightingKey, LightingPreset> = {
  DAWN: {
    label: 'Aube',
    ambient: { color: '#9fb4d9', intensity: 0.35 },
    sun: { color: '#ffc59a', intensity: 1.4, position: [-8, 3, 4] },
    fog: { color: '#1a2436', near: 12, far: 60 },
  },
  NOON: {
    label: 'Midi',
    ambient: { color: '#ffffff', intensity: 0.6 },
    sun: { color: '#fff7e8', intensity: 2.2, position: [2, 12, 3] },
    fog: { color: '#2a3a52', near: 20, far: 90 },
  },
  DUSK: {
    label: 'Crépuscule',
    ambient: { color: '#6c7fa6', intensity: 0.28 },
    sun: { color: '#ff9a5c', intensity: 1.2, position: [9, 2, -4] },
    fog: { color: '#07111f', near: 10, far: 50 },
  },
};
