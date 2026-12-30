import 'server-only';
import { type UploadKind, uploadLimits, formatBytes } from '@/config/budgets';
import { ValidationError } from '@/core/errors';

/**
 * Contrôle d'un fichier déposé sur S3, d'après ses octets et non d'après le type déclaré
 * (architecture §3.2, étape 4 de l'upload). Les dimensions d'image sont lues par sharp
 * (process-image.ts) ; ici : MIME réel, poids, durée et codec vidéo, en-tête et statistiques GLB.
 */
export type DetectedMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/avif'
  | 'image/svg+xml'
  | 'video/mp4'
  | 'video/webm'
  | 'model/gltf-binary'
  | 'application/zip'
  | 'application/json';

export type InspectResult = {
  mime: DetectedMime;
  bytes: number;
  durationMs?: number;
  videoCodec?: 'h264' | 'other';
  meta?: { triangles: number; textures: number };
};

const ascii = (buf: Uint8Array, start: number, end: number) => String.fromCharCode(...buf.subarray(start, end));

export function detectMime(buf: Uint8Array): DetectedMime | null {
  if (buf.length < 12) return looksLikeText(buf);
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && ascii(buf, 1, 4) === 'PNG') return 'image/png';
  if (ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 12) === 'WEBP') return 'image/webp';
  if (ascii(buf, 4, 8) === 'ftyp') {
    const brand = ascii(buf, 8, 12);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    if (['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V ', 'dash'].includes(brand)) return 'video/mp4';
    return null;
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'video/webm';
  if (ascii(buf, 0, 4) === 'glTF') return 'model/gltf-binary';
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return 'application/zip';
  return looksLikeText(buf);
}

function looksLikeText(buf: Uint8Array): DetectedMime | null {
  const head = new TextDecoder('utf-8', { fatal: false }).decode(buf.subarray(0, 2048)).replace(/^﻿/, '').trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head)) return 'image/svg+xml';
  if (head.startsWith('{')) return 'application/json';
  return null;
}

// ── MP4 : boîtes ISO-BMFF ─────────────────────────────────────

type Box = { type: string; start: number; end: number; header: number };

function* boxes(view: DataView, start: number, end: number): Generator<Box> {
  let pos = start;
  while (pos + 8 <= end) {
    let size = view.getUint32(pos);
    const type = String.fromCharCode(view.getUint8(pos + 4), view.getUint8(pos + 5), view.getUint8(pos + 6), view.getUint8(pos + 7));
    let header = 8;
    if (size === 1) {
      if (pos + 16 > end) return;
      size = Number(view.getBigUint64(pos + 8));
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) return;
    yield { type, start: pos, end: pos + size, header };
    pos += size;
  }
}

const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

/** Durée (mvhd) et présence d'une piste H.264 (entrée `avc1`/`avc3` dans stsd). */
export function parseMp4(buf: Uint8Array): { durationMs?: number; videoCodec?: 'h264' | 'other' } {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const out: { durationMs?: number; videoCodec?: 'h264' | 'other' } = {};

  const walk = (start: number, end: number) => {
    for (const box of boxes(view, start, end)) {
      const body = box.start + box.header;
      if (box.type === 'mvhd' && body + 4 <= box.end) {
        const version = view.getUint8(body);
        if (version === 1 && body + 32 <= box.end) {
          const timescale = view.getUint32(body + 20);
          const duration = Number(view.getBigUint64(body + 24));
          if (timescale) out.durationMs = Math.round((duration / timescale) * 1000);
        } else if (body + 20 <= box.end) {
          const timescale = view.getUint32(body + 12);
          const duration = view.getUint32(body + 16);
          if (timescale) out.durationMs = Math.round((duration / timescale) * 1000);
        }
      } else if (box.type === 'stsd' && body + 16 <= box.end) {
        const entry = ascii(buf, body + 12, body + 16);
        if (entry === 'avc1' || entry === 'avc3') out.videoCodec = 'h264';
        else if (['hvc1', 'hev1', 'vp09', 'av01', 'mp4v'].includes(entry)) out.videoCodec ??= 'other';
      } else if (CONTAINERS.has(box.type)) {
        walk(body, box.end);
      }
    }
  };
  walk(0, buf.length);
  return out;
}

// ── WebM : élément Duration (0x4489) × TimecodeScale (0x2AD7B1) ─────────

