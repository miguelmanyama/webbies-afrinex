'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { cmsRoutes } from '@/config/routes';
import { safeNext } from '@/core/utils/safe-next';
import { authClient } from '@/server/auth/auth-client';
import { authCopy } from '../copy';
import { authErrorMessage, loginSchema, type LoginInput } from '../schema';
import { AuthField, AuthHeading, AuthSteps, FormAlert } from './AuthParts';

/** US-010 : étape 1 — email et mot de passe. */
export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const [formError, setFormError] = useState<string | null>(null);
  const notice = params.get('reset') === '1' ? authCopy.resetDone : null;

  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), mode: 'onTouched', defaultValues: { email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { data, error } = await authClient.signIn.email({ email: values.email, password: values.password });
      if (error) {
        setFormError(authErrorMessage(error, 'login'));
        form.setValue('password', '');
        form.setFocus('password');
        return;
      }
      if (data && 'twoFactorRedirect' in data && data.twoFactorRedirect) {
        router.push(`${cmsRoutes.verify}?next=${encodeURIComponent(next)}`);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setFormError(authCopy.network);
    }
  });

  return (
    <>
      <AuthSteps current={1} />
      <AuthHeading title={authCopy.loginTitle} intro={authCopy.loginIntro} />
      <FormAlert message={notice} tone="success" />
      <FormAlert message={formError} />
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
        <AuthField
          id="password"
          label={authCopy.password}
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          aside={
            <Link href={cmsRoutes.forgot} className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              {authCopy.forgotLink}
            </Link>
          }
          {...form.register('password')}
        />
        <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
          {authCopy.continue}
          <ArrowRight aria-hidden />
        </Button>
      </form>
    </>
  );
}
