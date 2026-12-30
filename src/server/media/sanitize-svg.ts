import 'server-only';
import { ValidationError } from '@/core/errors';

/**
 * Assainit une icône SVG importée (US-194, A08, XSS). Approche par liste blanche :
 * - éléments hors liste (script, foreignObject, iframe, style, animate*, image…) supprimés avec leur contenu ;
 * - attributs `on*`, attributs hors liste et liens non internes supprimés ;
 * - DOCTYPE / ENTITY refusés (XXE, « billion laughs ») ; commentaires, CDATA et instructions retirés.
 * Le résultat ne contient que de la géométrie et de la peinture.
 */
const ALLOWED_ELEMENTS = new Set([
  'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect', 'title', 'desc',
  'defs', 'symbol', 'use', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'text', 'tspan',
]);

const ALLOWED_ATTRIBUTES = new Set([
  'xmlns', 'xmlns:xlink', 'viewbox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry',
  'd', 'points', 'transform', 'fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap',
  'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'opacity',
  'clip-path', 'clip-rule', 'mask', 'id', 'class', 'offset', 'stop-color', 'stop-opacity', 'gradientunits',
  'gradienttransform', 'preserveaspectratio', 'href', 'xlink:href', 'font-size', 'font-family', 'font-weight',
  'text-anchor', 'dominant-baseline', 'vector-effect', 'role', 'aria-hidden', 'aria-label', 'focusable',
]);

/** Valeurs qui peuvent référencer une ressource : seules les ancres internes `#id` / `url(#id)` sont gardées. */
/** Éléments HTML sans balise fermante (peuvent apparaître dans un foreignObject). */
const VOID_ELEMENTS = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'source', 'embed', 'area', 'base', 'col', 'param', 'track', 'wbr']);

const URL_VALUE = /url\s*\(\s*(?!['"]?#)/i;
const DANGEROUS_VALUE = /(javascript|vbscript|data)\s*:|expression\s*\(/i;

const TAG_RE = /<(\/?)([a-zA-Z][\w:.-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>/y;
const ATTR_RE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

const escapeAttr = (v: string) => v.replace(/&(?!(?:[a-z]+|#\d+|#x[0-9a-f]+);)/gi, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function cleanAttributes(raw: string): string {
  const out: string[] = [];
  for (const m of raw.matchAll(ATTR_RE)) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? '';
    if (name.startsWith('on') || !ALLOWED_ATTRIBUTES.has(name)) continue;
    if (DANGEROUS_VALUE.test(value) || URL_VALUE.test(value)) continue;
    if ((name === 'href' || name === 'xlink:href') && !value.startsWith('#')) continue;
    out.push(`${m[1]}="${escapeAttr(value)}"`);
  }
  return out.length ? ` ${out.join(' ')}` : '';
}

export function sanitizeSvg(input: string): string {
  if (/<!DOCTYPE|<!ENTITY/i.test(input)) throw new ValidationError({ file: ['SVG refusé : DOCTYPE ou entités interdits'] }, 'SVG refusé : DOCTYPE ou entités interdits');

  const src = input
    .replace(/^﻿/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '');

  let out = '';
  let pos = 0;
  // Éléments interdits ouverts : tant que la pile n'est pas vide, rien n'est recopié.
  const skipStack: string[] = [];
  const stack: string[] = [];
  let sawRoot = false;

  while (pos < src.length) {
    const lt = src.indexOf('<', pos);
    const text = src.slice(pos, lt === -1 ? src.length : lt);
    if (!skipStack.length && stack.length) out += text.replace(/>/g, '&gt;');
    if (lt === -1) break;

    TAG_RE.lastIndex = lt;
    const m = TAG_RE.exec(src);
    if (!m) {
      // « < » isolé ou balise mal formée : échappé (hors élément interdit), jamais interprété.
      if (!skipStack.length && stack.length) out += '&lt;';
      pos = lt + 1;
      continue;
    }
    pos = TAG_RE.lastIndex;
    const [, closing, rawName, rawAttrs, slash] = m;
    const name = rawName.toLowerCase();
    const allowed = ALLOWED_ELEMENTS.has(name);
    const selfClosing = Boolean(slash) || VOID_ELEMENTS.has(name);

    if (closing) {
      if (skipStack.length) {
        const at = skipStack.lastIndexOf(name);
        if (at !== -1) skipStack.length = at; // ferme aussi les éléments interdits restés ouverts
        continue;
      }
      if (stack[stack.length - 1] === name) {
        stack.pop();
        out += `</${rawName}>`;
      }
      continue;
    }

    if (skipStack.length || !allowed) {
      if (!allowed && !selfClosing) skipStack.push(name);
      continue;
    }
    if (!sawRoot && name !== 'svg') throw new ValidationError({ file: ['Le fichier doit commencer par un élément <svg>'] }, 'Le fichier doit commencer par un élément <svg>');
    if (!sawRoot && stack.length === 0) sawRoot = true;
    else if (stack.length === 0) continue; // contenu hors de la racine ignoré

    out += `<${rawName}${cleanAttributes(rawAttrs)}${selfClosing ? ' />' : '>'}`;
    if (!selfClosing) stack.push(name);
  }

  if (!sawRoot) throw new ValidationError({ file: ['Aucun élément <svg> trouvé'] }, 'Aucun élément <svg> trouvé');
  while (stack.length) out += `</${stack.pop()}>`;
  return out;
}
