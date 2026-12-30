/** Textes de l'écran Projets (US-110 → US-115). Messages imposés repris mot pour mot. */
export const projectsCopy = {
  title: 'Projets',
  intro: 'Les réalisations de la section Projets. Un aperçu de secours (capture ou courte vidéo) est obligatoire pour publier.',
  add: 'Ajouter un projet',
  newTitle: 'Nouveau projet',
  editTitle: (title: string) => `Modifier · ${title}`,
  emptyTitle: 'Aucun projet',
  emptyIntro: 'Ajoutez une première réalisation avec l’adresse de son site et un aperçu de secours.',
  listLabel: 'Projets, dans l’ordre du site',
  notPublished: 'Nouveau · non publié',

  titleField: 'Titre',
  client: 'Client',
  descriptionField: 'Description',
  url: 'URL du site',
  urlHint: 'Adresse https:// — testée à l’enregistrement pour l’aperçu en direct',
  year: 'Année',
  category: 'Catégorie',
  fallback: 'Aperçu de secours',
  fallbackHint: 'Capture 16:9 (JPG, PNG, WebP) ou vidéo de navigation MP4 de 10 s maximum · 5 Mo max',

  // US-111
  frameRefused: "Ce site refuse l'affichage dans un aperçu",
  fallbackUsed: 'L’aperçu de secours sera utilisé au survol.',
  liveOk: 'Ce site accepte l’aperçu en direct.',
  recheck: 'Revérifier',
  rechecking: 'Vérification…',
  checkedLive: 'Aperçu en direct possible',
  checkedFallback: 'Aperçu en direct refusé : le secours sera utilisé',

  // US-110 CA4, US-112 CA2
  fallbackRequired: 'Aperçu de secours requis',
  publishNeedsFallback: 'Publication possible une fois l’aperçu de secours ajouté.',
} as const;
