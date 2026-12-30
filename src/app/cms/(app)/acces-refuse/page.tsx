import { Lock } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { Button } from '@/components/ui/button';
import { cmsRoutes } from '@/config/routes';

export const metadata: Metadata = { title: 'Accès refusé' };

/**
 * US-025 CA2 : page affichée quand une URL hors du rôle est saisie directement
 * (`assertCanOrRedirect`). La session est déjà vérifiée par le layout.
 */
export default function ForbiddenPage() {
  return (
    <section className="mx-auto max-w-xl pt-10">
      <p className="eyebrow mb-3">Accès refusé</p>
      <AfxEmptyState
        icon={Lock}
        title="Cette page ne fait pas partie de votre rôle."
        description="Demandez à un administrateur de modifier votre rôle si vous pensez qu’il s’agit d’une erreur."
        action={
          <Button asChild>
            <Link href={cmsRoutes.dashboard}>Retour au tableau de bord</Link>
          </Button>
        }
      />
    </section>
  );
}
