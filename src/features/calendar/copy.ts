import type { EventType } from './rules';

/** Textes du calendrier de publication (US-150 → US-152). */
export const calendarCopy = {
  title: 'Calendrier',
  description: 'Campagnes, contenus et thèmes programmés, mois par mois (heure de Douala).',
  today: 'Aujourd’hui',
  previous: 'Mois précédent',
  next: 'Mois suivant',
  filters: 'Type d’événement',
  all: 'Tout',
  types: { promo: 'Promotions', content: 'Contenus', theme: 'Thème' } satisfies Record<EventType, string>,
  typeBadges: { promo: 'Promo', content: 'Contenu', theme: 'Thème' } satisfies Record<EventType, string>,
  weekdays: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
  start: 'Début',
  end: 'Fin',
  retire: 'Retrait',
  draft: 'brouillon',
  locked: 'Non modifiable avec votre rôle',
  empty: 'Aucun événement ce mois-ci.',
  sectionLabel: (name: string) => name,
  themeLabel: (name: string) => `Thème ${name}`,
  campaignEnd: (name: string) => `Fin ${name}`,
  draftLabel: (name: string) => `${name} · brouillon`,
  retireLabel: (name: string) => `Retrait · ${name}`,
} as const;
