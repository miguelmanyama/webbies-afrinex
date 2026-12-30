import { describe, expect, it } from 'vitest';
import { safeNext } from './safe-next';

describe('safeNext', () => {
  it.each([
    ['/cms/produits', '/cms/produits'],
    ['/cms', '/cms'],
    ['/cms/demandes?tab=new', '/cms/demandes?tab=new'],
    [['/cms/theme', '/x'], '/cms/theme'],
  ])('accepte %s', (input, expected) => expect(safeNext(input)).toBe(expected));

  it.each([undefined, null, '', 'https://evil.example/cms', '//evil.example/cms', '/\\evil.example', '/cmsx', '/', '/api/auth', '/cms/connexion?next=/cms', 'cms/produits', '/cms/../api'])(
    'refuse %s',
    (input) => expect(safeNext(input as string)).toBe('/cms'),
  );
});
