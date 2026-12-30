import 'server-only';
import { lookup as dnsLookup } from 'node:dns/promises';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIP } from 'node:net';

/**
 * Teste si l'URL d'un projet accepte d'être affichée dans une iframe (US-111, R15).
 * Protection SSRF (A10) : HTTPS uniquement, port 443, pas d'identifiants dans l'URL,
 * adresses privées / locales / métadonnées cloud refusées, et connexion **épinglée** sur
 * l'IP vérifiée (pas de seconde résolution DNS exploitable par « DNS rebinding »).
 */
export type FrameCheckResult =
  | { mode: 'LIVE'; finalUrl: string }
  | { mode: 'FALLBACK'; reason: FrameRefusal; detail?: string };

export type FrameRefusal = 'INVALID_URL' | 'BLOCKED_ADDRESS' | 'FRAME_REFUSED' | 'HTTP_ERROR' | 'TIMEOUT' | 'NETWORK';

export const frameRefusalMessages: Record<FrameRefusal, string> = {
  INVALID_URL: 'Adresse invalide : seules les URL https:// publiques sont acceptées',
  BLOCKED_ADDRESS: 'Adresse refusée : ce site pointe vers un réseau privé',
  FRAME_REFUSED: "Ce site refuse l'affichage dans un aperçu",
  HTTP_ERROR: 'Le site a répondu par une erreur',
  TIMEOUT: 'Le site ne répond pas (délai de 4 s dépassé)',
  NETWORK: 'Le site est injoignable',
};

// ── Adresses interdites ─────────────────────────────────────────

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
] as const) blocked.addSubnet(net, prefix, 'ipv6');

export function isBlockedAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 0) return true;
  if (family === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
    if (mapped) return blocked.check(mapped[1], 'ipv4');
    return blocked.check(ip, 'ipv6');
  }
  return blocked.check(ip, 'ipv4');
}

export function validateTarget(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  if (url.port && url.port !== '443') return null;
  if (!url.hostname || url.hostname === 'localhost' || url.hostname.endsWith('.localhost') || url.hostname.endsWith('.internal')) {
    return null;
  }
  return url;
}

// ── Lecture des en-têtes ────────────────────────────────────────

type HeaderBag = Record<string, string | string[] | undefined>;
const headerValues = (h: HeaderBag, name: string): string[] => {
  const v = h[name.toLowerCase()];
  return v === undefined ? [] : Array.isArray(v) ? v : [v];
};

/**
 * `true` si les en-têtes autorisent l'affichage en iframe depuis `siteOrigin`.
 * CSP `frame-ancestors` prime sur `X-Frame-Options` (comme dans les navigateurs).
 */
export function framingAllowed(headers: HeaderBag, siteOrigin: string): boolean {
  const site = new URL(siteOrigin);
  const directives = headerValues(headers, 'content-security-policy')
    .flatMap((policy) => policy.split(';'))
    .map((d) => d.trim().split(/\s+/))
    .filter(([name]) => name?.toLowerCase() === 'frame-ancestors');

  if (directives.length) {
    // Plusieurs politiques : toutes doivent autoriser.
    return directives.every(([, ...sources]) =>
      sources.some((s) => {
        const src = s.toLowerCase();
        if (src === "'none'") return false;
        if (src === '*' || src === 'https:') return true;
        if (src === "'self'") return false; // « self » = le site du projet, pas Afrinex
        try {
          const pattern = src.includes('://') ? src : `https://${src}`;
          const host = new URL(pattern.replace('*.', 'wildcard.')).hostname;
          if (src.includes('*.')) return site.hostname.endsWith(host.replace(/^wildcard/, ''));
          return host === site.hostname;
        } catch {
          return false;
        }
      }),
    );
  }

  const xfo = headerValues(headers, 'x-frame-options').join(',').trim().toUpperCase();
  return !xfo; // DENY, SAMEORIGIN et ALLOW-FROM (obsolète) refusent tous un tiers
}

// ── Requête HTTPS épinglée ──────────────────────────────────────

export type PinnedResponse = { status: number; headers: HeaderBag };
export type Resolver = (hostname: string) => Promise<Array<{ address: string; family: number }>>;
export type Requester = (url: URL, address: string, family: number, signal: AbortSignal) => Promise<PinnedResponse>;

const defaultResolver: Resolver = (hostname) => dnsLookup(hostname, { all: true, verbatim: true });

const defaultRequester: Requester = (url, address, family, signal) =>
  new Promise((resolve, reject) => {
    const req = httpsRequest(
      url,
      {
        method: 'GET',
        signal,
        servername: url.hostname,
        headers: { 'user-agent': 'AfrinexFrameCheck/1.0', accept: 'text/html' },
        // Connexion forcée sur l'adresse déjà validée.
        // (Node appelle `lookup` avec `all: true` quand autoSelectFamily est actif.)
        lookup: ((_host: string, lookupOpts: { all?: boolean }, cb: (...args: unknown[]) => void) =>
          lookupOpts?.all ? cb(null, [{ address, family }]) : cb(null, address, family)) as never,
      },
      (res) => {
        resolve({ status: res.statusCode ?? 0, headers: res.headers });
        res.destroy(); // seuls les en-têtes nous intéressent
      },
    );
    req.on('error', reject);
    req.end();
  });

const MAX_REDIRECTS = 3;

export async function checkFrame(
  rawUrl: string,
  opts: { siteOrigin: string; timeoutMs?: number; resolver?: Resolver; requester?: Requester },
): Promise<FrameCheckResult> {
  const resolver = opts.resolver ?? defaultResolver;
  const requester = opts.requester ?? defaultRequester;
  const signal = AbortSignal.timeout(opts.timeoutMs ?? 4000);

  const first = validateTarget(rawUrl);
  if (!first) return { mode: 'FALLBACK', reason: 'INVALID_URL' };
  let url: URL = first;

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const literal = isIP(url.hostname.replace(/^\[|\]$/g, ''));
      const addresses = literal
        ? [{ address: url.hostname.replace(/^\[|\]$/g, ''), family: literal }]
        : await resolver(url.hostname);
      if (!addresses.length || addresses.some((a) => isBlockedAddress(a.address))) {
        return { mode: 'FALLBACK', reason: 'BLOCKED_ADDRESS' };
      }
      const { address, family } = addresses[0];
      const res = await requester(url, address, family, signal);

      if (res.status >= 300 && res.status < 400) {
        const location = headerValues(res.headers, 'location')[0];
        const next: URL | null = location ? validateTarget(new URL(location, url).toString()) : null;
        if (!next) return { mode: 'FALLBACK', reason: 'INVALID_URL', detail: 'Redirection vers une adresse non autorisée' };
        url = next;
        continue;
      }
      if (res.status >= 400) return { mode: 'FALLBACK', reason: 'HTTP_ERROR', detail: `HTTP ${res.status}` };
      return framingAllowed(res.headers, opts.siteOrigin)
        ? { mode: 'LIVE', finalUrl: url.toString() }
        : { mode: 'FALLBACK', reason: 'FRAME_REFUSED' };
    }
    return { mode: 'FALLBACK', reason: 'HTTP_ERROR', detail: 'Trop de redirections' };
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name === 'TimeoutError' || name === 'AbortError' || signal.aborted) return { mode: 'FALLBACK', reason: 'TIMEOUT' };
    return { mode: 'FALLBACK', reason: 'NETWORK', detail: error instanceof Error ? error.message : undefined };
  }
}
