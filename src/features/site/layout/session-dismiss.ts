'use client';
import { useSyncExternalStore } from 'react';

/**
 * Fermeture mémorisée pendant la session du visiteur (US-043 CA3, US-044 CA3) : `sessionStorage`,
 * lu via `useSyncExternalStore` (rendu serveur = non fermé, puis lecture réelle à l'hydratation).
 */
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false; // navigation privée stricte : simplement pas mémorisé
  }
}

export function useSessionDismissed(key: string): [boolean, () => void] {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => false,
  );
  const dismiss = () => {
    try {
      sessionStorage.setItem(key, '1');
    } catch {
      /* ignoré */
    }
    listeners.forEach((l) => l());
  };
  return [dismissed, dismiss];
}
