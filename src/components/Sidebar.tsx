'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BriefcaseIcon, CheckSquareIcon, GridIcon, MenuIcon, SettingsIcon, UsersIcon } from './icons';

export type NavItem = {
  href: string;
  label: string;
  icon: 'grid' | 'briefcase' | 'users' | 'check' | 'settings';
};

const iconMap = {
  grid: GridIcon,
  briefcase: BriefcaseIcon,
  users: UsersIcon,
  check: CheckSquareIcon,
  settings: SettingsIcon
};

export default function Sidebar({
  items,
  appName,
  appSub,
  collapseLabel
}: {
  items: NavItem[];
  appName: string;
  appSub: string;
  collapseLabel: string;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem('mas_sidebar') === 'collapsed');
  }, []);

  function toggle() {
    setCollapsed((value) => {
      const next = !value;
      localStorage.setItem('mas_sidebar', next ? 'collapsed' : 'open');
      return next;
    });
  }

  return (
    <aside
      className={`hidden shrink-0 border-e border-[var(--line)] bg-[var(--card)] transition-[width] duration-200 md:flex md:flex-col ${
        collapsed ? 'w-[76px]' : 'w-[248px]'
      }`}
    >
      <div className="flex h-16 items-center gap-3 px-4">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">
          م
        </div>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-tight">{appName}</p>
            <p className="truncate text-xs text-ink-2">{appSub}</p>
          </div>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 px-2 py-3">
        {items.map((item) => {
          const Icon = iconMap[item.icon];
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                active
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200'
                  : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
              }`}
            >
              <Icon />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={toggle}
        aria-label={collapseLabel}
        aria-expanded={!collapsed}
        className="m-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-2 hover:bg-surface-2 hover:text-ink"
      >
        <MenuIcon />
        {!collapsed ? <span className="truncate">{collapseLabel}</span> : null}
      </button>
    </aside>
  );
}
