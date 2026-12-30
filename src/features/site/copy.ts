/** Textes fixes du site public (les contenus éditoriaux viennent du CMS). */
export const siteCopy = {
  skipToContent: 'Aller au contenu',
  mainNav: 'Navigation principale',
  contactCta: 'Nous contacter',
  openMenu: 'Ouvrir le menu',
  closeMenu: 'Fermer le menu',
  menu: 'Menu',
  scrollHint: 'Faites défiler pour entrer dans le récit',
  chapterCounter: (n: number, total: number) => `Chapitre ${String(n).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  home: 'Accueil',

  // US-174
  chapterRail: 'Chapitres du récit',
  chapterPast: '(déjà lu)',
  footerRights: '© Afrinex. Tous droits réservés.',
  previewBanner: 'Prévisualisation — contenu non publié',

  // US-040
  promo: 'Promo',
  new: 'Nouveau',

  // US-043 / US-044
  campaign: 'Campagne',
  until: (date: string) => `Jusqu'au ${date}`,
  validUntil: (date: string) => `Offre valable jusqu'au ${date}`,
  discover: 'Découvrir',
  takeOffer: 'En profiter',
  closeCampaign: 'Fermer la campagne',

  // US-050 → US-055
  viewSite: 'Voir le site',
  opensNewTab: '(nouvel onglet)',
  previewOf: (name: string) => `Aperçu du site ${name}`,

  // US-035
  notFoundEyebrow: 'Erreur 404',
  notFoundTitle: 'Ce chemin ne mène *nulle part.*',
  notFoundText: 'La page que vous cherchez a été déplacée ou n’existe plus.',
  backHome: 'Retour à l’accueil',
  seeProducts: 'Voir nos produits',
} as const;
