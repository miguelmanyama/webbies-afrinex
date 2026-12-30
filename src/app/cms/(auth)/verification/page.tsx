import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TwoFactorForm } from '@/features/auth/components/TwoFactorForm';
import { FormFallback } from '../form-fallback';

export const metadata: Metadata = { title: 'Vérification' };

/** US-011 — étape 2 (code TOTP ou code de secours). */
export default function VerificationPage() {
  return (
    <Suspense fallback={<FormFallback />}>
      <TwoFactorForm />
    </Suspense>
  );
}
