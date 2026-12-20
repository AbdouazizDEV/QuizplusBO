import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Layers,
  FolderTree,
  Folder,
  ListTodo,
  Swords,
  CalendarRange,
  Trophy,
  CalendarClock,
  Building2,
  UserCog,
  ClipboardCheck,
  Library,
  Target,
  Medal,
  Activity,
  Users,
  Bell,
  ImageUp,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { cn } from '@shared/lib/cn';
import { Logo } from './Logo';
import type { LucideIcon } from 'lucide-react';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group?: string;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, group: 'Général' },
  { to: '/levels', label: 'Niveaux', icon: Layers, group: 'Catalogue' },
  { to: '/categories', label: 'Catégories', icon: FolderTree, group: 'Catalogue' },
  { to: '/subcategories', label: 'Sous-catégories', icon: Folder, group: 'Catalogue' },
  { to: '/quizzes', label: 'Quiz', icon: ListTodo, group: 'Contenus' },
  { to: '/challenges', label: 'Duels 1v1', icon: Swords, group: 'Contenus' },
  { to: '/weekly-challenges', label: 'Challenges hebdo', icon: CalendarRange, group: 'Contenus' },
  { to: '/competitions', label: 'Tournois', icon: Trophy, group: 'Contenus' },
  { to: '/arena', label: 'Édition', icon: CalendarClock, group: 'Arena', end: true },
  { to: '/arena/campuses', label: 'Campus', icon: Building2, group: 'Arena' },
  { to: '/arena/roles', label: 'Rôles', icon: UserCog, group: 'Arena' },
  { to: '/arena/registrations', label: 'Inscriptions', icon: ClipboardCheck, group: 'Arena' },
  { to: '/arena/bank', label: 'Banque', icon: Library, group: 'Arena' },
  { to: '/arena/missions', label: 'Missions', icon: Target, group: 'Arena' },
  { to: '/arena/ranking', label: 'Classement', icon: Medal, group: 'Arena' },
  { to: '/arena/resilience', label: 'Contrôle', icon: Activity, group: 'Arena' },
  { to: '/profiles', label: 'Profils', icon: Users, group: 'Audience' },
  { to: '/notifications', label: 'Notifications', icon: Bell, group: 'Audience' },
  { to: '/media', label: 'Upload média', icon: ImageUp, group: 'Outils' },
];

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export function Sidebar({
  mobileOpen,
  onMobileClose,
  collapsed,
  onToggleCollapsed,
}: SidebarProps) {
  const groups = NAV.reduce<Record<string, NavItem[]>>((acc, item) => {
    const key = item.group ?? '';
    acc[key] = acc[key] ? [...acc[key], item] : [item];
    return acc;
  }, {});

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-30 bg-black/40 backdrop-blur-sm transition-opacity lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onMobileClose}
        aria-hidden
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 shrink-0 border-r border-border bg-surface transition-[width,transform] duration-200',
          'lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          collapsed ? 'lg:w-[4.75rem]' : 'lg:w-72',
          'w-72',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-border',
            collapsed ? 'justify-center px-2' : 'justify-between px-4',
          )}
        >
          <Logo size={collapsed ? 34 : 36} withText={!collapsed} />
          <button
            type="button"
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-muted hover:bg-surfaceMuted lg:hidden"
            onClick={onMobileClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav
          className={cn(
            'flex h-[calc(100vh-4rem)] flex-col overflow-y-auto py-3 scrollbar-thin',
            collapsed ? 'px-2' : 'px-3',
          )}
        >
          {Object.entries(groups).map(([group, items]) => (
            <div key={group} className="mb-1.5">
              {!collapsed ? (
                <p className="px-3 pb-1 pt-2 text-2xs font-bold uppercase tracking-[0.16em] text-subtle">
                  {group}
                </p>
              ) : (
                <div className="my-2 mx-auto h-px w-8 bg-border" aria-hidden />
              )}
              <ul className="space-y-1">
                {items.map(({ to, label, icon: Icon, end }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      end={end || to === '/'}
                      title={label}
                      onClick={onMobileClose}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex items-center rounded-lg text-sm font-semibold transition-colors',
                          collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2',
                          isActive
                            ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300'
                            : 'text-muted hover:bg-surfaceMuted hover:text-foreground',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {!collapsed ? (
                            <span
                              className={cn(
                                'absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-500 opacity-0 transition-opacity',
                                isActive && 'opacity-100',
                              )}
                            />
                          ) : null}
                          <Icon className="h-4 w-4 shrink-0" />
                          {!collapsed ? <span className="truncate">{label}</span> : null}
                          {collapsed ? <span className="sr-only">{label}</span> : null}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {!collapsed ? (
            <div className="mt-auto pt-4">
              <div className="overflow-hidden rounded-2xl border border-border bg-surfaceMuted/40 p-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/icons/logo.png"
                    alt=""
                    width={28}
                    height={28}
                    className="h-7 w-7 object-contain"
                    draggable={false}
                  />
                  <div className="min-w-0">
                    <p className="text-2xs font-bold uppercase tracking-widest text-muted">Quizz+</p>
                    <h4 className="text-sm font-black text-foreground">Console admin</h4>
                  </div>
                </div>
                <p className="mt-2 text-2xs font-medium text-muted">
                  Gérez le contenu et l&apos;audience de l&apos;app en un coup d&apos;œil.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-auto pt-3" />
          )}

          <button
            type="button"
            onClick={onToggleCollapsed}
            className={cn(
              'mt-3 hidden items-center rounded-lg border border-border text-muted transition-colors hover:bg-surfaceMuted hover:text-foreground lg:flex',
              collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2',
            )}
            aria-label={collapsed ? 'Afficher le menu' : 'Réduire le menu'}
            title={collapsed ? 'Afficher le menu' : 'Réduire le menu'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span className="text-sm font-semibold">Réduire</span>
              </>
            )}
          </button>
        </nav>
      </aside>
    </>
  );
}
