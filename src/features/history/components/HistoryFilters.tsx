'use client';
import Form from 'next/form';
import Link from 'next/link';
import { useId, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { cmsRoutes } from '@/config/routes';
import { historyCopy } from '../copy';

export type FilterField =
  | { kind: 'select'; name: string; label: string; value?: string; allLabel: string; options: Array<{ value: string; label: string }> }
  | { kind: 'date'; name: string; label: string; value?: string };

type Props = { fields: FilterField[]; hidden?: Record<string, string>; resetHref: string };

const controlCls =
  'h-[38px] w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground outline-none hover:border-border-strong focus-visible:border-focus';

/**
 * Filtres de l'historique (US-230 CA3, US-233 CA3) : formulaire GET (`next/form`) → les filtres
 * vivent dans l'URL ; appliqués dès qu'un champ change, et sans JavaScript via « Filtrer ».
 * Changer un filtre revient à la première page et ferme la version ouverte.
 */
export function HistoryFilters({ fields, hidden = {}, resetHref }: Props) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const submit = () => form.current?.requestSubmit();

  return (
    // Clé = valeurs courantes : les champs non contrôlés se recalent après « Réinitialiser » ou un retour arrière.
    <Form key={fields.map((f) => f.value ?? '').join('|')} ref={form} action={cmsRoutes.history} scroll={false} replace className="mb-6 flex flex-wrap items-end gap-3" aria-label={historyCopy.filters}>
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {fields.map((f) => (
        <div key={f.name} className="flex min-w-40 flex-col gap-1.5">
          <label htmlFor={`${id}-${f.name}`} className="text-xs text-muted-foreground">
            {f.label}
          </label>
          {f.kind === 'select' ? (
            <select id={`${id}-${f.name}`} name={f.name} defaultValue={f.value ?? ''} onChange={submit} className={controlCls}>
              <option value="">{f.allLabel}</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ) : (
            <input id={`${id}-${f.name}`} type="date" name={f.name} defaultValue={f.value ?? ''} onChange={submit} className={controlCls} />
          )}
        </div>
      ))}
      <Button type="submit" size="sm" variant="outline">
        {historyCopy.apply}
      </Button>
      <Button asChild size="sm" variant="ghost">
        <Link href={resetHref} scroll={false}>
          {historyCopy.reset}
        </Link>
      </Button>
    </Form>
  );
}
