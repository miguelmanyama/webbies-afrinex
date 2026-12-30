import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AfxSchedulePicker, evaluateSchedule } from './AfxSchedulePicker';
import { AfxSortableList, moveItem } from './AfxSortableList';
import { AfxStatusBadge } from './AfxStatusBadge';
import { cmsCopy } from './copy';

describe('AfxStatusBadge', () => {
  it.each([
    ['DRAFT', 'Brouillon'],
    ['PUBLISHED', 'Publié'],
    ['SCHEDULED', 'Programmé'],
  ] as const)('%s → « %s »', (status, label) => {
    render(<AfxStatusBadge status={status} />);
    const badge = screen.getByText(label);
    expect(badge).toHaveAttribute('data-status', status);
  });

  it('accepte un libellé personnalisé', () => {
    render(<AfxStatusBadge status="SCHEDULED" label="Programmé le 12/01" />);
    expect(screen.getByText('Programmé le 12/01')).toBeInTheDocument();
  });
});

describe('evaluateSchedule (R6, Africa/Douala)', () => {
  it('interprète les saisies en heure de Douala (UTC+1)', () => {
    const s = evaluateSchedule({ start: '2027-01-10T09:00', end: '2027-01-12T18:30' });
    expect(s.valid).toBe(true);
    expect(s.start?.toISOString()).toBe('2027-01-10T08:00:00.000Z');
    expect(s.end?.toISOString()).toBe('2027-01-12T17:30:00.000Z');
  });

  it('refuse une fin antérieure ou égale au début', () => {
    expect(evaluateSchedule({ start: '2027-01-10T09:00', end: '2027-01-10T09:00' })).toMatchObject({ valid: false, error: cmsCopy.endBeforeStart });
    expect(evaluateSchedule({ start: '2027-01-10T09:00', end: '2027-01-09T09:00' }).valid).toBe(false);
  });

  it('respecte les champs obligatoires sans afficher d’erreur prématurée', () => {
    expect(evaluateSchedule({ start: '2027-01-10T09:00', end: '' }, { requireEnd: true })).toMatchObject({ valid: false, error: null });
    expect(evaluateSchedule({ start: '', end: '' }).valid).toBe(true);
  });

  it('signale une date illisible', () => {
    expect(evaluateSchedule({ start: 'pas une date', end: '' }).error).toBe(cmsCopy.invalidDate);
  });
});

describe('AfxSchedulePicker', () => {
  it('affiche l’erreur et la remonte au parent quand la fin précède le début', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AfxSchedulePicker value={{ start: new Date('2027-01-10T08:00:00Z'), end: null }} onChange={onChange} />);

    const end = screen.getByLabelText(cmsCopy.scheduleEnd);
    await user.type(end, '2027-01-09T10:00');

    expect(await screen.findByText(cmsCopy.endBeforeStart)).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ valid: false, error: cmsCopy.endBeforeStart }));
  });

  it('pré-remplit les champs en heure de Douala', () => {
    render(<AfxSchedulePicker value={{ start: new Date('2027-01-10T08:00:00Z'), end: null }} onChange={() => undefined} />);
    expect(screen.getByLabelText(cmsCopy.scheduleStart)).toHaveValue('2027-01-10T09:00');
  });
});

type Row = { id: string; label: string; fixed?: boolean };
const rows: Row[] = [
  { id: 'hero', label: 'Hero', fixed: true },
  { id: 'a', label: 'Produits' },
  { id: 'b', label: 'Projets' },
  { id: 'c', label: 'Partenaires' },
  { id: 'contact', label: 'Contact', fixed: true },
];
const isFixed = (r: Row) => Boolean(r.fixed);

describe('moveItem', () => {
  it('déplace un élément', () => {
    expect(moveItem(rows, 1, 3, isFixed)?.map((r) => r.id)).toEqual(['hero', 'b', 'c', 'a', 'contact']);
  });

  it('refuse de déplacer ou de dépasser un élément fixe (US-220)', () => {
    expect(moveItem(rows, 0, 1, isFixed)).toBeNull();
    expect(moveItem(rows, 1, 0, isFixed)).toBeNull();
    expect(moveItem(rows, 3, 4, isFixed)).toBeNull();
  });

  it('ignore les déplacements hors limites ou nuls', () => {
    expect(moveItem(rows, 2, 2)).toBeNull();
    expect(moveItem(rows, -1, 2)).toBeNull();
    expect(moveItem(rows, 1, 9)).toBeNull();
  });
});

describe('AfxSortableList (clavier)', () => {
  const renderList = (onReorder: (ids: string[]) => boolean | void) =>
    render(
      <AfxSortableList
        aria-label="Sections"
        items={rows}
        getLabel={(r) => r.label}
        isFixed={isFixed}
        onReorder={onReorder}
        renderItem={(r) => <span>{r.label}</span>}
      />,
    );
  const order = () =>
    within(screen.getByRole('list', { name: 'Sections' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent);

  it('« Descendre » puis « Monter » réordonnent la liste au clavier et notifient le parent', async () => {
    const user = userEvent.setup();
    const onReorder = vi.fn();
    renderList(onReorder);

    screen.getByRole('button', { name: 'Descendre « Produits »' }).focus();
    await user.keyboard('{Enter}');
    expect(onReorder).toHaveBeenLastCalledWith(['hero', 'b', 'a', 'c', 'contact']);
    expect(order()[2]).toContain('Produits');

    screen.getByRole('button', { name: 'Monter « Partenaires »' }).focus();
    await user.keyboard(' ');
    expect(onReorder).toHaveBeenLastCalledWith(['hero', 'b', 'c', 'a', 'contact']);
  });

  it('les éléments fixes n’ont pas de commandes ; leurs voisins ne peuvent pas les franchir', () => {
    renderList(() => undefined);
    expect(screen.queryByRole('button', { name: 'Monter « Hero »' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Déplacer « Contact »' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Monter « Produits »' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Descendre « Partenaires »' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Descendre « Produits »' })).toBeEnabled();
  });

  it('rétablit l’ordre si le parent refuse le changement', async () => {
    const user = userEvent.setup();
    renderList(() => false);
    await user.click(screen.getByRole('button', { name: 'Descendre « Produits »' }));
    await waitFor(() => expect(order()[1]).toContain('Produits'));
  });
});
