import { describe, expect, it } from 'vitest';
import { historyCopy } from './copy';
import {
  auditTarget,
  auditTone,
  diffSnapshots,
  fieldPathLabel,
  formatValue,
  historyHref,
  metaVersion,
  periodRange,
  typesFromAudit,
  typesFromDiff,
  wordDiff,
} from './rules';
import { auditActions, parseHistoryFilters, restoreSchema } from './schema';

const snap = (over: Record<string, unknown> = {}) => ({
  generatedAt: '2027-01-14T09:31:00.000Z',
  sections: [
    { id: 's1', kind: 'HERO', position: 0, visible: true, animationsEnabled: true, data: { title: 'Des outils modernes', mediaId: 'm1' }, animations: [] },
    { id: 's2', kind: 'CHAPTER', position: 1, visible: true, animationsEnabled: true, data: { title: 'Vision', paragraph: 'Chaque PME mérite' }, animations: [] },
  ],
  products: [{ id: 'p1', position: 0, data: { name: 'Afrinex Stock', mediaId: 'm2' } }],
  projects: [],
  partners: [{ id: 'pa1', position: 0, name: 'Fonds PME 237', url: null, logoId: 'l1' }],
  reasons: [],
  theme: { id: 't1', name: 'Saison sèche', tokens: { accent: 'ambre' } },
  settings: { contactEmail: 'contact@afrinex.cm', phone: '+237', whatsapp: null, address: 'Douala', seo: {} },
  ...over,
});

describe('historique — filtres d’URL', () => {
  it('lit les filtres et retombe sur les valeurs par défaut (US-230 CA3, US-233 CA3)', () => {
    const f = parseHistoryFilters({ onglet: 'journal', utilisateur: 'u_1', action: 'PUBLISH', du: '2027-01-01', au: 'hier', page: '3' });
    expect(f.tab).toBe('journal');
    expect(f.audit).toEqual({ user: 'u_1', action: 'PUBLISH', from: '2027-01-01', to: undefined, page: 3 });

    const d = parseHistoryFilters({ onglet: 'x', type: 'inconnu', auteur: '', version: 'abc', page: '-2', action: 'DROP' });
    expect(d.tab).toBe('versions');
    expect(d.versions).toEqual({ type: undefined, author: undefined, page: 1, selected: undefined });
    expect(d.audit.action).toBeUndefined();
    expect(parseHistoryFilters({ type: 'produits', auteur: 'systeme', version: '47' }).versions).toMatchObject({ type: 'produits', author: 'systeme', selected: 47 });
  });

  it('construit l’URL de l’onglet actif uniquement', () => {
    const f = parseHistoryFilters({ type: 'theme', auteur: 'u1', version: '12', page: '2' });
    expect(historyHref(f)).toBe('/cms/historique?type=theme&auteur=u1&page=2&version=12');
    expect(historyHref(f, { versions: { selected: 9 } })).toBe('/cms/historique?type=theme&auteur=u1&page=2&version=9');
    expect(historyHref(f, { tab: 'journal' })).toBe('/cms/historique?onglet=journal');
    const j = parseHistoryFilters({ onglet: 'journal', action: 'RESTORE', du: '2027-01-01' });
    expect(historyHref(j, { audit: { page: 2 } })).toBe('/cms/historique?onglet=journal&action=RESTORE&du=2027-01-01&page=2');
    expect(historyHref(j, { tab: 'versions' })).toBe('/cms/historique');
  });

  it('valide l’entrée de restauration', () => {
    expect(restoreSchema.parse({ versionId: '47' })).toEqual({ versionId: 47 });
    expect(restoreSchema.safeParse({ versionId: 0 }).success).toBe(false);
    expect(restoreSchema.safeParse({ versionId: 'v47' }).success).toBe(false);
  });

  it('période en jours de Douala, bornes incluses et remises dans l’ordre', () => {
    expect(periodRange('2027-01-14', '2027-01-14')).toEqual({ gte: new Date('2027-01-13T23:00:00Z'), lt: new Date('2027-01-14T23:00:00Z') });
    expect(periodRange('2027-01-20', '2027-01-10')).toEqual({ gte: new Date('2027-01-09T23:00:00Z'), lt: new Date('2027-01-20T23:00:00Z') });
    expect(periodRange(undefined, undefined)).toEqual({});
    expect(periodRange('2027-02-31')).toEqual({});
  });
});

