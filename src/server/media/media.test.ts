// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { detectMime, inspectFile, parseGlb, parseMp4, parseWebmDurationMs } from './inspect';
import { collectMediaRefs } from './usage';

const bytes = (...parts: Array<number[] | string>) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...Buffer.from(p, 'latin1')] : p)));
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const box = (type: string, ...body: number[][]) => {
  const content = body.flat();
  return [...u32(8 + content.length), ...Buffer.from(type, 'latin1'), ...content];
};

/** MP4 minimal : ftyp + moov(mvhd v0, trak/mdia/minf/stbl/stsd avec une entrée `codec`). */
function mp4(durationSec: number, codec = 'avc1') {
  const mvhd = box('mvhd', [0, 0, 0, 0], u32(0), u32(0), u32(1000), u32(durationSec * 1000), new Array(80).fill(0));
  const stsd = box('stsd', [0, 0, 0, 0], u32(1), u32(16), [...Buffer.from(codec, 'latin1')], new Array(8).fill(0));
  const trak = box('trak', box('mdia', box('minf', box('stbl', stsd))));
  return new Uint8Array([...box('ftyp', [...Buffer.from('isom', 'latin1')], u32(0)), ...box('moov', mvhd, trak)]);
}

function glb(json: object, opts: { version?: number; truncate?: boolean } = {}) {
  let text = JSON.stringify(json);
  while (text.length % 4) text += ' ';
  const total = 12 + 8 + text.length;
  const buf = Buffer.alloc(total);
  buf.write('glTF', 0, 'latin1');
  buf.writeUInt32LE(opts.version ?? 2, 4);
  buf.writeUInt32LE(opts.truncate ? total + 10 : total, 8);
  buf.writeUInt32LE(text.length, 12);
  buf.write('JSON', 16, 'latin1');
  buf.write(text, 20, 'utf8');
  return new Uint8Array(buf);
}

describe('detectMime', () => {
  it('reconnaît les formats par leurs octets', () => {
    expect(detectMime(bytes([0xff, 0xd8, 0xff, 0xe0], new Array(10).fill(0)))).toBe('image/jpeg');
    expect(detectMime(bytes([0x89], 'PNG\r\n\x1a\n', [0, 0, 0, 0]))).toBe('image/png');
    expect(detectMime(bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 '))).toBe('image/webp');
    expect(detectMime(bytes([0, 0, 0, 0x1c], 'ftypavif', [0, 0, 0, 0]))).toBe('image/avif');
    expect(detectMime(mp4(5))).toBe('video/mp4');
    expect(detectMime(bytes([0x1a, 0x45, 0xdf, 0xa3], new Array(10).fill(0)))).toBe('video/webm');
    expect(detectMime(bytes('<?xml version="1.0"?>\n<svg xmlns="x"></svg>'))).toBe('image/svg+xml');
    expect(detectMime(bytes('PK\x03\x04', new Array(10).fill(0)))).toBe('application/zip');
    expect(detectMime(bytes('MZ\x90\x00 exécutable déguisé'))).toBeNull();
  });
});

describe('vidéo', () => {
  it('lit la durée et le codec H.264 d’un MP4', () => {
    expect(parseMp4(mp4(12))).toEqual({ durationMs: 12_000, videoCodec: 'h264' });
    expect(parseMp4(mp4(12, 'hvc1')).videoCodec).toBe('other');
  });

  it('lit la durée d’un WebM', () => {
    const dur = Buffer.alloc(8);
    dur.writeDoubleBE(7500);
    const webm = bytes([0x1a, 0x45, 0xdf, 0xa3], [0x2a, 0xd7, 0xb1, 0x83, 0x0f, 0x42, 0x40], [0x44, 0x89, 0x88], [...dur]);
    expect(parseWebmDurationMs(webm)).toBe(7500);
  });

  it('refuse une vidéo trop longue ou non H.264 (US-122)', () => {
    expect(inspectFile(mp4(20), 'VIDEO_DESKTOP')).toMatchObject({ mime: 'video/mp4', durationMs: 20_000 });
    expect(() => inspectFile(mp4(31), 'VIDEO_DESKTOP')).toThrow(/trop longue/);
    expect(() => inspectFile(mp4(11), 'PROJECT_FALLBACK_VIDEO')).toThrow(/trop longue/);
    expect(() => inspectFile(mp4(5, 'hvc1'), 'VIDEO_DESKTOP')).toThrow(/H\.264/);
  });
});

describe('GLB (US-126, US-215)', () => {
  const model = {
    asset: { version: '2.0' },
    meshes: [{ primitives: [{ indices: 0, attributes: { POSITION: 1 } }, { attributes: { POSITION: 2 } }] }],
    accessors: [{ count: 300 }, { count: 120 }, { count: 90 }],
    images: [{}, {}],
  };

  it('compte triangles et textures', () => expect(parseGlb(glb(model))).toEqual({ triangles: 130, textures: 2 }));
  it('refuse une version 1 ou un fichier tronqué', () => {
    expect(() => parseGlb(glb(model, { version: 1 }))).toThrow();
    expect(() => parseGlb(glb(model, { truncate: true }))).toThrow(/tronqué/);
  });
  it('remplit meta à l’inspection', () => expect(inspectFile(glb(model), 'MODEL3D').meta).toEqual({ triangles: 130, textures: 2 }));
});

describe('inspectFile', () => {
  it('refuse un format non prévu pour le type, quel que soit le type déclaré', () => {
    expect(() => inspectFile(mp4(3), 'IMAGE')).toThrow(/Format/);
    expect(() => inspectFile(bytes('<svg></svg>'), 'IMAGE')).toThrow(/Format/);
  });
  it('refuse un fichier trop lourd', () => {
    const big = new Uint8Array(201 * 1024);
    big.set(Buffer.from('<svg xmlns="x">'));
    expect(() => inspectFile(big, 'ICON')).toThrow(/trop lourd/);
  });
});

describe('collectMediaRefs', () => {
  it('trouve les identifiants de médias à toute profondeur', () => {
    const refs = collectMediaRefs({
      title: 'x',
      posterMediaId: 'm1',
      videoMediaId: null,
      items: [{ mediaId: 'm2' }, { mediaId: '' }],
      gallery: { mediaIds: ['m3', 'm4'] },
      logoId: 'm5',
      productId: 'pas-un-media',
    });
    expect(refs).toEqual([
      { field: 'posterMediaId', mediaId: 'm1' },
      { field: 'items.0.mediaId', mediaId: 'm2' },
      { field: 'gallery.mediaIds.0', mediaId: 'm3' },
      { field: 'gallery.mediaIds.1', mediaId: 'm4' },
      { field: 'logoId', mediaId: 'm5' },
    ]);
  });
});
