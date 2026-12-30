// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { variantUrl, pickWidth } from '@/core/utils/image-loader';
import { isTmpUploadKey, mediaKey, mediaPrefix, tmpUploadKey } from './keys';

const id = 'clx1abcd2345efgh';
const date = new Date('2027-03-01T10:00:00Z');

describe('keys', () => {
  it('construit les clés temporaires et les reconnaît', () => {
    expect(tmpUploadKey(id)).toBe(`uploads/tmp/${id}`);
    expect(isTmpUploadKey(`uploads/tmp/${id}`)).toBe(true);
    expect(isTmpUploadKey(`uploads/tmp/../media/${id}`)).toBe(false);
    expect(isTmpUploadKey(`media/images/${id}`)).toBe(false);
  });

  it('range images et vidéos par année et par média', () => {
    expect(mediaPrefix('IMAGE', id, date)).toBe(`media/images/2027/${id}/`);
    expect(mediaKey('IMAGE', id, date, '1280w.webp')).toBe(`media/images/2027/${id}/1280w.webp`);
    expect(mediaKey('VIDEO', id, date, 'mobile.mp4')).toBe(`media/videos/2027/${id}/mobile.mp4`);
  });

  it('utilise un fichier unique pour icônes, animations et modèles', () => {
    expect(mediaKey('ICON', id, date)).toBe(`media/icons/${id}.svg`);
    expect(mediaKey('ANIMATION', id, date)).toBe(`media/animations/${id}.lottie`);
    expect(mediaPrefix('MODEL3D', id, date)).toBe(`media/models/${id}.glb`);
  });

  it('refuse les identifiants et variantes dangereux', () => {
    expect(() => tmpUploadKey('../etc')).toThrow();
    expect(() => mediaKey('IMAGE', 'a/b', date, 'x.webp')).toThrow();
    expect(() => mediaKey('IMAGE', id, date, '../original.png')).toThrow();
    expect(() => mediaKey('IMAGE', id, date)).toThrow();
  });
});

describe('image-loader', () => {
  const cdn = 'https://cdn.afrinex.cm';

  it('choisit la plus petite variante suffisante', () => {
    expect(pickWidth(300)).toBe(640);
    expect(pickWidth(641)).toBe(1280);
    expect(pickWidth(4000)).toBe(2560);
  });

  it("réécrit un original vers sa variante WebP sur le CDN (clé ou URL)", () => {
    const key = `media/images/2027/${id}/original.jpg`;
    expect(variantUrl(key, 1000, cdn)).toBe(`${cdn}/media/images/2027/${id}/1280w.webp`);
    expect(variantUrl(`${cdn}/${key}`, 500, `${cdn}/`)).toBe(`${cdn}/media/images/2027/${id}/640w.webp`);
  });

  it('laisse passer les fichiers locaux et les URLs inconnues', () => {
    expect(variantUrl('/brand/afrinex-logo-on-dark.png', 256, cdn)).toBe('/brand/afrinex-logo-on-dark.png?w=256');
    expect(variantUrl('https://exemple.cm/a.png', 256, cdn)).toBe('https://exemple.cm/a.png');
  });
});
