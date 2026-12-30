import type { Metadata } from 'next';
import Image from 'next/image';
import { site } from '@/config/site';

export const metadata: Metadata = {
  title: { default: 'Connexion', template: `%s · CMS ${site.name}` },
  robots: { index: false, follow: false },
};

/** Écrans non authentifiés du CMS : volet visuel + formulaire (wireframe 03). */
export default function AuthLayout({ children }: LayoutProps<'/cms'>) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-2">
      <aside aria-hidden className="relative hidden overflow-hidden border-r border-border bg-surface lg:block">
        {/* Composition géométrique (cercles concentriques), sans dégradé décoratif (R20). */}
        <div className="absolute top-[63%] left-1/2 size-[70%] -translate-1/2 rounded-full border border-border" />
        <div className="absolute top-[63%] left-1/2 size-1/2 -translate-1/2 rounded-full border border-border" />
        <div className="absolute top-[63%] left-1/2 size-[30%] -translate-1/2 rounded-full bg-primary" />
        <div className="absolute bottom-8 left-8">
          <Image src="/brand/afrinex-logo-on-dark.png" alt="" width={120} height={48} />
        </div>
        <p className="eyebrow absolute top-8 left-8">CMS · Espace d&apos;édition</p>
      </aside>
      <main className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="flex w-full max-w-sm flex-col">
          <Image src="/brand/afrinex-logo-on-dark.png" alt={site.name} width={110} height={44} className="mb-10 lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  );
}
