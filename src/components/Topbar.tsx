'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BellIcon, LogoutIcon, MoonIcon, SunIcon } from './icons';
import { setLocale, signOut } from '@/app/actions';
import Elapsed from './Elapsed';

export default function Topbar({
  title,
  username,
  roleLabel,
  notificationCount,
  locale,
  runningTask,
  labels
}: {
  title: string;
  username: string;
  roleLabel: string;
  notificationCount: number;
  locale: 'ar' | 'en';
  runningTask: { id: string; title: string; startedAt: string } | null;
  labels: { notifications: string; logout: string; light: string; dark: string; language: string };
}) {
  const [dark, setDark] = useState(false);

  function toggleTheme() {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('mas_theme', next ? 'dark' : 'light');
    } catch {
      /* storage can be blocked; the theme still applies for this page */
    }
    setDark(next);
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-[var(--line)] bg-[var(--card)]/95 px-4 backdrop-blur md:px-6">
      <h1 className="truncate text-base font-bold md:text-lg">{title}</h1>

      <div className="flex-1">
        {runningTask ? (
          <Link
            href={`/tasks/${runningTask.id}`}
            className="ms-auto flex w-fit max-w-full items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <span className="truncate">{runningTask.title}</span>
            <Elapsed startedAt={runningTask.startedAt} />
          </Link>
        ) : null}
      </div>

      <Link
        href="/notifications"
        aria-label={labels.notifications}
        className="relative grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
      >
        <BellIcon />
        {notificationCount > 0 ? (
          <span className="absolute -top-0.5 end-0 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {notificationCount > 9 ? '9+' : notificationCount}
          </span>
        ) : null}
      </Link>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={dark ? labels.light : labels.dark}
        className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
      >
        <span className="hidden dark:block">
          <SunIcon />
        </span>
        <span className="block dark:hidden">
          <MoonIcon />
        </span>
      </button>

      <form action={setLocale.bind(null, locale === 'ar' ? 'en' : 'ar')} className="hidden sm:block">
        <button
          type="submit"
          className="rounded-lg px-2 py-1.5 text-xs font-bold text-ink-2 hover:bg-surface-2 hover:text-ink"
        >
          {labels.language}
        </button>
      </form>

      <div className="flex items-center gap-2 border-s border-[var(--line)] ps-3">
        <Link href="/account" className="hidden text-end sm:block">
          <p className="text-sm font-semibold leading-tight hover:underline">{username}</p>
          <p className="text-xs text-ink-2">{roleLabel}</p>
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            title={labels.logout}
            aria-label={labels.logout}
            className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
          >
            <LogoutIcon />
          </button>
        </form>
      </div>
    </header>
  );
}