export function parseWebmDurationMs(buf: Uint8Array): number | undefined {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let scaleNs = 1_000_000;
  const limit = Math.min(buf.length, 1024 * 1024);
  for (let i = 0; i + 4 < limit; i++) {
    if (buf[i] === 0x2a && buf[i + 1] === 0xd7 && buf[i + 2] === 0xb1) {
      const len = buf[i + 3] & 0x7f;
      if (buf[i + 3] & 0x80 && len > 0 && len <= 4 && i + 4 + len <= buf.length) {
        let v = 0;
        for (let k = 0; k < len; k++) v = v * 256 + buf[i + 4 + k];
        if (v > 0) scaleNs = v;
      }
    }
  }
  for (let i = 0; i + 3 < limit; i++) {
    if (buf[i] === 0x44 && buf[i + 1] === 0x89) {
      const sizeByte = buf[i + 2];
      if (sizeByte === 0x88 && i + 11 <= buf.length) return Math.round((view.getFloat64(i + 3) * scaleNs) / 1_000_000);
      if (sizeByte === 0x84 && i + 7 <= buf.length) return Math.round((view.getFloat32(i + 3) * scaleNs) / 1_000_000);
    }
  }
  return undefined;
}

// ── GLB : en-tête + chunk JSON → triangles et textures (US-126, US-215) ────

type GltfJson = {
  meshes?: Array<{ primitives?: Array<{ indices?: number; attributes?: Record<string, number>; mode?: number }> }>;
  accessors?: Array<{ count?: number }>;
  textures?: unknown[];
  images?: unknown[];
};

export function parseGlb(buf: Uint8Array): { triangles: number; textures: number } {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  if (buf.length < 20 || ascii(buf, 0, 4) !== 'glTF') throw new ValidationError({ file: ['Fichier GLB invalide'] }, 'Fichier GLB invalide');
  const version = view.getUint32(4, true);
  const length = view.getUint32(8, true);
  if (version !== 2) throw new ValidationError({ file: ['Seul le format glTF 2.0 (GLB) est accepté'] }, 'Seul le format glTF 2.0 (GLB) est accepté');
  if (length !== buf.length) throw new ValidationError({ file: ['Fichier GLB tronqué ou corrompu'] }, 'Fichier GLB tronqué ou corrompu');
  const chunkLength = view.getUint32(12, true);
  if (ascii(buf, 16, 20) !== 'JSON' || 20 + chunkLength > buf.length) {
    throw new ValidationError({ file: ['Fichier GLB invalide (chunk JSON manquant)'] }, 'Fichier GLB invalide (chunk JSON manquant)');
  }
  let json: GltfJson;
  try {
    json = JSON.parse(new TextDecoder().decode(buf.subarray(20, 20 + chunkLength))) as GltfJson;
  } catch {
    throw new ValidationError({ file: ['Fichier GLB invalide (JSON illisible)'] }, 'Fichier GLB invalide (JSON illisible)');
  }
  let triangles = 0;
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const mode = prim.mode ?? 4; // 4 = TRIANGLES ; 5/6 = strip/fan
      const accessorIndex = prim.indices ?? prim.attributes?.POSITION;
      const count = accessorIndex === undefined ? 0 : (json.accessors?.[accessorIndex]?.count ?? 0);
      triangles += mode === 4 ? Math.floor(count / 3) : mode === 5 || mode === 6 ? Math.max(0, count - 2) : 0;
    }
  }
  return { triangles, textures: (json.images ?? json.textures ?? []).length };
}

// ── Contrôle complet selon le type d'upload ────────────────────

const err = (message: string) => new ValidationError({ file: [message] }, message);

export function inspectFile(buf: Uint8Array, kind: UploadKind): InspectResult {
  const limits = uploadLimits[kind];
  const mime = detectMime(buf);
  if (!mime || !(limits.mimes as readonly string[]).includes(mime)) {
    throw err('Format de fichier non accepté pour ce type de média');
  }
  if (buf.length > limits.maxBytes) {
    throw err(`Fichier trop lourd : ${formatBytes(buf.length)} (maximum ${formatBytes(limits.maxBytes)})`);
  }
  const result: InspectResult = { mime, bytes: buf.length };

  if (mime === 'video/mp4' || mime === 'video/webm') {
    if (mime === 'video/mp4') {
      const { durationMs, videoCodec } = parseMp4(buf);
      result.durationMs = durationMs;
      result.videoCodec = videoCodec;
      if (videoCodec !== 'h264') throw err('Vidéo MP4 refusée : le codec doit être H.264');
    } else {
      result.durationMs = parseWebmDurationMs(buf);
    }
    const maxDuration = 'maxDurationMs' in limits ? limits.maxDurationMs : undefined;
    if (result.durationMs === undefined) throw err('Durée de la vidéo illisible');
    if (maxDuration !== undefined && result.durationMs > maxDuration) {
      throw err(`Vidéo trop longue : ${Math.round(result.durationMs / 1000)} s (maximum ${maxDuration / 1000} s)`);
    }
  }

  if (mime === 'model/gltf-binary') result.meta = parseGlb(buf);
  return result;
}
