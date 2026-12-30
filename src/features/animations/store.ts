'use client';
import { create } from 'zustand';
import type { BlockState } from './rules';

/**
 * État local de l'éditeur d'animations : bloc sélectionné (US-200 notes), valeurs modifiées pas encore
 * relues du serveur (l'aperçu suit le curseur sans attendre), et simulation de réduction (US-205 CA3).
 */
export type Selection = { sectionId: string; key: string };

type AnimationsState = {
  selected: Selection | null;
  /** `blockId` → état en cours d'édition ; vidé à chaque relecture serveur. */
  edits: Record<string, BlockState>;
  sectionEdits: Record<string, boolean>;
  reduced: boolean;
  /** Incrémenté par « Rejouer » : relance l'aperçu. */
  replay: number;
  select: (s: Selection) => void;
  setBlock: (id: string, state: BlockState) => void;
  setSectionEnabled: (sectionId: string, enabled: boolean) => void;
  setReduced: (reduced: boolean) => void;
  triggerReplay: () => void;
  resetEdits: () => void;
};

export const useAnimationsStore = create<AnimationsState>((set) => ({
  selected: null,
  edits: {},
  sectionEdits: {},
  reduced: false,
  replay: 0,
  select: (selected) => set({ selected }),
  setBlock: (id, state) => set((s) => ({ edits: { ...s.edits, [id]: state } })),
  setSectionEnabled: (sectionId, enabled) => set((s) => ({ sectionEdits: { ...s.sectionEdits, [sectionId]: enabled } })),
  setReduced: (reduced) => set((s) => ({ reduced, replay: s.replay + 1 })),
  triggerReplay: () => set((s) => ({ replay: s.replay + 1 })),
  resetEdits: () => set({ edits: {}, sectionEdits: {} }),
}));
