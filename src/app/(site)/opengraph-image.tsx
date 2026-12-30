import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { site } from '@/config/site';
import { parseRichTitle } from '@/core/utils/rich-title';
import { getSiteSettings, getSiteTheme } from '@/features/site/queries';

/**
 * Image de partage 1200 × 630 (US-034) : titre et description des réglages du site, couleurs du
 * thème actif. Si l'administrateur a choisi une image (JPEG/PNG), elle sert de fond.
 * Générée au build puis régénérée avec le cache `site` (aucune API de requête utilisée).
 */
export const alt = site.defaultTitle;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const fontDir = join(process.cwd(), 'assets/og');

export default async function OpenGraphImage() {
  const [settings, { tokens }, regular, italic] = await Promise.all([
    getSiteSettings(),
    getSiteTheme(),
    readFile(join(fontDir, 'instrument-serif-latin-400-normal.woff')),
    readFile(join(fontDir, 'instrument-serif-latin-400-italic.woff')),
  ]);
  const { palette } = tokens;
  const background = /\.(jpe?g|png)(\?.*)?$/i.test(settings.ogImageUrl ?? '') ? settings.ogImageUrl : null;
  const title = parseRichTitle(settings.seo.title.replace(/^Afrinex\s+—\s+/, ''));

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 72,
        backgroundColor: palette.background,
        color: palette.foreground,
        fontFamily: 'Instrument Serif',
        position: 'relative',
      }}
    >
      {background && (
        // eslint-disable-next-line @next/next/no-img-element -- rendu Satori, pas le DOM
        <img src={background} alt="" width={1200} height={630} style={{ position: 'absolute', inset: 0, objectFit: 'cover', opacity: 0.35 }} />
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 30, letterSpacing: 6 }}>
        <div style={{ width: 20, height: 20, borderRadius: 999, backgroundColor: palette.primary }} />
        AFRINEX
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', fontSize: 76, lineHeight: 1.02, maxWidth: 1000 }}>
          {title.map((s, i) => (
            <span key={i} style={s.em ? { fontStyle: 'italic', color: palette.accent ?? palette.primary, whiteSpace: 'pre' } : { whiteSpace: 'pre' }}>
              {s.text}
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: palette.muted ?? palette.foreground, maxWidth: 940, lineHeight: 1.3 }}>
          {settings.seo.description}
        </div>
      </div>
      <div style={{ display: 'flex', fontSize: 24, letterSpacing: 4, color: palette.muted ?? palette.foreground }}>{site.domain}</div>
    </div>,
    {
      ...size,
      fonts: [
        { name: 'Instrument Serif', data: regular, style: 'normal', weight: 400 },
        { name: 'Instrument Serif', data: italic, style: 'italic', weight: 400 },
      ],
    },
  );
}
