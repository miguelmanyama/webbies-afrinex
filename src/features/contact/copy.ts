/** Textes du formulaire de contact. Messages imposés par les user stories repris mot pour mot. */
export const contactCopy = {
  name: 'Nom',
  company: 'Entreprise',
  email: 'Email',
  phone: 'Téléphone',
  optional: 'facultatif',
  message: 'Message',
  send: 'Envoyer',
  sending: 'Envoi…',
  spamProtected: 'Protégé contre le spam',
  call: 'Appeler',
  write: 'Écrire',
  whatsapp: 'WhatsApp',

  // US-061
  required: 'Ce champ est obligatoire',
  invalidEmail: 'Adresse email incomplète (ex. nom@domaine.cm)',
  invalidPhone: 'Numéro de téléphone invalide (ex. +237 6 99 41 27 80)',
  tooLong: (max: number) => `${max.toLocaleString('fr-FR')} caractères maximum`,
  messageTooLong: 'Le message est limité à 2 000 caractères',

  // US-062
  thanks: (firstName: string) => `Merci, ${firstName}.`,
  thanksText: 'Votre message est bien parvenu à l’équipe Afrinex. Un conseiller vous rappellera sous 24 h ouvrées.',
  backToStory: 'Revenir au récit',

  // US-063
  networkError: 'Envoi impossible, vérifiez votre connexion',

  // US-064
  rateLimited: 'Vous avez déjà envoyé plusieurs demandes. Réessayez dans une heure ou appelez-nous directement.',
} as const;
