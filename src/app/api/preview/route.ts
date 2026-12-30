import { draftMode } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import { cmsRoutes } from '@/config/routes';
import { getCmsSession, needsTwoFactorSetup } from '@/server/auth/guards';

/**
 * Prévisualisation (US-130, R4) :
 * - `GET ?enable=1` : session CMS valide requise (CA4) → active Draft Mode → site (ou `&to=cms` : panneau CMS).
 * - `POST` : quitte la prévisualisation (doc Draft Mode : sortie en POST, jamais par un lien préchargé).
 * Les destinations sont fixes : aucune redirection ouverte.
 */
export async function GET(request: NextRequest) {
  const session = await getCmsSession();
  if (!session || needsTwoFactorSetup(session.user)) {
    const login = new URL(cmsRoutes.login, request.url);
    login.searchParams.set('next', cmsRoutes.preview);
    return NextResponse.redirect(login, 303);
  }
  if (request.nextUrl.searchParams.get('enable') !== '1') {
    return NextResponse.json({ error: 'Paramètre enable=1 requis' }, { status: 400 });
  }
  (await draftMode()).enable();
  const to = request.nextUrl.searchParams.get('to') === 'cms' ? cmsRoutes.preview : '/';
  return NextResponse.redirect(new URL(to, request.url), 303);
}

export async function POST(request: NextRequest) {
  (await draftMode()).disable();
  return NextResponse.redirect(new URL('/', request.url), 303);
}
