/**
 * Contenu initial du site Afrinex : textes, ordre des sections, animations, scènes 3D et collections.
 * Les médias sont désignés par leur slug (`media.json`, produit par scripts/content/build-media.mjs).
 * Faits produits repris des dossiers OneCollect, Wizee, Meneja et Looma (aucun chiffre d'usage inventé).
 */
import type { SectionKind } from '../../src/generated/prisma/enums';
import { sceneCameras, sceneLighting } from '../../scripts/content/shots.mjs';

type Easing = 'linear' | 'gentle' | 'soft' | 'snappy' | 'spring';
type Motion = { preset: 'reveal' | 'mask' | 'parallax' | 'pin' | 'scrub' | 'none'; duration: number; delay: number; intensity: number; easing: Easing };
const m = (preset: Motion['preset'], duration: number, delay: number, intensity: number, easing: Easing): Motion => ({ preset, duration, delay, intensity, easing });

/** Référence de média par slug, résolue en identifiant par le seed. */
export const media = (slug: string) => ({ $media: slug });
export type MediaRef = ReturnType<typeof media>;

export type SeedSection = {
  id: string;
  kind: SectionKind;
  data: Record<string, unknown>;
  motion?: Record<string, Motion>;
  scene?: { key: keyof typeof sceneCameras; model: string; fallback: string };
};

const chapterMotion = {
  section: m('pin', 1200, 0, 100, 'linear'),
  title: m('mask', 1000, 0, 100, 'soft'),
  paragraph: m('reveal', 800, 150, 35, 'soft'),
  media: m('parallax', 1000, 0, 35, 'linear'),
};
const detailMotion = {
  title: m('mask', 900, 0, 100, 'soft'),
  text: m('reveal', 800, 120, 30, 'soft'),
  media: m('parallax', 1000, 0, 25, 'linear'),
};

const chapter = (id: string, index: number, label: string, title: string, paragraph: string, key: keyof typeof sceneCameras): SeedSection => ({
  id,
  kind: 'CHAPTER',
  data: { index, label, title, paragraph, mediaId: media(`fallback-${key}`) },
  motion: chapterMotion,
  scene: { key, model: `model-${key}`, fallback: `fallback-${key}` },
});

