'use client';
import {
  Blocks,
  Box,
  CalendarDays,
  FolderKanban,
  Handshake,
  History,
  Images,
  Inbox,
  Layers,
  LayoutDashboard,
  Lock,
  Megaphone,
  Menu,
  Package,
  Palette,
  Sparkles,
  Users,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import type { NavIcon } from '@/config/routes';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { cmsCopy } from './copy';

/** Entrée de navigation déjà filtrée par le serveur (`can(role, domain)`). */
export type ShellNavItem = { label: string; href: string; icon: NavIcon; allowed: boolean; badge?: number };
export type ShellNavGroup = { label: string; items: ShellNavItem[] };

const icons: Record<NavIcon, LucideIcon> = {
  'layout-dashboard': LayoutDashboard,
  layers: Layers,
  package: Package,
  'folder-kanban': FolderKanban,
  handshake: Handshake,
  sparkles: Sparkles,
  images: Images,
  megaphone: Megaphone,
  'calendar-days': CalendarDays,
  inbox: Inbox,
  palette: Palette,
  wand: WandSparkles,
  box: Box,
  blocks: Blocks,
  users: Users,
  history: History,
};

/** Entrée active : correspondance exacte pour le tableau de bord, préfixe pour les autres. */
export function isActiveHref(pathname: string, href: string): boolean {
  if (href === cmsRoutes.dashboard) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Groupe et libellé de la page courante, pour le fil d'Ariane. */
export function findCrumbs(groups: ShellNavGroup[], pathname: string): [string, string] | null {
  for (const g of groups) {
    const item = g.items.find((i) => isActiveHref(pathname, i.href));
    if (item) return [g.label, item.label];
  }
  return null;
}

function NavList({ groups, onNavigate }: { groups: ShellNavGroup[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label={cmsCopy.mainNav} className="flex flex-col gap-0.5 px-3">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          <p className="eyebrow px-2.5 pt-5 pb-1.5 text-[10px]">{group.label}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => {
              const Icon = item.allowed ? icons[item.icon] : Lock;
              const active = item.allowed && isActiveHref(pathname, item.href);
              const body = (
                <>
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.badge ? (
                    <span className="rounded-full bg-primary px-1.5 font-mono text-[10px] leading-4 text-primary-foreground">
                      {item.badge}
                      <span className="sr-only"> — {cmsCopy.newRequests(item.badge)}</span>
                    </span>
                  ) : null}
                </>
              );
              const base = 'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13.5px]';
              return (
                <li key={item.href}>
                  {item.allowed ? (
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        base,
                        'text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground',
                        active && 'bg-surface-2 text-foreground shadow-[inset_2px_0_0_var(--primary)]',
                      )}
                    >
                      {body}
                    </Link>
                  ) : (
                    // US-025 CA1 : entrée grisée, cadenas, non cliquable (mais lisible et annoncée).
                    <span aria-disabled="true" title={cmsCopy.locked} className={cn(base, 'cursor-not-allowed text-subtle-foreground opacity-60')}>
                      {body}
                      <span className="sr-only"> — {cmsCopy.locked}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Barre latérale desktop + tiroir mobile, contenu identique. */
export function AfxCmsSidebar({ groups, header, footer }: { groups: ShellNavGroup[]; header: ReactNode; footer: ReactNode }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex">
      <div className="flex h-16 items-center gap-3 border-b border-border px-5">{header}</div>
      <div className="flex-1 overflow-y-auto pb-4">
        <NavList groups={groups} />
      </div>
      <div className="border-t border-border px-4 py-3">{footer}</div>
    </aside>
  );
}

export function AfxCmsMobileNav({ groups, header, footer }: { groups: ShellNavGroup[]; header: ReactNode; footer: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label={cmsCopy.openMenu} onClick={() => setOpen(true)}>
        <Menu aria-hidden />
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-72 flex-col gap-0 bg-surface p-0">
          <SheetTitle className="sr-only">{cmsCopy.mainNav}</SheetTitle>
          <SheetDescription className="sr-only">{cmsCopy.mainNav}</SheetDescription>
          <div className="flex h-16 items-center gap-3 border-b border-border px-5">{header}</div>
          <div className="flex-1 overflow-y-auto pb-4">
            <NavList groups={groups} onNavigate={() => setOpen(false)} />
          </div>
          <div className="border-t border-border px-4 py-3">{footer}</div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Fil d'Ariane de la barre supérieure : « Administration › Utilisateurs et rôles ». */
export function AfxCmsCrumbs({ groups }: { groups: ShellNavGroup[] }) {
  const pathname = usePathname();
  const crumbs = findCrumbs(groups, pathname);
  if (!crumbs) return null;
  return (
    <nav aria-label={cmsCopy.breadcrumb} className="min-w-0">
      <ol className="flex items-center gap-2 truncate text-[13px]">
        <li className="hidden text-muted-foreground sm:block">{crumbs[0]}</li>
        <li aria-hidden className="hidden text-subtle-foreground sm:block">
          ›
        </li>
        <li aria-current="page" className="truncate text-foreground">
          {crumbs[1]}
        </li>
      </ol>
    </nav>
  );
}
