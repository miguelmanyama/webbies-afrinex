import type { Domain } from './permissions';

export const cmsRoutes = {
  dashboard: '/cms',
  sections: '/cms/sections',
  section: (id: string) => `/cms/sections/${id}`,
  products: '/cms/produits',
  projects: '/cms/projets',
  partners: '/cms/partenaires',
  reasons: '/cms/arguments',
  media: '/cms/mediatheque',
  campaigns: '/cms/promotions',
  calendar: '/cms/calendrier',
  requests: '/cms/demandes',
  /** Détail d'une demande dans la boîte de réception (lien de l'email de notification, US-165). */
  request: (id: string) => `/cms/demandes?demande=${encodeURIComponent(id)}`,
  theme: '/cms/theme',
  animations: '/cms/animations',
  scenes: '/cms/scenes',
  builder: '/cms/constructeur',
  users: '/cms/utilisateurs',
  history: '/cms/historique',
  /** Prévisualisation et modifications en attente (US-130 → US-134). */
  preview: '/cms/previsualisation',
  forbidden: '/cms/acces-refuse',
  login: '/cms/connexion',
  verify: '/cms/verification',
  setup2fa: '/cms/configurer-2fa',
  forgot: '/cms/mot-de-passe-oublie',
  reset: '/cms/reinitialiser',
  invitation: (token: string) => `/cms/invitation/${token}`,
} as const;

/** Écrans CMS accessibles sans session (le proxy ne les redirige pas). */
export const cmsPublicPaths = ['connexion', 'verification', 'mot-de-passe-oublie', 'reinitialiser', 'invitation'] as const;

export const isCmsPublicPath = (pathname: string): boolean =>
  cmsPublicPaths.some((p) => pathname === `/cms/${p}` || pathname.startsWith(`/cms/${p}/`));

export const apiRoutes = {
  auth: '/api/auth',
  preview: '/api/preview',
  cronTick: '/api/cron/tick',
  /** Active le mode prévisualisation (session requise) puis ouvre le site. */
  previewEnable: '/api/preview?enable=1',
  health: '/api/health',
} as const;

export const cacheTags = { site: 'site', theme: 'theme', campaigns: 'campaigns' } as const;

/** Icônes Lucide (noms) — résolues par AfxCmsShell. */
export type NavIcon =
  | 'layout-dashboard'
  | 'layers'
  | 'package'
  | 'folder-kanban'
  | 'handshake'
  | 'sparkles'
  | 'images'
  | 'megaphone'
  | 'calendar-days'
  | 'inbox'
  | 'palette'
  | 'wand'
  | 'box'
  | 'blocks'
  | 'users'
  | 'history';

export type NavItem = { label: string; href: string; domain: Domain; icon: NavIcon; badge?: 'requests' };
export type NavGroup = { label: string; items: NavItem[] };

/** Barre latérale du CMS, dans l'ordre des wireframes 03 → 06. */
export const cmsNav: NavGroup[] = [
  {
    label: 'Pilotage',
    items: [{ label: 'Tableau de bord', href: cmsRoutes.dashboard, domain: 'dashboard', icon: 'layout-dashboard' }],
  },
  {
    label: 'Contenus',
    items: [
      { label: 'Sections et chapitres', href: cmsRoutes.sections, domain: 'content', icon: 'layers' },
      { label: 'Produits', href: cmsRoutes.products, domain: 'content', icon: 'package' },
      { label: 'Projets', href: cmsRoutes.projects, domain: 'content', icon: 'folder-kanban' },
      { label: 'Partenaires', href: cmsRoutes.partners, domain: 'content', icon: 'handshake' },
      { label: 'Pourquoi Afrinex', href: cmsRoutes.reasons, domain: 'content', icon: 'sparkles' },
      { label: 'Médiathèque', href: cmsRoutes.media, domain: 'media', icon: 'images' },
    ],
  },
  {
    label: 'Commercial',
    items: [
      { label: 'Promotions', href: cmsRoutes.campaigns, domain: 'campaigns', icon: 'megaphone' },
      { label: 'Calendrier', href: cmsRoutes.calendar, domain: 'calendar', icon: 'calendar-days' },
      { label: 'Demandes', href: cmsRoutes.requests, domain: 'requests', icon: 'inbox', badge: 'requests' },
    ],
  },
  {
    label: 'Design',
    items: [
      { label: 'Thème', href: cmsRoutes.theme, domain: 'theme', icon: 'palette' },
      { label: 'Animations', href: cmsRoutes.animations, domain: 'animations', icon: 'wand' },
      { label: 'Scènes 3D', href: cmsRoutes.scenes, domain: 'scenes', icon: 'box' },
      { label: 'Constructeur', href: cmsRoutes.builder, domain: 'builder', icon: 'blocks' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Utilisateurs et rôles', href: cmsRoutes.users, domain: 'users', icon: 'users' },
      { label: 'Historique et journal', href: cmsRoutes.history, domain: 'history', icon: 'history' },
    ],
  },
];