export const sections: SeedSection[] = [
  {
    id: 'seed-hero',
    kind: 'HERO',
    data: {
      eyebrow: 'Afrinex · Douala, Cameroun',
      title: 'Le Cameroun écrit *son futur numérique.*',
      subtitle:
        'Afrinex conçoit les outils numériques des TPE et PME africaines : collecter, vendre, servir, organiser et transmettre, avec le Mobile Money au cœur de chaque produit.',
      ctaPrimary: { label: 'Découvrir nos solutions', href: '#produits' },
      ctaSecondary: { label: 'Parler à l’équipe', href: '#contact' },
      posterMediaId: null,
      videoMediaId: media('film-hero'),
      filmLabel: 'Film en 4K · 12 s',
    },
    motion: {
      title: m('mask', 1100, 200, 100, 'soft'),
      subtitle: m('reveal', 900, 500, 30, 'soft'),
      ctas: m('reveal', 700, 650, 20, 'gentle'),
    },
  },
  chapter(
    'seed-chapitre-origine',
    1,
    'Origine',
    'Né à Douala, *pensé pour le terrain.*',
    'Afrinex est né d’un constat fait sur les marchés, dans les restaurants et les associations de Douala et de Yaoundé : l’argent circule déjà par Mobile Money, mais la gestion reste sur papier. Nous construisons ici, avec ceux qui vendent, collectent et servent chaque jour, des logiciels qui tiennent compte des réalités locales : réseau instable, paiements mobiles, français et anglais.',
    'origine',
  ),
  chapter(
    'seed-chapitre-vision',
    2,
    'Vision',
    'Un outil numérique *pour chaque entreprise.*',
    'Notre ambition : que chaque TPE et PME camerounaise dispose des mêmes outils modernes qu’une grande entreprise, sans en payer le prix. Une plateforme commune (paiements, identité vérifiée, sécurité, support) sur laquelle nous bâtissons des produits spécialisés, simples à adopter dès le premier jour, puis ouverts à l’Afrique centrale et au-delà.',
    'vision',
  ),
  chapter(
    'seed-chapitre-produits',
    3,
    'Produits',
    'Quatre solutions, *une même exigence.*',
    'OneCollect pour collecter et vendre des billets, Wizee pour monétiser ses conférences, Meneja pour digitaliser le restaurant, Looma pour piloter le travail des équipes. Chaque produit répond à un métier précis ; tous partagent le même socle : Mobile Money intégré, vérification d’identité, double authentification et une équipe joignable.',
    'produits',
  ),
  chapter(
    'seed-chapitre-impact',
    4,
    'Impact',
    'Des entreprises *qui changent d’échelle.*',
    'Chaque franc collecté est tracé, chaque commande arrive en cuisine sans erreur de retranscription, chaque tâche terminée est reconnue. Moins de temps perdu, plus de transparence, de nouveaux clients : c’est ainsi que les commerçants, les associations et les PME que nous équipons gagnent en confiance, puis en croissance.',
    'impact',
  ),
  {
    id: 'seed-chiffres',
    kind: 'STATS',
    data: {
      eyebrow: 'En bref',
      title: 'Une suite pensée pour l’Afrique centrale',
      items: [
        { value: '4', label: 'solutions numériques' },
        { value: '2', label: 'opérateurs Mobile Money intégrés' },
        { value: '< 1 min', label: 'pour payer une contribution' },
        { value: 'FR · EN', label: 'interfaces bilingues' },
      ],
    },
    motion: { title: m('mask', 900, 0, 100, 'soft'), items: m('reveal', 700, 0, 40, 'spring') },
  },
  {
    id: 'seed-produits',
    kind: 'PRODUCTS',
    data: {
      eyebrow: 'Nos solutions',
      title: 'Des solutions *qui travaillent pour vous.*',
      intro: 'Quatre produits, un même socle : paiements mobiles, sécurité et accompagnement.',
    },
    motion: { title: m('mask', 900, 0, 100, 'soft'), cards: m('reveal', 700, 100, 40, 'soft') },
  },
  {
    id: 'seed-detail-onecollect',
    kind: 'TEXT_MEDIA',
    data: {
      eyebrow: 'OneCollect',
      title: 'Collecter de l’argent, *simplement et en toute transparence.*',
      text: 'Mariage, funérailles, scolarité, soins, tontine, gala : le collecteur crée sa campagne en deux minutes et la partage par lien WhatsApp, QR code ou visuel prêt à publier. Ses proches paient par Orange Money ou MTN Mobile Money, sans créer de compte. Chaque contribution s’affiche en temps réel, la liste des contributeurs s’exporte en respectant l’anonymat, et l’argent ne sort qu’après vérification de l’identité du collecteur. Billetterie avec QR code et contrôle d’entrée au téléphone, votes payants avec classement en direct : OneCollect couvre tous les moments où un groupe met de l’argent en commun.',
      mediaId: media('photo-celebration'),
      mediaPosition: 'right',
      cta: { label: 'Découvrir OneCollect', href: 'https://onecollect.afrinexit.com' },
    },
    motion: detailMotion,
  },
  {
    id: 'seed-detail-wizee',
    kind: 'TEXT_MEDIA',
    data: {
      eyebrow: 'Wizee',
      title: 'Vos conférences *vous rapportent enfin.*',
      text: 'Wizee est une visioconférence aussi familière qu’un appel vidéo classique (salle d’attente, partage d’écran, chat, main levée) qui permet aux formateurs, coachs et créateurs de vivre de leur expertise. L’hôte fixe le nombre de places et leur prix en jetons ; le public réserve pour lui ou offre sa place à un proche. Pendant le direct : boîte à dons avec classement animé, sondages, salons VIP en tête-à-tête et quiz récompensés. Les gains se retirent en Mobile Money ou sur un compte bancaire, sur un registre comptable immuable, conforme aux exigences KYC et anti-blanchiment de la zone CEMAC. Présentez. Inspirez. Gagnez.',
      mediaId: media('product-wizee'),
      mediaPosition: 'left',
      cta: null,
    },
    motion: detailMotion,
  },
  {
    id: 'seed-detail-meneja',
    kind: 'TEXT_MEDIA',
    data: {
      eyebrow: 'Meneja',
      title: 'Scannez, commandez, payez : *le restaurant passe au digital.*',
      text: 'Restaurants, bars, snacks et cafés : chaque table reçoit son QR Code. Le client consulte le menu sur son téléphone, commande et paie par Orange Money, MTN Mobile Money ou en espèces, sans application ni compte. La commande arrive instantanément en cuisine et le client suit son avancement en direct : reçue, en préparation, prête, servie. Le gérant pilote son menu, ses promotions et ses happy hours, suit son chiffre d’affaires et ses produits phares, et répartit les rôles entre gérant, serveurs, cuisine et comptable. Pas de logiciel à payer d’avance : Meneja ne gagne que lorsque l’établissement vend.',
      mediaId: media('product-meneja'),
      mediaPosition: 'right',
      cta: { label: 'Découvrir Meneja', href: 'https://meneja.app' },
    },
    motion: detailMotion,
  },
  {
    id: 'seed-detail-looma',
    kind: 'TEXT_MEDIA',
    data: {
      eyebrow: 'Looma',
      title: 'Le travail qui compte, *reconnu équitablement.*',
      text: 'Looma organise groupes, projets, tâches et sous-tâches, et transforme chaque échéance en compte à rebours visible de tous. Chaque tâche terminée rapporte des points selon son poids et sa priorité, partagés entre responsable et contributeurs et conservés dans un registre auditable. Sept vues (liste, tableau, Kanban, Gantt, calendrier, charge de travail, tableau de bord), suivi du temps, récompenses MVP par période et accompagnement privé de ceux qui décrochent. Yann, l’assistant intégré, répond en français ou en anglais et crée une tâche à partir d’une phrase, sans que vos données quittent Looma. L’Académie Looma certifie enfin vos équipes.',
      mediaId: media('product-looma'),
      mediaPosition: 'left',
      cta: null,
    },
    motion: detailMotion,
  },
  {
    id: 'seed-film-suite',
    kind: 'VIDEO_FULL',
    data: {
      title: 'Une suite, *un même socle.*',
      caption: 'Paiements mobiles, identité vérifiée, sécurité et support : les quatre solutions Afrinex partagent la même infrastructure.',
      videoMediaId: media('film-suite'),
      posterMediaId: null,
    },
    // Lecture en boucle plutôt que liée au scroll : un film 4K à images clés espacées se rembobine mal.
    motion: { section: m('none', 200, 0, 0, 'linear'), title: m('mask', 1000, 0, 100, 'soft'), caption: m('reveal', 800, 200, 30, 'soft') },
  },
  {
    id: 'seed-socle',
    kind: 'GRID3',
    data: {
      eyebrow: 'Le socle Afrinex',
      title: 'Ce que chaque produit *a en commun.*',
      items: [
        {
          title: 'Le Mobile Money au cœur',
          text: 'Orange Money et MTN Mobile Money intégrés nativement, via des agrégateurs de paiement : vos clients paient avec le téléphone qu’ils ont déjà en poche.',
          mediaId: media('view-origine-1'),
        },
        {
          title: 'Une sécurité sans compromis',
          text: 'Vérification d’identité (KYC), contrôle anti-blanchiment, double authentification, journal d’audit et retraits validés : aucun franc ne sort sans contrôle.',
          mediaId: media('view-vision-2'),
        },
        {
          title: 'Pensé pour le terrain',
          text: 'Interfaces mobiles d’abord, en français et en anglais, légères sur les réseaux instables, et une équipe locale qui vous forme et vous répond.',
          mediaId: media('view-impact-1'),
        },
      ],
    },
    motion: { title: m('mask', 900, 0, 100, 'soft'), cards: m('reveal', 700, 80, 40, 'soft') },
  },
  {
    id: 'seed-projets',
    kind: 'PROJECTS',
    data: { eyebrow: 'Réalisations', title: 'Déjà *en ligne.*', intro: 'Survolez pour prévisualiser, cliquez pour visiter.' },
  },
  {
    id: 'seed-citation',
    kind: 'QUOTE',
    data: {
      quote:
        'Nous ne voulons pas importer des outils pensés ailleurs. Nous construisons, ici, les logiciels dont nos commerçants, nos associations et nos PME ont réellement besoin, et nous les rendons aussi simples qu’un paiement Mobile Money.',
      author: 'L’équipe Afrinex',
      role: 'Douala, Cameroun',
      mediaId: media('photo-communaute'),
    },
    motion: { quote: m('mask', 1200, 0, 100, 'soft'), author: m('reveal', 700, 300, 20, 'gentle'), media: m('parallax', 1000, 0, 30, 'linear') },
  },
  {
    id: 'seed-galerie',
    kind: 'GALLERY',
    data: {
      eyebrow: 'Sur le terrain',
      title: 'Les moments que nous équipons',
      mediaIds: ['photo-celebration', 'photo-danse', 'photo-famille', 'photo-ecole', 'photo-fete', 'photo-communaute'].map(media),
    },
    motion: { title: m('mask', 900, 0, 100, 'soft'), images: m('reveal', 700, 60, 30, 'gentle') },
  },
  {
    id: 'seed-partenaires',
    kind: 'PARTNERS',
    data: {
      eyebrow: 'Écosystème',
      title: 'Nos *partenaires*',
      intro: 'Les marques de l’écosystème Afrinex et les opérateurs qui font circuler les paiements.',
    },
  },
  {
    id: 'seed-pourquoi',
    kind: 'REASONS',
    data: { eyebrow: 'Pourquoi nous', title: 'Pourquoi *Afrinex*', intro: 'Six raisons de nous confier votre croissance.' },
  },
  {
    id: 'seed-contact',
    kind: 'CONTACT',
    data: { eyebrow: 'Contact', title: 'Parlons de *votre projet.*', intro: 'Un conseiller vous rappelle sous 24 h ouvrées.' },
  },
];

