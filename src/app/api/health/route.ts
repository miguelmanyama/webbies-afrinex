import { connection, NextResponse } from 'next/server';
import { db } from '@/server/db';

/**
 * Sonde de santé (Amplify, supervision) : `GET /api/health`.
 * `connection()` empêche le prérendu au build (Cache Components) : la base est interrogée à chaque appel.
 * Réponse volontairement minimale — aucune version, aucun détail d'erreur, rien de mis en cache.
 */
const DB_TIMEOUT_MS = 2000;

export async function GET() {
  await connection();
  const started = Date.now();
  let database: 'ok' | 'error' = 'ok';
  try {
    await Promise.race([
      db.$queryRaw`SELECT 1`,
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), DB_TIMEOUT_MS)),
    ]);
  } catch {
    database = 'error';
  }
  const ok = database === 'ok';
  return NextResponse.json(
    { status: ok ? 'ok' : 'degraded', database, latencyMs: Date.now() - started },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
