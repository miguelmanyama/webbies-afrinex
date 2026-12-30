import { SectionHeading } from '../components/RichTitle';
import { SiteIcon } from '../icons';
import { AnimatedIcon } from '../motion/AnimatedIcon';
import type { SiteReason } from '../queries';
import type { SectionData } from '../schema';

type Props = { id: string; number: number; data: SectionData<'REASONS'>; reasons: SiteReason[] };

/**
 * « Pourquoi Afrinex » (US-042) : 3 à 6 engagements dans l'ordre du CMS, chacun numéroté avec icône,
 * titre et texte court. Icônes animées à leur apparition (US-178).
 */
export function Reasons({ id, number, data, reasons }: Props) {
  if (!reasons.length) return null;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <SectionHeading id={`${id}-title`} number={number} eyebrow={data.eyebrow} title={data.title} intro={data.intro} />
        <ol data-anim="cards" data-anim-stagger className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {reasons.map((r, i) => (
            <li key={r.id} data-icon-hover className="flex flex-col gap-4 border-t border-border pt-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-subtle-foreground">{String(i + 1).padStart(2, '0')}</span>
                <AnimatedIcon className="size-7 text-accent-text" lottieSrc={r.iconLottieUrl}>
                  <SiteIcon name={r.icon} svgUrl={r.iconSvgUrl} className="size-7" />
                </AnimatedIcon>
              </div>
              <h3 className="text-xl font-semibold text-foreground">{r.title}</h3>
              <p className="text-sm text-muted-foreground">{r.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