describe('historique — types de contenu d’une version', () => {
  it('déduit les types du journal, « Order » compris', () => {
    expect(typesFromAudit([{ entityType: 'Theme', entityId: 't1' }, { entityType: 'Section', entityId: 's1' }, { entityType: 'Order', entityId: 'Product' }, { entityType: 'Version', entityId: '3' }])).toEqual([
      'sections',
      'produits',
      'theme',
    ]);
  });

  it('déduit les types d’une comparaison (restaurations)', () => {
    const b = snap();
    const a = snap({ partners: [], theme: { id: 't1', name: 'Saison des pluies', tokens: { accent: 'ambre' } } });
    expect(typesFromDiff(diffSnapshots(b, a))).toEqual(['partenaires', 'theme']);
  });

  it('lit `meta.version`', () => {
    expect(metaVersion({ version: 48 })).toBe(48);
    expect(metaVersion({ version: '48' })).toBeNull();
    expect(metaVersion(null)).toBeNull();
  });
});

describe('historique — comparaison d’instantanés (US-231)', () => {
  it('aucune différence entre deux instantanés égaux (la date de génération est ignorée)', () => {
    expect(diffSnapshots(snap(), { ...snap(), generatedAt: '2030-01-01T00:00:00Z' })).toEqual({ changes: [], mediaIds: [] });
  });

  it('détecte ajouts, retraits et champs modifiés avec leurs valeurs avant / après', () => {
    const before = snap();
    const after = snap({
      sections: [before.sections[0], { ...before.sections[1], data: { title: 'Vision', paragraph: 'Chaque PME mérite les mêmes outils' } }],
      products: [...before.products, { id: 'p2', position: 1, data: { name: 'Afrinex Facture' } }],
      partners: [],
    });
    const { changes } = diffSnapshots(before, after);
    expect(changes.map((c) => [c.collection, c.id, c.kind])).toEqual([
      ['sections', 's2', 'changed'],
      ['products', 'p2', 'added'],
      ['partners', 'pa1', 'removed'],
    ]);
    expect(changes[0].fields).toEqual([{ path: 'data.paragraph', label: 'Paragraphe', before: 'Chaque PME mérite', after: 'Chaque PME mérite les mêmes outils' }]);
    expect(changes[0].label).toBe('Section « Vision »');
    expect(changes[1].fields).toContainEqual({ path: 'data.name', label: 'Nom', before: undefined, after: 'Afrinex Facture' });
    expect(changes[2].label).toBe('Partenaire « Fonds PME 237 »');
  });

  it('isole les médias modifiés pour les vignettes avant / après (CA3)', () => {
    const before = snap();
    const after = snap({ sections: [{ ...before.sections[0], data: { ...before.sections[0].data, mediaId: 'm9' } }, before.sections[1]] });
    const diff = diffSnapshots(before, after);
    expect(diff.changes).toHaveLength(1);
    expect(diff.changes[0].fields).toEqual([]);
    expect(diff.changes[0].media).toEqual([{ path: 'data.mediaId', label: 'Visuel', before: ['m1'], after: ['m9'] }]);
    expect(diff.mediaIds).toEqual(['m1', 'm9']);
  });

  it('compare les listes de médias et les médias d’un élément retiré', () => {
    const before = snap({ projects: [{ id: 'pr1', position: 0, data: { title: 'Port', mediaIds: ['a', 'b'] }, previewMode: 'FALLBACK', fallbackMediaId: 'f1' }] });
    const after = snap({ projects: [] });
    const [change] = diffSnapshots(before, after).changes;
    expect(change.kind).toBe('removed');
    expect(change.media).toEqual([
      { path: 'data.mediaIds', label: 'Images', before: ['a', 'b'], after: [] },
      { path: 'fallbackMediaId', label: 'Aperçu de secours', before: ['f1'], after: [] },
    ]);
  });

  it('compare le thème et les réglages comme des éléments uniques', () => {
    const after = snap({ theme: null, settings: { ...snap().settings, phone: '+237 6' } });
    const changes = diffSnapshots(snap(), after).changes;
    expect(changes.map((c) => [c.collection, c.kind])).toEqual([
      ['theme', 'removed'],
      ['settings', 'changed'],
    ]);
    expect(changes[1].fields).toEqual([{ path: 'phone', label: 'Téléphone', before: '+237', after: '+237 6' }]);
  });

  it('reste générique : toute nouvelle liste `{ id }` (scènes 3D) est comparée', () => {
    const before = { ...snap(), scenes: [{ id: 'sc1', lighting: 'DAWN', modelMediaId: 'g1' }] };
    const after = { ...snap(), scenes: [{ id: 'sc1', lighting: 'DUSK', modelMediaId: 'g2' }] };
    const [change] = diffSnapshots(before, after).changes;
    expect(change).toMatchObject({ collection: 'scenes', id: 'sc1', kind: 'changed', label: 'Scène 3D' });
    expect(change.fields).toEqual([{ path: 'lighting', label: 'Éclairage', before: 'DAWN', after: 'DUSK' }]);
    expect(change.media[0]).toMatchObject({ before: ['g1'], after: ['g2'] });
  });

  it('ignore les réordonnancements de clés et détaille les éléments imbriqués', () => {
    const before = snap({ reasons: [], products: [{ id: 'p1', position: 0, data: { name: 'A', items: [{ title: 'x', text: 'y' }] } }] });
    const after = snap({ reasons: [], products: [{ id: 'p1', position: 0, data: { items: [{ text: 'y', title: 'z' }], name: 'A' } }] });
    const [change] = diffSnapshots(before, after).changes;
    expect(change.fields).toEqual([{ path: 'data.items.0.title', label: 'Éléments n°1 · Titre', before: 'x', after: 'z' }]);
  });

  it('libellés de champs et valeurs affichables', () => {
    expect(fieldPathLabel('data.ctaPrimary.label')).toBe('Bouton principal · Libellé');
    expect(fieldPathLabel('animations.0.preset')).toBe('Animations n°1 · Préréglage');
    expect(formatValue(true)).toBe('Oui');
    expect(formatValue(null)).toBe('—');
    expect(formatValue({ a: 1 })).toBe('{"a":1}');
  });

  it('différence mot à mot : ajouts et suppressions', () => {
    const segs = wordDiff('les entreprises de l’étranger', 'les entreprises de Lagos, Paris ou Nairobi')!;
    expect(segs.filter((s) => s.type === 'removed').map((s) => s.text.trim())).toEqual(['l’étranger']);
    expect(segs.filter((s) => s.type === 'added').map((s) => s.text).join('')).toBe('Lagos, Paris ou Nairobi');
    expect(segs.filter((s) => s.type !== 'added').map((s) => s.text).join('')).toBe('les entreprises de l’étranger');
    expect(wordDiff('a '.repeat(400), 'b '.repeat(400))).toBeNull();
  });
});

