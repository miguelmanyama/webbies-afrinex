'use client';
import { useEffect } from 'react';
import { isPreviewMessage } from '@/features/theme/rules';

/**
 * Récepteur de l'aperçu de l'éditeur de thème (US-195) : uniquement dans une iframe, uniquement les
 * messages de la même origine, uniquement des variables CSS validées (aucun code exécuté).
 */
export function ThemePreviewBridge() {
  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== window.parent || !isPreviewMessage(e.data)) return;
      const style = document.documentElement.style;
      for (const [k, v] of Object.entries(e.data.vars)) style.setProperty(k, v);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);
  return null;
}
