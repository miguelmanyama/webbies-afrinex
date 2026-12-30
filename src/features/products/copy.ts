/** Textes de l'écran Produits (US-090 → US-093). */
export const productsCopy = {
  title: 'Produits',
  intro: 'Les offres de la section Produits du site, dans l’ordre d’affichage. Toute modification reste en brouillon jusqu’à publication.',
  add: 'Ajouter un produit',
  newTitle: 'Nouveau produit',
  editTitle: (name: string) => `Modifier · ${name}`,
  emptyTitle: 'Aucun produit',
  emptyIntro: 'Ajoutez la première offre Afrinex : elle sera visible sur le site après publication.',
  listLabel: 'Produits, dans l’ordre du site',

  name: 'Nom',
  descriptionField: 'Description courte',
  visual: 'Visuel',
  badgeLabels: { PROMO: 'Promo', NEW: 'Nouveau' },
  badgeInfo: (badge: string, campaign: string, end: string) => `Badge « ${badge} » défini par la campagne ${campaign}, jusqu’au ${end}.`,
  manage: 'Gérer',
} as const;
