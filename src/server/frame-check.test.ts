// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { checkFrame, framingAllowed, isBlockedAddress, validateTarget, type Requester, type Resolver } from './frame-check';

const site = 'https://afrinex.cm';
const publicIp: Resolver = async () => [{ address: '93.184.216.34', family: 4 }];
const respond =
  (status: number, headers: Record<string, string> = {}): Requester =>
  async () => ({ status, headers });

describe('isBlockedAddress', () => {
  it.each(['10.0.0.1', '127.0.0.1', '169.254.169.254', '172.16.5.4', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00:ec2::254', '::ffff:10.0.0.1', 'pas-une-ip'])(
    'refuse %s',
    (ip) => expect(isBlockedAddress(ip)).toBe(true),
  );
  it.each(['93.184.216.34', '8.8.8.8', '2606:4700:4700::1111'])('accepte %s', (ip) => expect(isBlockedAddress(ip)).toBe(false));
});

describe('validateTarget', () => {
  it('accepte une URL https publique', () => expect(validateTarget('https://client.cm/page')?.hostname).toBe('client.cm'));
  it.each(['http://client.cm', 'https://user:pass@client.cm', 'https://client.cm:8443', 'https://localhost', 'ftp://x', 'pas une url', 'https://metadata.google.internal'])(
    'refuse %s',
    (url) => expect(validateTarget(url)).toBeNull(),
  );
});

describe('framingAllowed', () => {
  it('autorise en l’absence d’en-têtes', () => expect(framingAllowed({}, site)).toBe(true));
  it('refuse X-Frame-Options DENY et SAMEORIGIN', () => {
    expect(framingAllowed({ 'x-frame-options': 'DENY' }, site)).toBe(false);
    expect(framingAllowed({ 'x-frame-options': 'sameorigin' }, site)).toBe(false);
  });
  it("frame-ancestors prime sur X-Frame-Options", () => {
    expect(framingAllowed({ 'x-frame-options': 'DENY', 'content-security-policy': 'frame-ancestors *' }, site)).toBe(true);
  });
  it('lit frame-ancestors', () => {
    const csp = (v: string) => ({ 'content-security-policy': `default-src 'self'; frame-ancestors ${v}` });
    expect(framingAllowed(csp("'none'"), site)).toBe(false);
    expect(framingAllowed(csp("'self'"), site)).toBe(false);
    expect(framingAllowed(csp('https:'), site)).toBe(true);
    expect(framingAllowed(csp("'self' https://afrinex.cm"), site)).toBe(true);
    expect(framingAllowed(csp('*.afrinex.cm'), 'https://www.afrinex.cm')).toBe(true);
    expect(framingAllowed(csp('https://autre.cm'), site)).toBe(false);
  });
  it('exige que toutes les politiques autorisent', () => {
    expect(framingAllowed({ 'content-security-policy': ['frame-ancestors *', "frame-ancestors 'none'"] }, site)).toBe(false);
  });
});

describe('checkFrame', () => {
  it('LIVE quand le site accepte l’iframe', async () => {
    const res = await checkFrame('https://client.cm', { siteOrigin: site, resolver: publicIp, requester: respond(200) });
    expect(res).toEqual({ mode: 'LIVE', finalUrl: 'https://client.cm/' });
  });

  it('FALLBACK quand le site refuse', async () => {
    const res = await checkFrame('https://client.cm', { siteOrigin: site, resolver: publicIp, requester: respond(200, { 'x-frame-options': 'DENY' }) });
    expect(res).toMatchObject({ mode: 'FALLBACK', reason: 'FRAME_REFUSED' });
  });

  it('refuse une URL http sans rien contacter', async () => {
    const requester = vi.fn(respond(200));
    const res = await checkFrame('http://client.cm', { siteOrigin: site, resolver: publicIp, requester });
    expect(res).toMatchObject({ reason: 'INVALID_URL' });
    expect(requester).not.toHaveBeenCalled();
  });

  it('refuse un nom qui résout vers une IP privée (SSRF)', async () => {
    const requester = vi.fn(respond(200));
    const res = await checkFrame('https://interne.client.cm', {
      siteOrigin: site,
      resolver: async () => [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.5', family: 4 }],
      requester,
    });
    expect(res).toMatchObject({ reason: 'BLOCKED_ADDRESS' });
    expect(requester).not.toHaveBeenCalled();
  });

  it('refuse une IP littérale de métadonnées cloud', async () => {
    const res = await checkFrame('https://169.254.169.254/latest', { siteOrigin: site, resolver: publicIp, requester: respond(200) });
    expect(res).toMatchObject({ reason: 'BLOCKED_ADDRESS' });
  });

  it('connecte sur l’adresse validée (épinglage)', async () => {
    const requester = vi.fn(respond(200));
    await checkFrame('https://client.cm', { siteOrigin: site, resolver: publicIp, requester });
    expect(requester.mock.calls[0][1]).toBe('93.184.216.34');
  });

  it('suit une redirection en revalidant la cible', async () => {
    const calls: string[] = [];
    const requester: Requester = async (url) => {
      calls.push(url.hostname);
      return url.hostname === 'client.cm' ? { status: 301, headers: { location: 'https://www.client.cm/' } } : { status: 200, headers: {} };
    };
    const res = await checkFrame('https://client.cm', { siteOrigin: site, resolver: publicIp, requester });
    expect(res).toEqual({ mode: 'LIVE', finalUrl: 'https://www.client.cm/' });
    expect(calls).toEqual(['client.cm', 'www.client.cm']);
  });

  it('refuse une redirection vers http ou une IP privée', async () => {
    const toHttp = await checkFrame('https://client.cm', {
      siteOrigin: site,
      resolver: publicIp,
      requester: respond(302, { location: 'http://client.cm/' }),
    });
    expect(toHttp).toMatchObject({ reason: 'INVALID_URL' });

    const toPrivate = await checkFrame('https://client.cm', {
      siteOrigin: site,
      resolver: async (h) => [{ address: h === 'client.cm' ? '93.184.216.34' : '192.168.0.1', family: 4 }],
      requester: respond(302, { location: 'https://routeur.client.cm/' }),
    });
    expect(toPrivate).toMatchObject({ reason: 'BLOCKED_ADDRESS' });
  });

  it('signale les erreurs HTTP et le délai dépassé', async () => {
    expect(await checkFrame('https://client.cm', { siteOrigin: site, resolver: publicIp, requester: respond(503) })).toMatchObject({
      reason: 'HTTP_ERROR',
    });
    const slow: Requester = (_u, _a, _f, signal) =>
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(Object.assign(new Error('t'), { name: 'TimeoutError' }))));
    expect(await checkFrame('https://client.cm', { siteOrigin: site, resolver: publicIp, requester: slow, timeoutMs: 20 })).toMatchObject({
      reason: 'TIMEOUT',
    });
  });
});