export const products = [
  {
    id: 'seed-produit-onecollect',
    data: {
      name: 'OneCollect',
      description: 'Cagnottes, billetterie et votes payants par Orange Money et MTN MoMo. Chaque contribution est tracée en temps réel ; payer prend moins d’une minute.',
      icon: 'credit-card',
      mediaId: media('product-onecollect'),
    },
  },
  {
    id: 'seed-produit-wizee',
    data: {
      name: 'Wizee',
      description: 'La visioconférence qui rapporte : places payantes en jetons, dons en direct, salons VIP et quiz. Les gains se retirent en Mobile Money.',
      icon: 'users',
      mediaId: media('product-wizee'),
    },
  },
  {
    id: 'seed-produit-meneja',
    data: {
      name: 'Meneja',
      description: 'Le restaurant passe au digital en un QR Code : le client scanne, commande et paie depuis sa table, la cuisine reçoit tout en temps réel.',
      icon: 'store',
      mediaId: media('product-meneja'),
    },
  },
  {
    id: 'seed-produit-looma',
    data: {
      name: 'Looma',
      description: 'La gestion du travail scorée : chaque tâche a son compte à rebours, chaque livraison rapporte des points équitables et traçables.',
      icon: 'bar-chart',
      mediaId: media('product-looma'),
    },
  },
];

