// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isValidCronSecret } from '@/server/cron-auth';

/**
 * Tâche planifiée (US-240, US-241) : la base et la publication sont simulées ;
 * on vérifie l'isolement des échecs, l'idempotence et la détection des changements.
 */
const mocks = vi.hoisted(() => ({
  sectionFindMany: vi.fn(),
  themeFindMany: vi.fn(),
  campaignCount: vi.fn(),
  publishEntities: vi.fn(),
  unpublishSection: vi.fn(),
}));

vi.mock('@/server/db', () => ({
  db: {
    section: { findMany: mocks.sectionFindMany },
    theme: { findMany: mocks.themeFindMany },
    campaign: { count: mocks.campaignCount },
  },
}));
vi.mock('./publish', () => ({ publishEntities: mocks.publishEntities, unpublishSection: mocks.unpublishSection }));

const { runScheduler, CAMPAIGN_WINDOW_MS } = await import('./scheduler');

const now = new Date('2027-01-18T07:00:00Z');
const version = { versionId: 1, published: [], pageBytes: 0, overBudget: false, heaviest: null };

/** `findMany` des sections : 1er appel = publications échues, 2e = retraits échus. */
function sections(due: string[], expired: string[]) {
  mocks.sectionFindMany.mockImplementation(async (args: { where: Record<string, unknown> }) =>
    ('publishAt' in args.where ? due : expired).map((id) => ({ id })),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  sections([], []);
  mocks.themeFindMany.mockResolvedValue([]);
  mocks.campaignCount.mockResolvedValue(0);
  mocks.publishEntities.mockResolvedValue(version);
  mocks.unpublishSection.mockResolvedValue(version);
});

describe('runScheduler', () => {
  it('ne signale aucun changement quand rien n’est échu', async () => {
    const report = await runScheduler(now);
    expect(report).toMatchObject({ published: [], unpublished: [], themes: [], campaignsChanged: 0, errors: [], changed: false });
    expect(mocks.publishEntities).not.toHaveBeenCalled();
  });

  it('publie les sections échues au nom du Système, une par transaction (US-240 CA1, CA2)', async () => {
    sections(['s1', 's2'], []);
    const report = await runScheduler(now);
    expect(report.published).toEqual(['s1', 's2']);
    expect(report.changed).toBe(true);
    expect(mocks.publishEntities).toHaveBeenCalledTimes(2);
    expect(mocks.publishEntities).toHaveBeenCalledWith([{ type: 'Section', id: 's1' }], expect.objectContaining({ userId: null, onlyIfScheduledBefore: now }));
  });

  it('retire les sections dont la date de retrait est passée', async () => {
    sections([], ['s3']);
    const report = await runScheduler(now);
    expect(report.unpublished).toEqual(['s3']);
    expect(mocks.unpublishSection).toHaveBeenCalledWith('s3', expect.objectContaining({ userId: null, onlyIfExpiredBefore: now }));
  });

  it('active le thème programmé', async () => {
    mocks.themeFindMany.mockResolvedValue([{ id: 't1' }]);
    const report = await runScheduler(now);
    expect(report.themes).toEqual(['t1']);
    expect(mocks.publishEntities).toHaveBeenCalledWith([{ type: 'Theme', id: 't1' }], expect.objectContaining({ userId: null }));
  });

  it('un échec n’empêche pas les autres éléments et est journalisé (US-240 CA4)', async () => {
    sections(['bad', 'good'], []);
    mocks.publishEntities.mockImplementation(async ([t]: Array<{ id: string }>) => {
      if (t.id === 'bad') throw new Error('contenu invalide');
      return version;
    });
    const report = await runScheduler(now);
    expect(report.published).toEqual(['good']);
    expect(report.errors).toEqual([{ entity: 'Section', id: 'bad', message: 'contenu invalide' }]);
    expect(report.changed).toBe(true);
  });

  it('est idempotent : un élément déjà traité par un tick concurrent est ignoré', async () => {
    sections(['s1'], []);
    mocks.publishEntities.mockResolvedValue(null); // verrou déjà pris
    const report = await runScheduler(now);
    expect(report.published).toEqual([]);
    expect(report.changed).toBe(false);
  });

  it('invalide le site au début ou à la fin récente d’une campagne (US-241)', async () => {
    mocks.campaignCount.mockResolvedValue(1);
    const report = await runScheduler(now);
    expect(report.changed).toBe(true);
    const where = mocks.campaignCount.mock.calls[0][0].where;
    const since = new Date(now.getTime() - CAMPAIGN_WINDOW_MS);
    expect(where).toEqual({ enabled: true, OR: [{ startsAt: { gt: since, lte: now } }, { endsAt: { gt: since, lte: now } }] });
  });
});

describe('isValidCronSecret (US-240 CA3)', () => {
  const secret = 'a'.repeat(40);
  it('accepte le secret exact', () => expect(isValidCronSecret(secret, secret)).toBe(true));
  it('refuse un secret absent, vide ou différent', () => {
    expect(isValidCronSecret(null, secret)).toBe(false);
    expect(isValidCronSecret('', secret)).toBe(false);
    expect(isValidCronSecret('a'.repeat(39), secret)).toBe(false);
    expect(isValidCronSecret(`${secret}b`, secret)).toBe(false);
  });
});
