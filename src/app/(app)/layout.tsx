import { redirect } from 'next/navigation';
import Sidebar, { type NavItem } from '@/components/Sidebar';
import Topbar from '@/components/Topbar';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { getDict, getLocale } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const dict = getDict();
  const locale = getLocale();

  const items: NavItem[] = [{ href: '/dashboard', label: dict.dashboard, icon: 'grid' }];
  if (can(user, PERMISSIONS.clientsRead)) items.push({ href: '/clients', label: dict.clients, icon: 'briefcase' });
  if (can(user, PERMISSIONS.employeesRead)) items.push({ href: '/employees', label: dict.employees, icon: 'users' });
  if (can(user, PERMISSIONS.tasksRead) || can(user, PERMISSIONS.tasksReadOwn))
    items.push({ href: '/tasks', label: dict.tasks, icon: 'check' });
  if (can(user, PERMISSIONS.settingsManage))
    items.push({ href: '/settings', label: dict.settings, icon: 'settings' });

  const supabase = createClient();
  const [{ count }, { data: openLog }] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .is('read_at', null),
    supabase
      .from('task_time_logs')
      .select('task_id, started_at, tasks(title)')
      .eq('user_id', user.id)
      .is('ended_at', null)
      .maybeSingle()
  ]);

  const runningTask = openLog
    ? {
        id: openLog.task_id as string,
        title: ((openLog.tasks as unknown) as { title?: string } | null)?.title ?? 'مهمة',
        startedAt: openLog.started_at as string
      }
    : null;

  return (
    <div className="flex min-h-screen">
      <Sidebar items={items} appName={dict.appName} appSub={dict.appSub} collapseLabel={dict.appSub} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={dict.appName}
          username={user.fullName}
          roleLabel={locale === 'ar' ? user.roleNameAr : user.roleNameEn}
          notificationCount={count ?? 0}
          locale={locale}
          runningTask={runningTask}
          labels={{
            notifications: dict.notifications,
            logout: dict.logout,
            light: dict.lightMode,
            dark: dict.darkMode,
            language: dict.language
          }}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>
      </div>
    </div>
  );
}