export const projects = [
  {
    id: 'seed-projet-onecollect',
    data: {
      title: 'OneCollect',
      client: 'Afrinex',
      description: 'Cagnottes, billetterie et votes payants par Mobile Money, partout au Cameroun.',
      url: 'https://onecollect.afrinexit.com',
      year: 2026,
      category: 'Fintech · Collecte',
    },
    fallback: 'project-onecollect',
  },
  {
    id: 'seed-projet-meneja',
    data: {
      title: 'Meneja',
      client: 'Afrinex',
      description: 'Commande et paiement à table par QR Code pour restaurants, bars et cafés.',
      url: 'https://meneja.app',
      year: 2026,
      category: 'Restauration · SaaS',
    },
    fallback: 'project-meneja',
  },
];

export const partners = [
  { id: 'seed-partenaire-onecollect', name: 'OneCollect', url: 'https://onecollect.afrinexit.com', logo: 'logo-onecollect' },
  { id: 'seed-partenaire-wizee', name: 'Wizee', url: null, logo: 'logo-wizee' },
  { id: 'seed-partenaire-meneja', name: 'Meneja', url: 'https://meneja.app', logo: 'logo-meneja' },
  { id: 'seed-partenaire-looma', name: 'Looma', url: null, logo: 'logo-looma' },
  { id: 'seed-partenaire-mtn', name: 'MTN Mobile Money', url: null, logo: 'logo-mtn' },
  { id: 'seed-partenaire-orange', name: 'Orange Money', url: null, logo: 'logo-orange' },
];

export const reasons = [
  { icon: 'map-pin', title: 'Conçu au Cameroun', text: 'Nos produits naissent à Douala, au contact des commerçants, des associations et des PME qui les utilisent.' },
  { icon: 'smartphone', title: 'Mobile Money natif', text: 'Orange Money et MTN MoMo intégrés : vos clients paient comme ils en ont l’habitude, en moins d’une minute.' },
  { icon: 'shield-check', title: 'Sécurité et conformité', text: 'Vérification d’identité, contrôle anti-blanchiment, double authentification et journal d’audit sur chaque produit.' },
  { icon: 'headset', title: 'Un accompagnement humain', text: 'Une équipe joignable qui vous forme, vous conseille et vous suit au quotidien.' },
  { icon: 'wifi-off', title: 'Léger sur le réseau', text: 'Des interfaces rapides, pensées pour les connexions mobiles et les réseaux instables.' },
  { icon: 'rocket', title: 'Prêt à grandir', text: 'De la boutique de quartier à la chaîne multi-sites, nos solutions suivent votre croissance.' },
];

export const seo = {
  title: 'Afrinex — Le Cameroun écrit son futur numérique',
  description:
    'OneCollect, Wizee, Meneja, Looma : Afrinex conçoit à Douala les outils numériques des TPE et PME africaines, avec le Mobile Money au cœur.',
  ogImage: 'og',
};

export { sceneCameras, sceneLighting };
