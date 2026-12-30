'use client';
import { create } from 'zustand';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import type { LogoSlot, PaletteKey } from '@/config/theme/default-theme';
import type { ThemeDraftInput } from './schema';

/**
 * Brouillon local de l'éditeur de thème (US-190 → US-195) : chaque modification met à jour l'aperçu
 * immédiatement ; « Enregistrer » l'envoie au serveur (brouillon de thème, R4).
 */
type CustomIcon = { mediaId: string; name: string; url: string | null; usage: number };

type ThemeState = {
  values: ThemeDraftInput;
  /** Saisies hexadécimales en cours (une valeur invalide n'entre pas dans la palette — US-190 CA2). */
  hexInputs: Partial<Record<PaletteKey, string>>;
  media: Record<string, MediaPickerItem>;
  icons: CustomIcon[];
  dirty: boolean;
  init: (values: ThemeDraftInput, media: Record<string, MediaPickerItem>, icons: CustomIcon[]) => void;
  setColor: (key: PaletteKey, hex: string) => void;
  setHexInput: (key: PaletteKey, text: string) => void;
  setFonts: (fonts: Partial<ThemeDraftInput['fonts']>) => void;
  setScale: (scale: Partial<ThemeDraftInput['typeScale']>) => void;
  setLogo: (slot: LogoSlot, item: MediaPickerItem | null) => void;
  addIcon: (item: MediaPickerItem & { url: string | null }, name: string) => void;
  removeIcon: (mediaId: string) => void;
  markSaved: () => void;
};

export const HEX_INPUT = /^#[0-9a-fA-F]{6}$/;

export const useThemeStore = create<ThemeState>((set) => ({
  values: { palette: {}, fonts: { display: 'instrument-serif', text: 'hanken-grotesk' }, typeScale: { base: 16, ratio: 1.333 }, logoMediaIds: {}, icons: [] },
  hexInputs: {},
  media: {},
  icons: [],
  dirty: false,
  init: (values, media, icons) => set({ values, media, icons, hexInputs: { ...values.palette }, dirty: false }),
  setColor: (key, hex) =>
    set((s) => ({ values: { ...s.values, palette: { ...s.values.palette, [key]: hex.toUpperCase() } }, hexInputs: { ...s.hexInputs, [key]: hex.toUpperCase() }, dirty: true })),
  setHexInput: (key, text) =>
    set((s) => {
      const hexInputs = { ...s.hexInputs, [key]: text };
      if (!HEX_INPUT.test(text.trim())) return { hexInputs };
      return { hexInputs, values: { ...s.values, palette: { ...s.values.palette, [key]: text.trim().toUpperCase() } }, dirty: true };
    }),
  setFonts: (fonts) => set((s) => ({ values: { ...s.values, fonts: { ...s.values.fonts, ...fonts } }, dirty: true })),
  setScale: (scale) => set((s) => ({ values: { ...s.values, typeScale: { ...s.values.typeScale, ...scale } }, dirty: true })),
  setLogo: (slot, item) =>
    set((s) => ({
      values: { ...s.values, logoMediaIds: { ...s.values.logoMediaIds, [slot]: item?.id ?? null } },
      media: item ? { ...s.media, [item.id]: item } : s.media,
      dirty: true,
    })),
  addIcon: (item, name) =>
    set((s) =>
      s.values.icons.some((i) => i.mediaId === item.id)
        ? s
        : {
            values: { ...s.values, icons: [...s.values.icons, { mediaId: item.id, name }] },
            icons: [...s.icons, { mediaId: item.id, name, url: item.url, usage: 0 }],
            dirty: true,
          },
    ),
  removeIcon: (mediaId) =>
    set((s) => ({
      values: { ...s.values, icons: s.values.icons.filter((i) => i.mediaId !== mediaId) },
      icons: s.icons.filter((i) => i.mediaId !== mediaId),
      dirty: true,
    })),
  markSaved: () => set({ dirty: false }),
}));
