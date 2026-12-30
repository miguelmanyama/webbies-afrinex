'use client';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronDown, ChevronUp, GripVertical, Lock } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils/cn';
import { cmsCopy } from './copy';

type Item = { id: string };

type Props<T extends Item> = {
  items: T[];
  /** Libellé lu par les lecteurs d'écran (nom du produit, titre de la section…). */
  getLabel: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  /** Nouvel ordre complet (identifiants). Une erreur renvoyée par le parent rétablit l'ordre précédent. */
  onReorder: (ids: string[]) => Promise<boolean | void> | boolean | void;
  /** Élément à position fixe (Hero premier, Contact dernier — US-220) : ni déplaçable, ni dépassable. */
  isFixed?: (item: T) => boolean;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
};

/** Applique un déplacement en respectant les éléments fixes. Renvoie `null` si le déplacement est interdit. */
export function moveItem<T extends Item>(items: T[], from: number, to: number, isFixed?: (item: T) => boolean): T[] | null {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return null;
  if (isFixed?.(items[from]) || isFixed?.(items[to])) return null;
  const next = arrayMove(items, from, to);
  // Les éléments fixes doivent garder leur index d'origine.
  if (isFixed && items.some((it, i) => isFixed(it) && next[i]?.id !== it.id)) return null;
  return next;
}

function SortableRow<T extends Item>({
  item,
  index,
  canUp,
  canDown,
  label,
  fixed,
  disabled,
  onMove,
  children,
}: {
  item: T;
  index: number;
  canUp: boolean;
  canDown: boolean;
  label: string;
  fixed: boolean;
  disabled?: boolean;
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: fixed || disabled,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-2',
        isDragging && 'relative z-10 border-primary shadow-cine-sm',
      )}
      data-dragging={isDragging || undefined}
    >
      {fixed ? (
        <span className="flex size-8 items-center justify-center text-subtle-foreground" title={label}>
          <Lock className="size-3.5" aria-hidden />
        </span>
      ) : (
        <button
          type="button"
          ref={setActivatorNodeRef}
          className="flex size-8 cursor-grab touch-none items-center justify-center rounded text-muted-foreground hover:bg-surface-2 hover:text-foreground active:cursor-grabbing disabled:cursor-not-allowed"
          aria-label={cmsCopy.dragHandle(label)}
          disabled={disabled}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" aria-hidden />
        </button>
      )}
      <div className="min-w-0 flex-1">{children}</div>
      {!fixed && (
        <div className="flex opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={cmsCopy.moveUp(label)}
            disabled={disabled || !canUp}
            onClick={() => onMove(index, index - 1)}
          >
            <ChevronUp aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={cmsCopy.moveDown(label)}
            disabled={disabled || !canDown}
            onClick={() => onMove(index, index + 1)}
          >
            <ChevronDown aria-hidden />
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * Liste réordonnable à la souris, au doigt et au clavier (produits, partenaires, arguments, projets, sections).
 * Clavier : poignée → Espace, flèches, Espace (dnd-kit) ; ou boutons Monter / Descendre.
 * L'ordre est appliqué localement tout de suite puis confirmé par `onReorder` (rétabli en cas d'échec).
 */
export function AfxSortableList<T extends Item>({
  items,
  getLabel,
  renderItem,
  onReorder,
  isFixed,
  disabled,
  className,
  'aria-label': ariaLabel,
}: Props<T>) {
  const [order, setOrder] = useState(items);
  const [source, setSource] = useState(items);
  // Resynchronise quand le serveur renvoie une nouvelle liste (après revalidation).
  if (source !== items) {
    setSource(items);
    setOrder(items);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const labelOf = (id: UniqueIdentifier) => {
    const it = order.find((i) => i.id === id);
    return it ? getLabel(it) : String(id);
  };
  const positionOf = (id: UniqueIdentifier | undefined) => (id === undefined ? 0 : order.findIndex((i) => i.id === id) + 1);

  const announcements: Announcements = {
    onDragStart: ({ active }) => cmsCopy.dragStart(labelOf(active.id), positionOf(active.id), order.length),
    onDragOver: ({ active, over }) => (over ? cmsCopy.dragOver(labelOf(active.id), positionOf(over.id), order.length) : undefined),
    onDragEnd: ({ active, over }) => cmsCopy.dragEnd(labelOf(active.id), positionOf(over?.id ?? active.id), order.length),
    onDragCancel: ({ active }) => cmsCopy.dragCancel(labelOf(active.id)),
  };

  async function commit(next: T[]) {
    const previous = order;
    setOrder(next);
    const result = await onReorder(next.map((i) => i.id));
    if (result === false) setOrder(previous);
  }

  function move(from: number, to: number) {
    const next = moveItem(order, from, to, isFixed);
    if (next) void commit(next);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    move(
      order.findIndex((i) => i.id === active.id),
      order.findIndex((i) => i.id === over.id),
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions: { draggable: cmsCopy.dragInstructions } }}
    >
      <SortableContext items={order.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ol className={cn('flex flex-col gap-2', className)} aria-label={ariaLabel}>
          {order.map((item, index) => (
            <SortableRow
              key={item.id}
              item={item}
              index={index}
              canUp={moveItem(order, index, index - 1, isFixed) !== null}
              canDown={moveItem(order, index, index + 1, isFixed) !== null}
              label={getLabel(item)}
              fixed={Boolean(isFixed?.(item))}
              disabled={disabled}
              onMove={move}
            >
              {renderItem(item, index)}
            </SortableRow>
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
