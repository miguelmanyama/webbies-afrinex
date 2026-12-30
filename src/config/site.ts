/** Constantes du site public. Ce qui est éditable vit en base (SiteSettings) ; ici, ce qui est fixe. */
export const site = {
  name: 'Afrinex',
  domain: 'afrinex.cm',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  locale: 'fr_CM',
  lang: 'fr',
  /** Valeurs de repli si SiteSettings n'est pas encore renseigné. */
  defaultTitle: 'Afrinex — Le Cameroun écrit son futur numérique',
  defaultDescription:
    "Afrinex équipe les TPE et PME camerounaises d'outils modernes pour vendre, gérer et grandir, ici et au-delà.",
} as const;

/**
 * Ancres des sections fixes du récit. Les sections créées depuis un modèle reçoivent
 * une ancre dérivée de leur identifiant ; seules les sections visibles apparaissent au menu (US-031).
 */
export const sectionAnchors = {
  HERO: 'accueil',
  CHAPTER: 'vision',
  PRODUCTS: 'produits',
  PROJECTS: 'projets',
  PARTNERS: 'partenaires',
  REASONS: 'pourquoi-nous',
  CONTACT: 'contact',
} as const;

/** Libellés du menu public, dans l'ordre du wireframe 01. */
export const navLabels: Partial<Record<keyof typeof sectionAnchors, string>> = {
  CHAPTER: 'Vision',
  PRODUCTS: 'Produits',
  PROJECTS: 'Projets',
  PARTNERS: 'Partenaires',
  REASONS: 'Pourquoi nous',
};

/** Nom de chaque type de section dans le CMS (« Chapitre · Vision » — US-080 CA1). */
export const sectionKindLabels = {
  HERO: 'Hero',
  CHAPTER: 'Chapitre',
  PRODUCTS: 'Produits',
  PROJECTS: 'Projets',
  PARTNERS: 'Partenaires',
  REASONS: 'Pourquoi Afrinex',
  CONTACT: 'Contact',
  TEXT_MEDIA: 'Texte et média',
  GRID3: 'Grille 3 colonnes',
  QUOTE: 'Citation',
  STATS: 'Chiffres clés',
  VIDEO_FULL: 'Vidéo plein écran',
  GALLERY: 'Galerie',
} as const;

/** Les quatre chapitres narratifs par défaut (US-172). */
export const defaultChapters = ['Origine', 'Vision', 'Produits', 'Impact'] as const;
