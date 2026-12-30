/** Textes du tableau de bord (US-070 → US-073). */
export const dashboardCopy = {
  hello: (firstName: string) => `Bonjour ${firstName}.`,
  newCampaign: 'Nouvelle promotion',
  newProject: 'Ajouter un projet',

  newRequests: 'Nouvelles demandes',
  sinceMorning: (n: number) => (n === 0 ? 'aucune depuis ce matin' : `dont ${n} depuis ce matin`),
  activeCampaigns: 'Campagnes actives',
  campaignEnds: (name: string, date: string) => `« ${name} » · fin le ${date}`,
  noCampaign: 'Aucune campagne en cours',
  scheduled: 'Programmées',
  nextScheduled: (when: string) => `prochaine : ${when}`,
  noScheduled: 'Aucune publication programmée',
  weekly: 'Demandes / 8 sem.',
  thisWeek: (n: number) => `${n} demande${n > 1 ? 's' : ''} cette semaine`,
  histogram: (values: number[]) => `Demandes par semaine, de la plus ancienne à la plus récente : ${values.join(', ')}`,

  perfTitle: 'Budget de performance dépassé',
  perfBody: (name: string, weight: string, share: number, page: string, limit: string) =>
    `Le média « ${name} » (${weight}) représente ${share} % du poids de la page d’accueil, qui atteint ${page}. Limite : ${limit}.`,
  perfBodyNoMedia: (page: string, limit: string) => `La page d’accueil atteint ${page}. Limite : ${limit}.`,
  viewMedia: 'Voir le média',

  latestTitle: 'Dernières demandes de contact',
  seeAll: 'Tout voir',
  noRequest: 'Aucune demande pour l’instant.',

  upcomingTitle: 'À venir',
  calendar: 'Calendrier',
  noUpcoming: 'Rien de programmé.',
  drafts: (n: number) => (n === 0 ? 'Aucun brouillon non publié' : `${n} brouillon${n > 1 ? 's' : ''} non publié${n > 1 ? 's' : ''}`),
  openPreview: 'Ouvrir',
} as const;
