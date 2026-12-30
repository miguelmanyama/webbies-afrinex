'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { isTwoFactorRequired } from '@/config/auth';
import { roleLabels, type Role } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { authCopy } from '@/features/auth/copy';
import { AuthField, AuthHeading, FormAlert } from '@/features/auth/components/AuthParts';
import { StrengthMeter } from '@/features/auth/components/ResetForm';
import { acceptInvitation } from '../actions';
import { usersCopy } from '../copy';
import { acceptSchema, type AcceptInput } from '../schema';

/** US-022 CA4 : lien expiré, déjà utilisé ou inconnu. */
export function InvitationExpired() {
  return (
    <>
      <AuthHeading title={usersCopy.expiredTitle} />
      <FormAlert message={usersCopy.expired} />
      <Button asChild variant="outline" className="w-full">
        <Link href={cmsRoutes.login}>{usersCopy.backToLogin}</Link>
      </Button>
    </>
  );
}

/**
 * US-022 : création du compte depuis le lien. L'email est affiché, non modifiable (CA1) ; le rôle
 * vient de l'invitation côté serveur (CA5). En cas de succès, l'action redirige vers la 2FA.
 */
export function AcceptInviteForm({ token, email, role }: { token: string; email: string; role: Role }) {
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const form = useForm<AcceptInput>({
    resolver: zodResolver(acceptSchema),
    mode: 'onTouched',
    defaultValues: { token, name: '', password: '', confirm: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: 'password' });

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const result = await acceptInvitation(values);
      // Succès : redirection serveur, aucun résultat n'arrive ici.
      if (result && !result.ok) {
        if (result.error.details?.expired) return setExpired(true);
        const fields = result.error.fieldErrors ?? {};
        for (const key of ['name', 'password', 'confirm'] as const) {
          if (fields[key]?.[0]) form.setError(key, { message: fields[key][0] });
        }
        if (!Object.keys(fields).length) setError(result.error.message);
      }
    } catch {
      setError(authCopy.network);
    }
  });

  if (expired) return <InvitationExpired />;

  return (
    <>
      <AuthHeading title={usersCopy.acceptTitle} intro={usersCopy.acceptIntro(roleLabels[role].toLowerCase())} />
      <FormAlert message={error} />
      <form onSubmit={onSubmit} noValidate>
        <input type="hidden" {...form.register('token')} />
        <AuthField id="email" label={usersCopy.email} type="email" value={email} readOnly aria-readonly className="text-muted-foreground" />
        <AuthField id="name" label={usersCopy.name} autoComplete="name" autoFocus error={errors.name?.message} {...form.register('name')} />
        <AuthField
          id="password"
          label={authCopy.newPassword}
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <StrengthMeter password={password} />
        <AuthField
          id="confirm"
          label={authCopy.confirmPassword}
          type="password"
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...form.register('confirm')}
        />
        {isTwoFactorRequired(role) && <p className="mb-4 text-xs text-muted-foreground">{usersCopy.acceptAdminNote}</p>}
        <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
          {usersCopy.createAccount}
        </Button>
      </form>
    </>
  );
}
