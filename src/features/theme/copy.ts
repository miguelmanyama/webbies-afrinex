/** Textes de l'éditeur de thème (US-190 → US-196). */
export const themeCopy = {
  title: 'Thème',
  description: 'Couleurs, typographies, logos et icônes du site. Vos réglages restent en brouillon jusqu’à la publication.',
  tabs: { palette: 'Couleurs', type: 'Typographie', logos: 'Logos', icons: 'Icônes' },

  // US-190
  palette: 'Palette',
  paletteIntro: '6 couleurs au maximum, toutes issues de la marque. Aucun dégradé.',
  invalidHex: 'Code couleur invalide',
  pickColor: (label: string) => `Choisir la couleur « ${label} »`,
  hexOf: (label: string) => `Code hexadécimal de « ${label} »`,

  // US-191
  contrast: 'Contrastes',
  contrastIntro: 'Texte courant : 4,5:1 minimum. Grand texte : 3:1 minimum (WCAG AA).',
  failing: (n: number) => (n === 0 ? 'Tous les couples sont conformes' : `${n} couple${n > 1 ? 's' : ''} non conforme${n > 1 ? 's' : ''}`),
  insufficient: 'Insuffisant',
  largeOnly: 'Grand texte seulement',
  compliant: 'Conforme',
  suggestion: (hex: string) => `Suggestion : ${hex}`,
  apply: 'Appliquer',
  pair: (fg: string, bg: string) => `${fg} sur ${bg}`,

  // US-192
  fonts: 'Typographies',
  displayFont: 'Titres',
  textFont: 'Texte',
  scale: 'Échelle',
  base: 'Taille de base',
  ratio: 'Ratio',
  sample: { h1: 'Le Cameroun écrit son futur numérique', h2: 'Des outils pensés pour les PME', p: 'Afrinex équipe les TPE et PME camerounaises d’outils modernes pour vendre, gérer et grandir, ici et au-delà.', caption: 'Légende · Douala, 2027' },

  // US-193
  logos: 'Logos',
  logosIntro: 'SVG (200 Ko max.) ou PNG ; Lottie pour le logo animé, remplacé par le logo statique si l’animation est réduite.',
  defaultLogo: 'Logo Afrinex par défaut',
  resetLogo: 'Revenir au logo par défaut',

  // US-194
  icons: 'Jeu d’icônes',
  iconsIntro: 'Icônes Lucide (trait 1,5) et icônes SVG importées, assainies à l’import (scripts et événements supprimés).',
  catalog: 'Icônes Lucide',
  custom: 'Icônes importées',
  noCustom: 'Aucune icône importée.',
  addIcon: 'Importer une icône SVG',
  iconName: 'Nom de l’icône',
  removeIcon: 'Retirer',
  iconInUse: (n: number) => `Utilisée par ${n} contenu${n > 1 ? 's' : ''} : retrait impossible`,
  usedBy: 'Utilisée par',
  iconRemoved: 'Icône retirée du jeu',

  // US-195
  previewTitle: 'Aperçu',
  previewFrame: 'Aperçu du site avec le thème en cours d’édition',
  desktop: 'Desktop 1440',
  mobile: 'Mobile 390',
  openPreview: 'Ouvrir en prévisualisation',

  // US-196
  saved: 'Brouillon de thème enregistré',
  discard: 'Abandonner le brouillon',
  discardConfirm: 'Abandonner le brouillon de thème ? Le thème en ligne reste inchangé.',
  discarded: 'Brouillon abandonné',
  scheduleTitle: 'Programmer le thème',
  scheduleIntro: 'Le thème sera appliqué automatiquement à cette date (heure de Douala) et figure au calendrier.',
  scheduleAt: 'Date d’application',
  schedule: 'Programmer',
  scheduledFor: (date: string) => `Programmé le ${date}`,
  contrastBlocking: 'Corrigez les contrastes insuffisants avant de publier',
  saveFirst: 'Enregistrez le brouillon avant de publier',
  draftOf: (name: string) => `Brouillon de « ${name} »`,
  live: 'Thème en ligne',
  notFound: 'Thème introuvable',
} as const;
