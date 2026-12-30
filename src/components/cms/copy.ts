/** Textes des composants partagés du CMS (préfixe Afx). */
export const cmsCopy = {
  // AfxCmsShell
  cms: 'CMS',
  openMenu: 'Ouvrir le menu',
  mainNav: 'Navigation du CMS',
  locked: 'Non disponible pour votre rôle',
  viewSite: 'Voir le site',
  newRequests: (n: number) => `${n} nouvelle${n > 1 ? 's' : ''} demande${n > 1 ? 's' : ''}`,
  breadcrumb: "Fil d'Ariane",

  // AfxStatusBadge
  status: { DRAFT: 'Brouillon', PUBLISHED: 'Publié', SCHEDULED: 'Programmé', FALLBACK: 'Secours', LIVE: 'Aperçu live' },

  // AfxSchedulePicker
  scheduleStart: 'Début',
  scheduleEnd: 'Fin',
  scheduleTz: 'Heure de Douala (UTC+1)',
  endBeforeStart: 'La date de fin doit être postérieure à la date de début',
  invalidDate: 'Date invalide',

  // AfxPublishBar
  saveDraft: 'Enregistrer le brouillon',
  preview: 'Prévisualiser',
  publish: 'Publier',
  savedAt: (time: string) => `Enregistré à ${time}`,
  saving: 'Enregistrement…',
  unsaved: 'Modifications non enregistrées',

  // AfxConfirmDialog
  cancel: 'Annuler',
  confirm: 'Confirmer',
  typeToConfirm: (name: string) => `Saisissez « ${name} » pour confirmer`,

  // AfxDataTable
  search: 'Rechercher…',
  noResults: 'Aucun résultat',
  previous: 'Précédent',
  next: 'Suivant',
  pageOf: (page: number, total: number) => `Page ${page} sur ${total}`,
  sortAsc: 'Trier par ordre croissant',
  sortDesc: 'Trier par ordre décroissant',

  // AfxSortableList
  moveUp: (label: string) => `Monter « ${label} »`,
  moveDown: (label: string) => `Descendre « ${label} »`,
  dragHandle: (label: string) => `Déplacer « ${label} »`,
  dragInstructions:
    'Pour réordonner : Espace pour saisir l’élément, flèches haut et bas pour le déplacer, Espace pour le déposer, Échap pour annuler.',
  dragStart: (label: string, pos: number, total: number) => `« ${label} » saisi, position ${pos} sur ${total}.`,
  dragOver: (label: string, pos: number, total: number) => `« ${label} » déplacé en position ${pos} sur ${total}.`,
  dragEnd: (label: string, pos: number, total: number) => `« ${label} » déposé en position ${pos} sur ${total}.`,
  dragCancel: (label: string) => `Déplacement de « ${label} » annulé.`,

  // AfxUploader
  dropHere: 'Glissez un fichier ici ou',
  browse: 'parcourez',
  uploading: (pct: number) => `Envoi… ${pct} %`,
  processing: 'Traitement…',
  uploadDone: 'Fichier importé',
  uploadFailed: "L'envoi a échoué. Réessayez.",
  tooLarge: (max: string) => `Fichier trop lourd (maximum ${max})`,
  badType: 'Type de fichier non accepté',

  // AfxMediaPicker
  pickMedia: 'Choisir un média',
  replaceMedia: 'Remplacer',
  removeMedia: 'Retirer',
  noMedia: 'Aucun média sélectionné',
  mediaEmpty: 'Aucun média ne correspond',
  select: 'Sélectionner',
  loading: 'Chargement…',
  loadFailed: 'Impossible de charger la médiathèque',
  uploadNew: 'Importer un nouveau fichier',
  mediaInfo: (weight: string, usages: number) => `${weight} · ${usages} bloc${usages > 1 ? 's' : ''}`,

  // AfxField
  charCount: (value: number, max: number) => `${value} / ${max}`,

  // Commun
  network: 'Connexion impossible. Vérifiez votre réseau puis réessayez.',
  saved: 'Enregistré',
  close: 'Fermer',
  edit: 'Modifier',
  delete: 'Supprimer',
  add: 'Ajouter',
  save: 'Enregistrer',
  discard: 'Annuler les modifications',
  discardTitle: 'Annuler les modifications ?',
  discardBody: 'Le brouillon sera supprimé et le contenu publié réaffiché. Le site public ne change pas.',
  discarded: 'Modifications annulées',
  published: 'Publié',
  publishedVersion: (v: number) => `Publié — version v${v}`,
  overBudget: (weight: string, limit: string) => `Publication effectuée, mais la page pèse ${weight} (budget ${limit}). Consultez le tableau de bord.`,
  pendingDelete: 'Suppression à publier',
  cancelDelete: 'Annuler la suppression',
  orderPending: 'Nouvel ordre à publier',
  publishOrder: 'Publier l’ordre',
  modified: 'Modifié',
} as const;
