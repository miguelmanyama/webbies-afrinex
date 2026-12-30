import type { Role } from '@/config/permissions';

/** Textes de la gestion des comptes (US-020 → US-026). */
export const usersCopy = {
  title: 'Utilisateurs',
  description: 'Les membres de l’équipe qui ont accès au CMS, avec leur rôle et l’état de leur compte.',
  invite: 'Inviter',

  // Tableau (US-020)
  colUser: 'Utilisateur',
  colRole: 'Rôle',
  col2fa: '2FA',
  colLastLogin: 'Dernière connexion',
  colStatus: 'Statut',
  colActions: 'Actions',
  search: 'Rechercher un membre…',
  empty: 'Aucun compte pour le moment.',
  never: 'Jamais',
  you: 'vous',
  twoFactorOn: 'Activée',
  twoFactorOff: 'Non activée',
  status: { ACTIVE: 'Actif', INVITED: 'Invitation envoyée', EXPIRED: 'Invitation expirée', DEACTIVATED: 'Désactivé' },
  resend: 'Renvoyer',
  resent: (email: string) => `Nouvelle invitation envoyée à ${email}. L’ancien lien ne fonctionne plus.`,
  rowMenu: (name: string) => `Actions pour ${name}`,
  changeRole: 'Changer le rôle',
  roleChanged: (name: string, role: string) => `${name} est maintenant ${role.toLowerCase()}.`,
  deactivate: 'Désactiver',
  reactivate: 'Réactiver',
  deactivateTitle: (name: string) => `Désactiver le compte de ${name} ?`,
  deactivateText:
    'Toutes ses sessions sont fermées immédiatement et toute nouvelle connexion est refusée. Le compte et son historique restent visibles.',
  deactivated: (name: string) => `Le compte de ${name} est désactivé.`,
  reactivated: (name: string) => `Le compte de ${name} est réactivé.`,

  // Invitation (US-021)
  inviteTitle: 'Inviter un membre',
  inviteIntro: 'Le membre reçoit un lien par email pour créer son compte avec le rôle choisi.',
  email: 'Email',
  role: 'Rôle',
  roleHints: {
    EDITOR: 'Contenus, promotions, demandes',
    DESIGNER: 'Thème, animations, 3D, sections',
    ADMIN: 'Tous les droits · 2FA obligatoire',
  } satisfies Record<Role, string>,
  inviteHint: 'Le lien d’invitation est valable 72 h. Le membre définit son mot de passe et sa 2FA à la première connexion.',
  sendInvite: 'Envoyer l’invitation',
  invited: (email: string) => `Invitation envoyée à ${email}.`,
  mailFailed: 'L’invitation est créée mais l’email n’a pas pu partir. Utilisez « Renvoyer » dans un instant.',
  emailTaken: 'Un compte existe déjà avec cet email.',
  emailTakenDeactivated: 'Un compte désactivé existe avec cet email : réactivez-le plutôt que de l’inviter.',
  network: 'Envoi impossible, vérifiez votre connexion.',
  invitationNotFound: 'Cette invitation n’existe plus.',

  // Règles (US-023, US-024)
  lastAdmin: 'Impossible : c’est le dernier administrateur actif. Nommez d’abord un autre administrateur.',
  notYourself: 'Vous ne pouvez pas modifier votre propre compte depuis cette page.',
  userNotFound: 'Ce compte n’existe plus.',

  // Matrice (US-026)
  matrixTitle: 'Permissions par rôle',
  matrixDomain: 'Domaine',
  allowed: 'Autorisé',
  partial: 'En partie',
  denied: 'Non autorisé',
  twoFactorRow: 'Double authentification',
  twoFactorRequired: 'Obligatoire',
  twoFactorOffered: 'Proposée',

  // Acceptation (US-022)
  acceptTitle: 'Rejoindre le CMS',
  acceptIntro: (role: string) => `Vous avez été invité avec le rôle ${role}. Choisissez votre nom et votre mot de passe.`,
  acceptAdminNote: 'Rôle administrateur : la double authentification sera configurée juste après.',
  name: 'Nom complet',
  createAccount: 'Créer mon compte',
  expiredTitle: 'Invitation expirée',
  expired: 'Invitation expirée, contactez un administrateur.',
  backToLogin: 'Aller à la connexion',
  required: 'Ce champ est obligatoire',
  invalidEmail: 'Adresse email invalide',
  nameTooLong: '80 caractères maximum',
} as const;