describe('historique — journal (US-233)', () => {
  it('libellé français pour chaque action', () => {
    for (const a of auditActions) expect(historyCopy.actions[a]).toBeTruthy();
    expect(auditActions).toContain('REQUEST_STATUS');
  });

  it('couleur sémantique des actions', () => {
    expect(auditTone('PUBLISH')).toBe('success');
    expect(auditTone('SCHEDULE')).toBe('warning');
    expect(auditTone('MEDIA_DELETE')).toBe('danger');
    expect(auditTone('USER_ROLE')).toBe('info');
    expect(auditTone('LOGIN')).toBe('info');
    expect(auditTone('DRAFT')).toBe('neutral');
  });

  it('décrit l’élément concerné (CA1)', () => {
    expect(auditTarget({ action: 'RESTORE', entityType: 'Version', entityId: '47', meta: { version: 49 } })).toBe('Version v47 → v49');
    expect(auditTarget({ action: 'PUBLISH', entityType: 'Section', entityId: 's2', meta: { version: 48 } }, { 'Section:s2': 'Vision' })).toBe('Section « Vision » · v48');
    expect(auditTarget({ action: 'REORDER', entityType: 'Order', entityId: 'Product', meta: { version: 3 } })).toBe('Ordre · Produits');
    expect(auditTarget({ action: 'REQUEST_STATUS', entityType: 'ContactRequest', entityId: 'r1', meta: { from: 'NEW', to: 'HANDLED' } }, { 'ContactRequest:r1': 'Awa' })).toBe(
      'Demande « Awa » · Nouveau → Traité',
    );
    expect(auditTarget({ action: 'USER_ROLE', entityType: 'User', entityId: 'u1', meta: { from: 'EDITOR', to: 'ADMIN' } }, { 'User:u1': 'Clarisse Njoya' })).toBe(
      'Compte « Clarisse Njoya » · Éditeur → Administrateur',
    );
    expect(auditTarget({ action: 'USER_INVITE', entityType: 'Invitation', entityId: 'i1', meta: { email: 'c@afrinex.cm', role: 'EDITOR' } })).toBe('Invitation « c@afrinex.cm » · Éditeur');
    expect(auditTarget({ action: 'MEDIA_DELETE', entityType: 'Media', entityId: 'abcdefghijkl', meta: { name: 'hero.jpg' } })).toBe('Média « hero.jpg »');
    expect(auditTarget({ action: 'LOGIN', entityType: 'User', entityId: 'abcdefghijkl', meta: null })).toBe('Compte abcdefgh');
    expect(auditTarget({ action: 'SCHEDULE', entityType: 'Theme', entityId: 't1', meta: { publishAt: '2027-01-25T07:00:00.000Z' } }, { 'Theme:t1': 'Saison sèche' })).toBe(
      'Thème « Saison sèche » · 25/01/2027 à 08:00',
    );
  });
});
