// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { sanitizeSvg } from './sanitize-svg';

const wrap = (inner: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${inner}</svg>`;

describe('sanitizeSvg', () => {
  it('conserve une icône saine', () => {
    const svg = wrap('<path d="M3 12h18" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3"/>');
    const out = sanitizeSvg(svg);
    expect(out).toContain('<path d="M3 12h18" stroke="currentColor" stroke-width="2" />');
    expect(out).toContain('<circle cx="12" cy="12" r="3" />');
    expect(out.startsWith('<svg')).toBe(true);
    expect(out.endsWith('</svg>')).toBe(true);
  });

  it('supprime les éléments <script> et leur contenu', () => {
    const out = sanitizeSvg(wrap('<script>alert(1)</script><script type="text/javascript"><![CDATA[ fetch("/x") ]]></script><path d="M0 0"/>'));
    expect(out).not.toMatch(/script|alert|fetch/i);
    expect(out).toContain('<path d="M0 0" />');
  });

  it('supprime les attributs on* quelle que soit la casse', () => {
    const out = sanitizeSvg(`<svg onload="alert(1)" viewBox="0 0 1 1"><rect OnClick='x()' onmouseover=y() width="1"/></svg>`);
    expect(out).not.toMatch(/on(load|click|mouseover)|alert|x\(\)|y\(\)/i);
    expect(out).toContain('width="1"');
  });

  it('retire les liens externes, javascript: et data:', () => {
    const out = sanitizeSvg(
      wrap('<use href="javascript:alert(1)"/><use xlink:href="https://evil.example/x.svg#a"/><use href="#ok"/><rect fill="url(https://evil.example/a)"/>'),
    );
    expect(out).not.toMatch(/javascript|evil/);
    expect(out).toContain('<use href="#ok" />');
    expect(out).toContain('<rect />');
  });

  it('supprime foreignObject, style, iframe, animate et image', () => {
    const out = sanitizeSvg(
      wrap(
        '<foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><img src=x onerror=alert(1)></body></foreignObject>' +
          '<style>@import url(https://evil.example)</style><iframe src="https://evil.example"></iframe>' +
          '<animate attributeName="href" to="javascript:alert(1)"/><image href="https://evil.example/p.png"/><g><path d="M1 1"/></g>',
      ),
    );
    expect(out).not.toMatch(/foreignObject|style|iframe|animate|image|img|evil|alert/i);
    expect(out).toContain('<g><path d="M1 1" /></g>');
  });

  it('retire commentaires et instructions de traitement', () => {
    const out = sanitizeSvg(`<?xml version="1.0"?><!-- <script>x</script> --><svg viewBox="0 0 1 1"><path d="M0 0"/></svg>`);
    expect(out).toBe('<svg viewBox="0 0 1 1"><path d="M0 0" /></svg>');
  });

  it('refuse DOCTYPE et entités (XXE)', () => {
    expect(() => sanitizeSvg('<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg>&x;</svg>')).toThrow(/DOCTYPE/);
  });

  it('refuse un fichier qui n’est pas un SVG', () => {
    expect(() => sanitizeSvg('<html><body>hi</body></html>')).toThrow();
    expect(() => sanitizeSvg('juste du texte')).toThrow();
  });

  it('échappe le texte et les valeurs d’attribut', () => {
    const out = sanitizeSvg(wrap('<text x="1">a > b</text><title>"x" &amp; y</title>'));
    expect(out).toContain('<text x="1">a &gt; b</text>');
    expect(out).not.toContain('<script');
  });

  it('referme les éléments laissés ouverts', () => {
    expect(sanitizeSvg('<svg viewBox="0 0 1 1"><g><path d="M0 0"/>')).toBe('<svg viewBox="0 0 1 1"><g><path d="M0 0" /></g></svg>');
  });
});
