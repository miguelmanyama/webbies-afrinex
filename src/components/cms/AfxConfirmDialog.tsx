'use client';
import { useId, useState, useTransition, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cmsCopy } from './copy';

type Props = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  /** `destructive` pour une suppression ou une désactivation. */
  tone?: 'default' | 'destructive';
  /**
   * Confirmation nominative (US-024 CA1) : le bouton reste inactif tant que ce texte
   * n'a pas été saisi à l'identique.
   */
  confirmText?: string;
  /** Action à confirmer ; la fenêtre se ferme si elle renvoie autre chose que `false`. */
  onConfirm: () => Promise<boolean | void> | boolean | void;
  /** Déclencheur (mode non contrôlé). */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Confirmation des actions destructives ou irréversibles. */
export function AfxConfirmDialog({
  title,
  description,
  confirmLabel = cmsCopy.confirm,
  tone = 'default',
  confirmText,
  onConfirm,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: Props) {
  const id = useId();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const [typed, setTyped] = useState('');
  const [pending, startTransition] = useTransition();

  function setOpen(next: boolean) {
    if (!next) setTyped('');
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }

  const canConfirm = !confirmText || typed.trim() === confirmText.trim();

  function confirm() {
    startTransition(async () => {
      const result = await onConfirm();
      if (result !== false) setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {confirmText && (
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-confirm`}>{cmsCopy.typeToConfirm(confirmText)}</Label>
            <Input id={`${id}-confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus />
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
            {cmsCopy.cancel}
          </Button>
          <Button type="button" variant={tone === 'destructive' ? 'destructive' : 'default'} onClick={confirm} disabled={!canConfirm || pending}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
