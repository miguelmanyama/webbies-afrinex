import { createElement } from 'react';
import { parseRichTitle } from '@/core/utils/rich-title';
import { cn } from '@/core/utils/cn';

type Props = {
  text: string;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
  id?: string;
  /** Clé d'animation (`data-anim`, US-171) : voir config/motion/elements.ts. */
  anim?: string;
};

/** Titre display du CMS : les passages *entre astérisques* sont rendus en <em> (italique, accent). Aucun HTML injecté. */
export function RichTitle({ text, as = 'h2', className, id, anim }: Props) {
  return createElement(
    as,
    { className: cn('display', className), id, 'data-anim': anim },
    parseRichTitle(text).map((s, i) => (s.em ? <em key={i}>{s.text}</em> : <span key={i}>{s.text}</span>)),
  );
}

/** En-tête de section : « 03 — Produits » puis le titre riche. */
export function SectionHeading({
  number,
  eyebrow,
  title,
  intro,
  id,
}: {
  number?: number;
  eyebrow?: string;
  title: string;
  intro?: string;
  id?: string;
}) {
  return (
    <header className="mb-10 max-w-3xl md:mb-14">
      {(eyebrow || number) && (
        <p className="eyebrow mb-4 text-accent-text">
          {number ? `${String(number).padStart(2, '0')} — ` : ''}
          {eyebrow}
        </p>
      )}
      <RichTitle text={title} id={id} anim="title" className="text-display-md text-foreground md:text-display-lg" />
      {intro && (
        <p data-anim="intro" className="mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
          {intro}
        </p>
      )}
    </header>
  );
}
