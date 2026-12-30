'use client';
import { createContext, useContext, type ReactNode } from 'react';

/** Icônes SVG importées du thème actif (US-194), proposées par tous les sélecteurs d'icônes de la page. */
export type CustomIcon = { value: string; name: string; url: string };

const CustomIconsContext = createContext<CustomIcon[]>([]);

export const useCustomIcons = () => useContext(CustomIconsContext);

export function CustomIconsProvider({ icons, children }: { icons: CustomIcon[]; children: ReactNode }) {
  return <CustomIconsContext.Provider value={icons}>{children}</CustomIconsContext.Provider>;
}
