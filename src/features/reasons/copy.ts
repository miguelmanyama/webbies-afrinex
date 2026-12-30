import { REASON_LIMITS } from './schema';

/** Textes de l'écran « Pourquoi Afrinex » (US-104 → US-107). */
export const reasonsCopy = {
  title: 'Pourquoi Afrinex',
  intro: `Entre ${REASON_LIMITS.min} et ${REASON_LIMITS.max} arguments, affichés dans cet ordre sur le site.`,
  counter: (n: number) => `${n} argument${n > 1 ? 's' : ''} sur ${REASON_LIMITS.max} possibles · minimum ${REASON_LIMITS.min}`,
  add: 'Ajouter un argument',
  maxReached: `Maximum ${REASON_LIMITS.max} arguments atteint`,
  minReached: `Minimum ${REASON_LIMITS.min} arguments`,
  newTitle: 'Nouvel argument',
  editTitle: (n: number) => `Argument ${String(n).padStart(2, '0')}`,
  emptyTitle: 'Aucun argument',
  emptyIntro: `Ajoutez au moins ${REASON_LIMITS.min} arguments pour la section « Pourquoi Afrinex ».`,
  listLabel: 'Arguments, dans l’ordre du site',

  titleField: 'Titre',
  text: 'Texte',
} as const;
