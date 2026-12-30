import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetForm } from '@/features/auth/components/ResetForm';
import { FormFallback } from '../form-fallback';

export const metadata: Metadata = { title: 'Nouveau mot de passe' };

/** US-015. */
export default function ResetPage() {
  return (
    <Suspense fallback={<FormFallback />}>
      <ResetForm />
    </Suspense>
  );
}
