/** Textes de l'écran Partenaires (US-100 → US-103). */
export const partnersCopy = {
  title: 'Partenaires',
  intro: 'Logos affichés dans la section Partenaires, dans le même ordre que sur le site. Monochromes sur le site, en couleur au survol.',
  add: 'Ajouter un partenaire',
  newTitle: 'Ajouter un partenaire',
  editTitle: (name: string) => `Modifier · ${name}`,
  emptyTitle: 'Aucun partenaire',
  emptyIntro: 'Ajoutez un premier partenaire avec son logo : il sera visible sur le site après publication.',
  listLabel: 'Partenaires, dans l’ordre du site',
  noLink: 'Sans lien',

  name: 'Nom',
  link: 'Lien',
  linkHint: 'Facultatif — adresse https:// du site du partenaire',
  logo: 'Logo',
  logoHint: 'SVG ou PNG transparent. Affiché en monochrome sur le site, couleur au survol.',
} as const;
