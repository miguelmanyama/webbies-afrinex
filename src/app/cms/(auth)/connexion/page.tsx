import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { FormFallback } from '../form-fallback';

export const metadata: Metadata = { title: 'Connexion' };

/** US-010 — étape 1. */
export default function LoginPage() {
  return (
    <Suspense fallback={<FormFallback />}>
      <LoginForm />
    </Suspense>
  );
}
