import { SectionHeading } from '../../components/RichTitle';
import type { SectionData } from '../../schema';

type Props = { id: string; data: SectionData<'STATS'> };

/** Modèle « Chiffres clés » : jusqu'à quatre valeurs display avec libellé. */
export function Stats({ id, data }: Props) {
  return (
    <section
      id={id}
      aria-labelledby={data.title ? `${id}-title` : undefined}
      aria-label={data.title ? undefined : 'Chiffres clés'}
      className="border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        {data.title && <SectionHeading id={`${id}-title`} eyebrow={data.eyebrow} title={data.title} />}
        <dl data-anim="items" data-anim-stagger className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {data.items.map((item, i) => (
            <div key={i} className="flex flex-col gap-2 border-t border-border pt-6">
              <dt className="order-2 text-sm text-muted-foreground">{item.label}</dt>
              <dd className="display order-1 text-display-md text-foreground md:text-display-lg">{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
