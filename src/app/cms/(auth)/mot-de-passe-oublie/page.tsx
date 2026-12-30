import type { Metadata } from 'next';
import { ForgotForm } from '@/features/auth/components/ForgotForm';

export const metadata: Metadata = { title: 'Mot de passe oublié' };

/** US-014. */
export default function ForgotPage() {
  return <ForgotForm />;
}
