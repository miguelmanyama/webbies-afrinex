import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';
import { isCmsPublicPath } from '@/config/routes';

/**
 * Proxy (ex-middleware, runtime Node.js par défaut) — filtre rapide uniquement :
 * le vrai contrôle d'accès reste dans `server/auth/guards.ts` (US-016).
 * - `/cms/*` sans cookie de session → `/cms/connexion?next=…` (US-016 CA1).
 * - CMS servi en `Cache-Control: no-store` (US-016 CA4, US-013 CA3 : pas de retour arrière après déconnexion).
 * - En-têtes de sécurité sur toutes les réponses (architecture §9.4 A05).
 */
const PATHNAME_HEADER = 'x-afx-pathname'; // lu par guards.ts
/** Cookie posé par `draftMode().enable()` (prévisualisation, US-130). */
const PREVIEW_COOKIE = '__prerender_bypass';

function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function contentSecurityPolicy(preview = false): string {
  const dev = process.env.NODE_ENV !== 'production';
  const media = originOf(process.env.MEDIA_CDN_URL) ?? '';
  // Upload direct navigateur → S3 par URL présignée.
  const s3 =
    originOf(process.env.S3_ENDPOINT) ??
    (process.env.S3_BUCKET && process.env.S3_REGION
      ? `https://${process.env.S3_BUCKET}.s3.${process.env.S3_REGION}.amazonaws.com`
      : '');

  // 'unsafe-inline' pour les scripts : un nonce rendrait chaque page dynamique et casserait
  // le shell statique de Cache Components. Le risque XSS est traité à la source (React, zod, SVG assainis).
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${media}`.trim(),
    `media-src 'self' blob: ${media}`.trim(),
    "font-src 'self'",
    `connect-src 'self' ${s3} ${media}${dev ? ' ws:' : ''}`.trim(),
    'frame-src https:', // aperçus live des projets (iframes sandbox)
    // Prévisualisation : le panneau du CMS affiche le site dans une iframe de même origine (US-130 CA3).
    preview ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');
}

function withSecurityHeaders(res: NextResponse, isCms: boolean, preview = false): NextResponse {
  res.headers.set('Content-Security-Policy', contentSecurityPolicy(preview));
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', preview ? 'SAMEORIGIN' : 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  if (process.env.NODE_ENV === 'production') {
    res.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  if (isCms) {
    res.headers.set('Cache-Control', 'no-store, max-age=0');
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return res;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isCms = pathname === '/cms' || pathname.startsWith('/cms/');
  const hasSession = Boolean(getSessionCookie(request, { cookiePrefix: 'afx' }));
  const preview = request.cookies.has(PREVIEW_COOKIE);

  // US-130 CA4 : sans session, jamais de prévisualisation (cookie resté après expiration de la session).
  if (preview && !hasSession && request.method === 'GET' && !pathname.startsWith('/api/')) {
    const res = NextResponse.redirect(request.nextUrl, 307);
    res.cookies.delete(PREVIEW_COOKIE);
    return withSecurityHeaders(res, isCms);
  }

  if (isCms && !isCmsPublicPath(pathname) && !hasSession) {
    const url = new URL('/cms/connexion', request.url);
    url.searchParams.set('next', `${pathname}${search}`);
    return withSecurityHeaders(NextResponse.redirect(url), true);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(PATHNAME_HEADER, `${pathname}${search}`);
  return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), isCms, preview && !isCms);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|media/|lottie/|brand/|fonts/|favicon.ico|icon.png|apple-icon.png).*)'],
};
