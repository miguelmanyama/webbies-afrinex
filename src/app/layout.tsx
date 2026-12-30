import type { Metadata, Viewport } from 'next';
import type { CSSProperties } from 'react';
import { site } from '@/config/site';
import { fontVariables } from '@/config/theme/fonts';
import { cn } from '@/core/utils/cn';
import { getSiteTheme } from '@/features/site/queries';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { tokens } = await getSiteTheme();
  return {
    metadataBase: new URL(site.url),
    title: { default: site.defaultTitle, template: `%s · ${site.name}` },
    description: site.defaultDescription,
    // US-036 CA3 : favicon du thème actif ; à défaut, app/icon.png (convention de fichier).
    ...(tokens.logo.favicon ? { icons: { icon: tokens.logo.favicon } } : {}),
  };
}

export async function generateViewport(): Promise<Viewport> {
  const { tokens } = await getSiteTheme();
  return { themeColor: tokens.palette.background, colorScheme: 'dark' };
}

/**
 * Layout racine : polices auto-hébergées et variables CSS du thème publié, plus l'accent
 * de campagne (US-036, US-146), posées sur <html>. Le site et le CMS partagent ces tokens.
 * `getSiteTheme` est mis en cache (tag `site`) : un nouveau thème publié est visible dès la requête suivante.
 */
export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const { cssVars } = await getSiteTheme();
  return (
    <html lang={site.lang} className={cn(fontVariables, 'dark h-full')} style={cssVars as CSSProperties}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
