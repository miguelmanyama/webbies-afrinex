/**
 * Matrice rôle × domaine — source unique des droits (R3, US-025, US-026).
 * Utilisée par les gardes serveur, la barre latérale du CMS et la page « Utilisateurs et rôles ».
 */
export const roles = ['ADMIN', 'EDITOR', 'DESIGNER'] as const;
export type Role = (typeof roles)[number];

export const domains = [
  'dashboard',
  'content',
  'media',
  'calendar',
  'campaigns',
  'requests',
  'theme',
  'animations',
  'scenes',
  'builder',
  'users',
  'history',
] as const;
export type Domain = (typeof domains)[number];

const matrix: Record<Role, readonly Domain[]> = {
  EDITOR: ['dashboard', 'content', 'media', 'calendar', 'campaigns', 'requests'],
  DESIGNER: ['dashboard', 'media', 'calendar', 'theme', 'animations', 'scenes', 'builder'],
  ADMIN: domains,
};

export const can = (role: Role, domain: Domain): boolean => matrix[role].includes(domain);

export const isRole = (value: unknown): value is Role => typeof value === 'string' && (roles as readonly string[]).includes(value);

export const roleLabels: Record<Role, string> = {
  ADMIN: 'Administrateur',
  EDITOR: 'Éditeur',
  DESIGNER: 'Designer',
};

export const domainLabels: Record<Domain, string> = {
  dashboard: 'Tableau de bord',
  content: 'Contenus (sections, produits, projets, partenaires, arguments)',
  media: 'Médiathèque',
  calendar: 'Calendrier',
  campaigns: 'Promotions et campagnes',
  requests: 'Demandes de contact',
  theme: 'Thème',
  animations: 'Animations',
  scenes: 'Scènes 3D',
  builder: 'Constructeur de sections',
  users: 'Utilisateurs et rôles',
  history: 'Historique et journal',
};

/** Grille complète, pour l'affichage de la matrice (US-026). */
export const permissionGrid = (): Array<{ domain: Domain; label: string; roles: Record<Role, boolean> }> =>
  domains.map((domain) => ({
    domain,
    label: domainLabels[domain],
    roles: { ADMIN: can('ADMIN', domain), EDITOR: can('EDITOR', domain), DESIGNER: can('DESIGNER', domain) },
  }));

/**
 * Regroupement des domaines pour la matrice affichée (US-026 CA1, wireframe 06). Le tableau de bord,
 * ouvert à tous, n'y figure pas. Chaque case est calculée par `can` : jamais de texte saisi à la main.
 */
export const permissionGroups: Array<{ label: string; domains: readonly Domain[] }> = [
  { label: 'Contenus, produits, projets, partenaires', domains: ['content'] },
  { label: 'Médiathèque et calendrier', domains: ['media', 'calendar'] },
  { label: 'Promotions, campagnes, demandes', domains: ['campaigns', 'requests'] },
  { label: 'Thème, animations, scènes 3D, constructeur', domains: ['theme', 'animations', 'scenes', 'builder'] },
  { label: 'Utilisateurs, historique, journal', domains: ['users', 'history'] },
];

export type GroupAccess = 'all' | 'partial' | 'none';

/** Accès d'un rôle à un groupe : tous les domaines, une partie, ou aucun. */
export function groupAccess(role: Role, group: readonly Domain[]): GroupAccess {
  const n = group.filter((d) => can(role, d)).length;
  return n === 0 ? 'none' : n === group.length ? 'all' : 'partial';
}
