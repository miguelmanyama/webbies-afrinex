import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOutAction } from '../actions';
import { authCopy } from '../copy';

/** US-013 : icône de déconnexion (pied de la barre latérale, intégrée à AfxCmsShell à l'étape 5). */
export function SignOutButton() {
  return (
    <form action={signOutAction}>
      <Button type="submit" variant="ghost" size="icon-sm" aria-label={authCopy.signOut} title={authCopy.signOut}>
        <LogOut aria-hidden />
      </Button>
    </form>
  );
}
