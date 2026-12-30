import localFont from 'next/font/local';

/**
 * Polices validées, auto-hébergées (R9). Sous-ensemble latin (couvre le français, y compris œ, «  »).
 * Les woff2 proviennent des paquets @fontsource (licence OFL) et sont copiés dans public/fonts/.
 * Chaque loader expose une variable CSS `--font-{id}` consommée par globals.css (@theme).
 */
export const instrumentSerif = localFont({
  src: [
    { path: '../../../public/fonts/instrument-serif-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../../../public/fonts/instrument-serif-latin-400-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-instrument-serif',
  display: 'swap',
  fallback: ['Times New Roman', 'serif'],
});

export const hankenGrotesk = localFont({
  src: '../../../public/fonts/hanken-grotesk-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-hanken-grotesk',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

export const jetbrainsMono = localFont({
  src: '../../../public/fonts/jetbrains-mono-latin-wght-normal.woff2',
  weight: '100 800',
  variable: '--font-jetbrains-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'monospace'],
  preload: false,
});

/** Classes à poser sur <html> pour exposer toutes les variables de police. */
export const fontVariables = [instrumentSerif.variable, hankenGrotesk.variable, jetbrainsMono.variable].join(' ');
