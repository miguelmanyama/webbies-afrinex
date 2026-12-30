'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { RESEND_DELAY_S } from '@/config/auth';
import { cmsRoutes } from '@/config/routes';
import { authClient } from '@/server/auth/auth-client';
import { authCopy } from '../copy';
import { authErrorMessage, forgotSchema, type ForgotInput } from '../schema';
import { AuthField, AuthHeading, FormAlert } from './AuthParts';

function BackToLogin() {
  return (
    <Link href={cmsRoutes.login} className="mt-6 inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-3.5" aria-hidden />
      {authCopy.backToLogin}
    </Link>
  );
}

/**
 * US-014 : demande du lien (état A) puis confirmation (état B).
 * Le message est identique que le compte existe ou non ; « Renvoyer » actif après 60 s ;
 * au-delà de 3 demandes par heure, la limite Better Auth répond 429.
 */
export function ForgotForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ForgotInput>({ resolver: zodResolver(forgotSchema), mode: 'onTouched', defaultValues: { email: '' } });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function request(email: string) {
    setError(null);
    try {
      const { error: err } = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}${cmsRoutes.reset}`,
      });
      // Seul le dépassement de limite est signalé : toute autre réponse affiche la confirmation.
      if (err?.status === 429) return setError(authErrorMessage(err, 'forgot'));
      setSentTo(email);
      setCooldown(RESEND_DELAY_S);
    } catch {
      setError(authCopy.network);
    }
  }

  const onSubmit = form.handleSubmit((v) => request(v.email));
  const { errors, isSubmitting } = form.formState;

  if (sentTo) {
    return (
      <>
        <MailCheck className="mb-6 size-10 text-success" aria-hidden />
        <AuthHeading title={authCopy.sentTitle} intro={authCopy.sent(sentTo)} />
        <FormAlert message={error} />
        <Button type="button" variant="ghost" size="sm" className="self-start" disabled={cooldown > 0} onClick={() => request(sentTo)}>
          {cooldown > 0 ? authCopy.resendIn(cooldown) : authCopy.resend}
        </Button>
        <BackToLogin />
      </>
    );
  }

  return (
    <>
      <AuthHeading title={authCopy.forgotTitle} intro={authCopy.forgotIntro} />
      <FormAlert message={error} />
      <form onSubmit={onSubmit} noValidate>
        <AuthField
          id="email"
          label={authCopy.email}
          type="email"
          inputMode="email"
          autoComplete="username"
          autoFocus
          error={errors.email?.message}
          {...form.register('email')}
        />
        <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
          {authCopy.sendLink}
        </Button>
      </form>
      <BackToLogin />
    </>
  );
}
