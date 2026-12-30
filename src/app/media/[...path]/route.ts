import { connection, type NextRequest } from 'next/server';
import { getObjectStream, IMMUTABLE_CACHE } from '@/server/storage/s3';

/**
 * Médias publics servis par l'application (bucket S3 privé, sans CloudFront) : `/media/<clé>` → S3 `media/<clé>`.
 * Les clés sont immuables : Cloudflare et les navigateurs les gardent un an. Seul le préfixe `media/`
 * est exposé (jamais `uploads/tmp/`). Les SVG sont servis sous une CSP `sandbox` : ouverts directement,
 * ils ne peuvent exécuter aucun script sur le domaine du site.
 */
const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/;

const securityHeaders = {
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox",
  'cross-origin-resource-policy': 'same-site',
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  await connection();
  const { path } = await params;
  if (!path.length || path.length > 8 || !path.every((s) => SAFE_SEGMENT.test(s) && s !== '..' && s !== '.')) {
    return new Response('Not found', { status: 404 });
  }
  const object = await getObjectStream(`media/${path.join('/')}`, {
    range: request.headers.get('range'),
    ifNoneMatch: request.headers.get('if-none-match'),
  });
  if (!object) return new Response('Not found', { status: 404, headers: { 'cache-control': 'public, max-age=60' } });
  return new Response(object.body, {
    status: object.status,
    headers: { ...object.headers, ...securityHeaders, 'cache-control': IMMUTABLE_CACHE },
  });
}
