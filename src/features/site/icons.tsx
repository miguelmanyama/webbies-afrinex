import {
  BarChart3,
  Boxes,
  Building2,
  Clock,
  CreditCard,
  FileText,
  Globe,
  Handshake,
  Headset,
  HeartPulse,
  Leaf,
  MapPin,
  Package,
  Receipt,
  Rocket,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Truck,
  Users,
  WifiOff,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/core/utils/cn';

/**
 * Catalogue d'icônes utilisables par les produits et les arguments (nom saisi au CMS → composant).
 * Liste fermée : un nom inconnu retombe sur une icône neutre, jamais sur une erreur.
 * Le designer peut aussi importer ses icônes (US-194) : la valeur vaut alors `media:<id>`
 * (SVG assaini, ou animation Lottie — US-178).
 */
export const siteIcons = {
  'bar-chart': BarChart3,
  boxes: Boxes,
  building: Building2,
  clock: Clock,
  'credit-card': CreditCard,
  'file-text': FileText,
  globe: Globe,
  handshake: Handshake,
  headset: Headset,
  'heart-pulse': HeartPulse,
  leaf: Leaf,
  'map-pin': MapPin,
  package: Package,
  receipt: Receipt,
  rocket: Rocket,
  'shield-check': ShieldCheck,
  'shopping-cart': ShoppingCart,
  smartphone: Smartphone,
  sparkles: Sparkles,
  store: Store,
  truck: Truck,
  users: Users,
  'wifi-off': WifiOff,
  zap: Zap,
} satisfies Record<string, LucideIcon>;

export type SiteIconName = keyof typeof siteIcons;
export const siteIconNames = Object.keys(siteIcons) as SiteIconName[];

export const ICON_MEDIA_PREFIX = 'media:';

/** Référence d'icône : nom du catalogue ou média importé. */
export function parseIconRef(value: string): { kind: 'catalog'; name: string } | { kind: 'media'; mediaId: string } {
  return value.startsWith(ICON_MEDIA_PREFIX) && value.length > ICON_MEDIA_PREFIX.length
    ? { kind: 'media', mediaId: value.slice(ICON_MEDIA_PREFIX.length) }
    : { kind: 'catalog', name: value };
}

export const isIconValue = (v: string): boolean =>
  (siteIconNames as string[]).includes(v) || /^media:[A-Za-z0-9_-]{1,64}$/.test(v);

/**
 * Icône du site. Une icône SVG importée est rendue en masque CSS teinté par `currentColor`
 * (jamais injectée dans le DOM : aucun script possible, même si l'assainissement échouait).
 */
export function SiteIcon({ name, className, svgUrl }: { name: string; className?: string; svgUrl?: string | null }) {
  if (svgUrl) {
    return (
      <span
        aria-hidden
        className={cn('inline-block bg-current', className)}
        style={{ maskImage: `url("${svgUrl}")`, maskSize: 'contain', maskRepeat: 'no-repeat', maskPosition: 'center' }}
      />
    );
  }
  const Icon: LucideIcon = (siteIcons as Record<string, LucideIcon>)[name] ?? Sparkles;
  return <Icon className={className} aria-hidden strokeWidth={1.5} />;
}
