'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { cmsCopy } from '@/components/cms/copy';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { roleLabels, type Role } from '@/config/permissions';
import { cn } from '@/core/utils/cn';
import { AuthField, FormAlert } from '@/features/auth/components/AuthParts';
import { inviteUser } from '../actions';
import { usersCopy } from '../copy';
import { inviteSchema, type InviteInput } from '../schema';

/** Ordre du wireframe 06 : du rôle le plus courant au plus sensible. */
const roleOrder: Role[] = ['EDITOR', 'DESIGNER', 'ADMIN'];

/** US-021 : fenêtre « Inviter un membre » (email + rôle décrit, lien valable 72 h). */
export function InviteDialog() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<InviteInput>({ resolver: zodResolver(inviteSchema), mode: 'onTouched', defaultValues: { email: '', role: 'EDITOR' } });
  const { errors, isSubmitting } = form.formState;
  const selected = useWatch({ control: form.control, name: 'role' });

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      form.reset();
      setError(null);
    }
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const result = await inviteUser(values);
      if (!result.ok) {
        if (result.error.details?.field === 'email') form.setError('email', { message: result.error.message });
        else if (result.error.fieldErrors?.email) form.setError('email', { message: result.error.fieldErrors.email[0] });
        else setError(result.error.message);
        return;
      }
      if (result.data.mailSent) toast.success(usersCopy.invited(values.email.trim().toLowerCase()));
      else toast.warning(usersCopy.mailFailed);
      onOpenChange(false);
    } catch {
      setError(usersCopy.network);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus aria-hidden /> {usersCopy.invite}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{usersCopy.inviteTitle}</DialogTitle>
          <DialogDescription>{usersCopy.inviteIntro}</DialogDescription>
        </DialogHeader>

        <form id="invite-form" onSubmit={onSubmit} noValidate>
          <FormAlert message={error} />
          <AuthField
            id="invite-email"
            label={usersCopy.email}
            type="email"
            autoComplete="off"
            inputMode="email"
            error={errors.email?.message}
            {...form.register('email')}
          />

          <fieldset className="mb-4">
            <legend className="mb-2 text-sm font-medium">{usersCopy.role}</legend>
            <div className="flex flex-col gap-2">
              {roleOrder.map((role) => (
                <label
                  key={role}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-md border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-focus',
                    selected === role ? 'border-primary bg-primary/5' : 'border-border hover:border-border-strong',
                  )}
                >
                  <input type="radio" value={role} className="size-4 accent-primary" {...form.register('role')} />
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-foreground">{roleLabels[role]}</span>
                    <span className="block text-xs text-muted-foreground">{usersCopy.roleHints[role]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <p className="text-xs text-muted-foreground">{usersCopy.inviteHint}</p>
        </form>

        <DialogFooter>
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {cmsCopy.cancel}
          </Button>
          <Button type="submit" form="invite-form" size="sm" disabled={isSubmitting}>
            <Send aria-hidden /> {usersCopy.sendInvite}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
