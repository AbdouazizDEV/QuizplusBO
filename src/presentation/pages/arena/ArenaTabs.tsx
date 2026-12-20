import { NavLink } from 'react-router-dom';
import { cn } from '@shared/lib/cn';

const LINKS = [
  { to: '/arena', label: 'Édition', end: true },
  { to: '/arena/campuses', label: 'Campus' },
  { to: '/arena/content', label: 'Contenu' },
  { to: '/arena/product', label: 'Produit' },
  { to: '/arena/roles', label: 'Rôles' },
  { to: '/arena/registrations', label: 'Inscriptions' },
  { to: '/arena/bank', label: 'Banque' },
  { to: '/arena/missions', label: 'Missions' },
  { to: '/arena/ranking', label: 'Classement' },
  { to: '/arena/resilience', label: 'Contrôle' },
];

export function ArenaTabs() {
  return (
    <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
      {LINKS.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          className={({ isActive }) =>
            cn(
              'shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors duration-200',
              isActive
                ? 'bg-[#1A1A2E] text-white dark:bg-white dark:text-[#1A1A2E]'
                : 'bg-surface text-muted hover:bg-surfaceMuted hover:text-foreground',
            )
          }
        >
          {link.label}
        </NavLink>
      ))}
    </div>
  );
}
