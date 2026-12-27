import Link from 'next/link';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { getDict } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { Badge, ButtonLink, EmptyState, Notice, PageHeader } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '@/lib/errors';

export const dynamic = 'force-dynamic';

const priorityTone = { low: 'neutral', medium: 'blue', high: 'amber', urgent: 'red' } as const;
const priorityLabel = { low: 'منخفضة', medium: 'متوسطة', high: 'عالية', urgent: 'عاجلة' } as const;

export default async function TasksPage({
  searchParams
}: {
  searchParams: { scope?: string; status?: string; client?: string; err?: string; ok?: string };
}) {
  const dict = getDict();
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.tasksRead) && !can(user, PERMISSIONS.tasksReadOwn)) {
    return <p className="card p-6 text-sm text-ink-2">{dict.noPermission}</p>;
  }

  const supabase = createClient();
  const scope = searchParams.scope ?? 'mine';

  const { data: statuses } = await supabase
    .from('task_statuses')
    .select('key, name_ar, color')
    .eq('is_active', true)
    .order('sort_order');

  let ids: string[] | null = null;
  if (scope === 'mine') {
    const { data: mine } = await supabase
      .from('task_assignees')
      .select('task_id')
      .eq('user_id', user?.id ?? '');
    ids = (mine ?? []).map((row) => row.task_id);
    if (ids.length === 0) ids = ['00000000-0000-0000-0000-000000000000'];
  }

  let query = supabase
    .from('tasks')
    .select(
      'id, title, status_key, priority, deadline, created_at, clients(company_name, name), task_assignees(users!task_assignees_user_id_fkey(full_name))'
    )
    .is('deleted_at', null)
    .order('deadline', { ascending: true, nullsFirst: false })
    .limit(200);

  if (ids) query = query.in('id', ids);
  if (searchParams.status && searchParams.status !== 'all') query = query.eq('status_key', searchParams.status);
  if (searchParams.client) query = query.eq('client_id', searchParams.client);

  const { data: tasks } = await query;
  const error = errorMessage(searchParams.err);

  return (
    <div>
      <PageHeader
        title={dict.tasks}
        action={can(user, PERMISSIONS.tasksWrite) ? <ButtonLink href="/tasks/new">+ مهمة جديدة</ButtonLink> : null}
      />

      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
      {searchParams.ok === 'archived' ? <div className="mb-4"><Notice tone="ok">تم أرشفة المهمة.</Notice></div> : null}

      <form action="/tasks" className="mb-4 flex flex-wrap gap-2">
        <select name="scope" defaultValue={scope} className="field max-w-[180px]">
          <option value="mine">مهامي</option>
          {can(user, PERMISSIONS.tasksRead) ? <option value="all">كل المهام</option> : null}
        </select>
        <select name="status" defaultValue={searchParams.status ?? 'all'} className="field max-w-[180px]">
          <option value="all">كل الحالات</option>
          {(statuses ?? []).map((status) => (
            <option key={status.key} value={status.key}>{status.name_ar}</option>
          ))}
        </select>
        <button type="submit" className="btn btn-ghost">تصفية</button>
      </form>

      {!tasks || tasks.length === 0 ? (
        <EmptyState text={dict.emptyTasks} />
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => {
            const status = (statuses ?? []).find((row) => row.key === task.status_key);
            const assignees = ((task.task_assignees ?? []) as { users: { full_name?: string } | null }[])
              .map((row) => row.users?.full_name)
              .filter(Boolean)
              .join('، ');
            const overdue =
              task.deadline &&
              new Date(task.deadline).getTime() < Date.now() &&
              task.status_key !== 'completed' &&
              task.status_key !== 'cancelled';

            return (
              <Link
                key={task.id}
                href={`/tasks/${task.id}`}
                className="card flex flex-wrap items-center gap-3 p-4 hover:shadow-sm"
              >
                <span className="flex-1 font-semibold">{task.title}</span>
                <span className="text-xs text-ink-2">
                  {(task.clients as { company_name?: string; name?: string } | null)?.company_name ??
                    (task.clients as { name?: string } | null)?.name ??
                    ''}
                </span>
                <Badge tone={priorityTone[task.priority as keyof typeof priorityTone] ?? 'neutral'}>
                  {priorityLabel[task.priority as keyof typeof priorityLabel] ?? task.priority}
                </Badge>
                <Badge tone="neutral">{status?.name_ar ?? task.status_key}</Badge>
                <span className={`text-xs tabular-nums ${overdue ? 'font-bold text-red-600' : 'text-ink-2'}`}>
                  {formatDateTime(task.deadline)}
                </span>
                <span className="hidden text-xs text-ink-3 sm:block">{assignees}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
