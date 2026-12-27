import { getDict } from '@/lib/i18n';
import { getSessionUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card p-4">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const dict = getDict();
  const user = await getSessionUser();
  const supabase = createClient();

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const [clients, employees, activeTasks, overdue, completed, hours] = await Promise.all([
    supabase.from('clients').select('id', { count: 'exact', head: true }).eq('status', 'active').is('deleted_at', null),
    supabase.from('users').select('id', { count: 'exact', head: true }).eq('employment_status', 'active').is('deleted_at', null),
    supabase.from('tasks').select('id', { count: 'exact', head: true }).in('status_key', ['todo', 'in_progress', 'under_review']).is('deleted_at', null),
    supabase.from('tasks').select('id', { count: 'exact', head: true }).lt('deadline', new Date().toISOString()).not('status_key', 'in', '(completed,cancelled)').is('deleted_at', null),
    supabase.from('tasks').select('id', { count: 'exact', head: true }).eq('status_key', 'completed').is('deleted_at', null),
    supabase
      .from('task_time_logs')
      .select('duration_seconds')
      .eq('user_id', user?.id ?? '')
      .gte('started_at', monthStart)
  ]);

  const hoursTotal = (hours.data ?? []).reduce((sum, row) => sum + Number(row.duration_seconds ?? 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold md:text-2xl">{dict.dashboard}</h2>
        <p className="mt-1 text-sm text-ink-2">{dict.shellNotice}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label={dict.activeClients} value={clients.count ?? 0} />
        <Stat label={dict.activeEmployees} value={employees.count ?? 0} />
        <Stat label={dict.activeTasks} value={activeTasks.count ?? 0} />
        <Stat label={dict.overdueTasks} value={overdue.count ?? 0} />
        <Stat label={dict.completedTasks} value={completed.count ?? 0} />
        <Stat label={dict.hoursThisMonth} value={(hoursTotal / 3600).toFixed(1)} />
      </div>
    </div>
  );
}
