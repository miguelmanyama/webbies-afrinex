'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { passwordStrength } from '@/config/auth';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { authClient } from '@/server/auth/auth-client';
import { authCopy } from '../copy';
import { authErrorMessage, resetSchema, type ResetInput } from '../schema';
import { AuthField, AuthHeading, FormAlert } from './AuthParts';

/** Jauge de robustesse (US-015 CA1), réutilisée par l’acceptation d’invitation (US-022 CA2). */
export function StrengthMeter({ password }: { password: string }) {
  const score = passwordStrength(password);
  const tone = score <= 1 ? 'bg-destructive' : score === 2 ? 'bg-warning' : 'bg-success';
  return (
    <div className="-mt-2 mb-4" aria-live="polite">
      <div className="mb-1.5 flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <i key={i} className={cn('h-[3px] flex-1 rounded-full', i <= score ? tone : 'bg-surface-3')} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {score > 0 && <span className="text-foreground">{authCopy.strength[score]} · </span>}
        {authCopy.passwordHint}
      </p>
    </div>
  );
}

function InvalidLink() {
  return (
    <>
      <AuthHeading title={authCopy.resetTitle} />
      <FormAlert message={authCopy.linkInvalid} />
      <Button asChild className="w-full">
        <Link href={cmsRoutes.forgot}>{authCopy.requestNewLink}</Link>
      </Button>
    </>
  );
}

/**
 * US-015 : nouveau mot de passe depuis le lien reçu. Better Auth redirige ici avec `?token=`
 * (ou `?error=INVALID_TOKEN` si le lien est expiré ou déjà utilisé). Après succès, toutes les
 * sessions du compte sont révoquées (`revokeSessionsOnPasswordReset`) et retour à la connexion.
 */
export function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get('token');
  const [invalid, setInvalid] = useState(!token || params.get('error') !== null);
  const [error, setError] = useState<string | null>(null);

  const form = useForm<ResetInput>({ resolver: zodResolver(resetSchema), mode: 'onTouched', defaultValues: { password: '', confirm: '' } });
  const { errors, isSubmitting } = form.formState;
  const password = useWatch({ control: form.control, name: 'password' });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const { error: err } = await authClient.resetPassword({ newPassword: v.password, token: token ?? '' });
      if (err) {
        if (err.code === 'INVALID_TOKEN') return setInvalid(true);
        return setError(authErrorMessage(err, 'reset'));
      }
      router.replace(`${cmsRoutes.login}?reset=1`);
    } catch {
      setError(authCopy.network);
    }
  });

  if (invalid) return <InvalidLink />;

  return (
    <>
      <AuthHeading title={authCopy.resetTitle} />
      <FormAlert message={error} />
      <form onSubmit={onSubmit} noValidate>
        <AuthField id="password" label={authCopy.newPassword} type="password" autoComplete="new-password" autoFocus error={errors.password?.message} {...form.register('password')} />
        <StrengthMeter password={password} />
        <AuthField id="confirm" label={authCopy.confirmPassword} type="password" autoComplete="new-password" error={errors.confirm?.message} {...form.register('confirm')} />
        <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
          {authCopy.save}
        </Button>
      </form>
    </>
  );
}
