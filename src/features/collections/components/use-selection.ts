'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

export const NEW_ITEM = 'nouveau';

/**
 * Élément ouvert dans le panneau d'édition, reflété dans l'URL (`?produit=id`) : les liens de la
 * médiathèque, du calendrier et de la prévisualisation ouvrent directement le bon élément.
 */
export function useSelection(param: string, initial: string | null) {
  const router = useRouter();
  const pathname = usePathname();
  const [selected, setSelected] = useState<string | null>(initial);

  function select(id: string | null) {
    setSelected(id);
    router.replace(id ? `${pathname}?${param}=${encodeURIComponent(id)}` : pathname, { scroll: false });
  }

  return { selected, select, isNew: selected === NEW_ITEM };
}
