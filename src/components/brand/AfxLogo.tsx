import Image from 'next/image';
import { site } from '@/config/site';
import { defaultTheme, type ThemeTokens } from '@/config/theme/default-theme';

/**
 * Logo Afrinex issu du thème publié (US-036 CA3). Composant de présentation :
 * l'appelant passe `logo` (tokens du thème actif) ; à défaut, les logos du thème par défaut.
 * - `full` : logotype complet ; `mark` : version compacte (triangles + nom court).
 * - `tone` : `dark` = logo prévu pour un fond sombre (défaut du site), `light` pour un fond clair.
 */
type Props = {
  logo?: ThemeTokens['logo'];
  kind?: 'full' | 'mark';
  tone?: 'dark' | 'light';
  /** Hauteur affichée en px ; la largeur suit le ratio du fichier. */
  height?: number;
  alt?: string;
  priority?: boolean;
  className?: string;
};

/** Ratios des fichiers fournis (public/brand) : largeur / hauteur. */
const RATIO = { full: 170 / 83, mark: 157 / 41 } as const;

export function AfxLogo({ logo = defaultTheme.logo, kind = 'full', tone = 'dark', height = 40, alt = site.name, priority, className }: Props) {
  const src =
    kind === 'full' ? (tone === 'dark' ? logo.onDark : logo.onLight) : tone === 'dark' ? logo.markOnDark : logo.markOnLight;
  const width = Math.round(height * RATIO[kind]);
  return <Image src={src} alt={alt} width={width} height={height} priority={priority} className={className} />;
}
