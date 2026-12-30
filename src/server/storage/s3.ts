import 'server-only';
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '@/core/env';

/** Les médias publiés ne changent jamais de contenu sous une même clé. */
export const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
export const PRESIGN_TTL_SECONDS = 5 * 60;

const g = globalThis as unknown as { s3?: S3Client };

function client(): S3Client {
  g.s3 ??= new S3Client({
    region: env.S3_REGION,
    // MinIO en local : endpoint personnalisé et URLs en chemin (bucket dans le chemin).
    ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
  });
  return g.s3;
}

/**
 * URL PUT présignée valable 5 min. `Content-Type` et `Content-Length` sont signés :
 * le navigateur ne peut déposer qu'un fichier du type et du poids déclarés, à cette clé.
 */
export async function presignPut(key: string, opts: { contentType: string; contentLength: number }): Promise<string> {
  const command = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    ContentType: opts.contentType,
    ContentLength: opts.contentLength,
  });
  return getSignedUrl(client(), command, {
    expiresIn: PRESIGN_TTL_SECONDS,
    signableHeaders: new Set(['content-type', 'content-length']),
  });
}

export async function headObject(key: string): Promise<{ bytes: number; contentType?: string } | null> {
  try {
    const res = await client().send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
    return { bytes: res.ContentLength ?? 0, contentType: res.ContentType };
  } catch (error) {
    if ((error as { name?: string }).name === 'NotFound') return null;
    throw error;
  }
}

/** Lit un objet en mémoire (les limites d'upload bornent la taille à 15 Mo). */
export async function getObject(key: string): Promise<Buffer> {
  const res = await client().send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  if (!res.Body) throw new Error(`Objet S3 vide : ${key}`);
  return Buffer.from(await res.Body.transformToByteArray());
}

export async function putObject(key: string, body: Buffer | Uint8Array | string, contentType: string): Promise<void> {
  await client().send(
    new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType, CacheControl: IMMUTABLE_CACHE }),
  );
}

/** Déplace un objet (copie puis suppression) en fixant le type et le cache immuable. */
export async function moveObject(from: string, to: string, contentType: string): Promise<void> {
  await client().send(
    new CopyObjectCommand({
      Bucket: env.S3_BUCKET,
      CopySource: `${env.S3_BUCKET}/${from.split('/').map(encodeURIComponent).join('/')}`,
      Key: to,
      ContentType: contentType,
      CacheControl: IMMUTABLE_CACHE,
      MetadataDirective: 'REPLACE',
    }),
  );
  await deleteObject(from);
}

export async function deleteObject(key: string): Promise<void> {
  await client().send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}

/** Supprime tous les objets sous un préfixe (par lots de 1 000). Renvoie le nombre supprimé. */
export async function deletePrefix(prefix: string): Promise<number> {
  if (!prefix.startsWith('media/') && !prefix.startsWith('uploads/')) {
    throw new Error(`Préfixe de suppression refusé : ${prefix}`);
  }
  let deleted = 0;
  let token: string | undefined;
  do {
    const page = await client().send(
      new ListObjectsV2Command({ Bucket: env.S3_BUCKET, Prefix: prefix, ContinuationToken: token }),
    );
    const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []));
    if (keys.length) {
      await client().send(new DeleteObjectsCommand({ Bucket: env.S3_BUCKET, Delete: { Objects: keys, Quiet: true } }));
      deleted += keys.length;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return deleted;
}

export type ObjectStream = {
  status: 200 | 206 | 304;
  body: ReadableStream | null;
  headers: Record<string, string>;
};

/**
 * Lecture en flux pour la route `/media/*` (sans CloudFront) : requêtes partielles (`Range`, vidéos)
 * et revalidation (`If-None-Match`) transmises à S3. `null` si l'objet n'existe pas.
 */
export async function getObjectStream(key: string, opts: { range?: string | null; ifNoneMatch?: string | null }): Promise<ObjectStream | null> {
  try {
    const res = await client().send(
      new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Range: opts.range ?? undefined, IfNoneMatch: opts.ifNoneMatch ?? undefined }),
    );
    const headers: Record<string, string> = { 'accept-ranges': 'bytes' };
    if (res.ContentType) headers['content-type'] = res.ContentType;
    if (res.ContentLength !== undefined) headers['content-length'] = String(res.ContentLength);
    if (res.ContentRange) headers['content-range'] = res.ContentRange;
    if (res.ETag) headers.etag = res.ETag;
    if (res.LastModified) headers['last-modified'] = res.LastModified.toUTCString();
    return { status: res.ContentRange ? 206 : 200, body: res.Body?.transformToWebStream() ?? null, headers };
  } catch (error) {
    const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
    if (e.$metadata?.httpStatusCode === 304) return { status: 304, body: null, headers: {} };
    if (e.name === 'NoSuchKey' || e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) return null;
    throw error;
  }
}
