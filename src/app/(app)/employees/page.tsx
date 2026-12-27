import Link from 'next/link';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { getDict } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { Badge, ButtonLink, EmptyState, Notice, PageHeader } from '@/components/ui';
import { formatHours } from '@/lib/format';
import { loadWorkload } from '@/lib/stats';
import { errorMessage } from '@/lib/errors';

export const dynamic = 'force-dynamic';

export default async function EmployeesPage({ searchParams }: { searchParams: { err?: string; ok?: string } }) {
  const dict = getDict();
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.employeesRead)) {
    return <p className="card p-6 text-sm text-ink-2">{dict.noPermission}</p>;
  }

  const supabase = createClient();
  const [{ data: people }, workload] = await Promise.all([
    supabase
      .from('users')
      .select('id, full_name, username, employment_status, avatar_url, departments(name_ar), job_titles(name_ar), roles(name_ar)')
      .is('deleted_at', null)
      .order('full_name')
      .limit(300),
    loadWorkload(supabase)
  ]);

  const error = errorMessage(searchParams.err);

  return (
    <div>
      <PageHeader
        title={dict.employees}
        subtitle="كل موظف بكارته: شغله الحالي، مهامه، وساعاته الشهر ده."
        action={can(user, PERMISSIONS.usersManage) ? <ButtonLink href="/employees/new">+ موظف جديد</ButtonLink> : null}
      />

      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
      {searchParams.ok === 'archived' ? <div className="mb-4"><Notice tone="ok">تم أرشفة الموظف.</Notice></div> : null}

      {!people || people.length === 0 ? (
        <EmptyState text={dict.emptyEmployees} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((person) => {
            const stats = workload.get(person.id);
            const suspended = person.employment_status !== 'active';
            return (
              <Link
                key={person.id}
                href={`/employees/${person.id}`}
                className="card p-4 transition-shadow hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                    {person.full_name.slice(0, 1)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{person.full_name}</p>
                    <p className="truncate text-xs text-ink-2">
                      {(person.job_titles as { name_ar?: string } | null)?.name_ar ?? '—'}
                      {' · '}
                      {(person.departments as { name_ar?: string } | null)?.name_ar ?? '—'}
                    </p>
                  </div>
                  {suspended ? <Badge tone="amber">موقوف</Badge> : null}
                </div>

                <div className="mt-3 grid grid-cols-4 gap-1 text-center">
                  <Metric label="مهام" value={stats?.assigned ?? 0} />
                  <Metric label="شغال" value={stats?.inProgress ?? 0} />
                  <Metric label="خلص" value={stats?.completed ?? 0} />
                  <Metric label="متأخر" value={stats?.overdue ?? 0} danger={(stats?.overdue ?? 0) > 0} />
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[var(--line)] pt-2 text-xs text-ink-2">
                  <span>ساعات الشهر: {formatHours(stats?.hoursSeconds ?? 0)}</span>
                  <span className="truncate ps-2 font-semibold text-brand-700">
                    {stats?.currentTask ? `شغال على: ${stats.currentTask.title}` : 'مفيش تايمر شغال'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="rounded-lg bg-surface-2 py-1.5">
      <p className={`text-base font-bold tabular-nums ${danger ? 'text-red-600' : ''}`}>{value}</p>
      <p className="text-[11px] text-ink-2">{label}</p>
    </div>
  );
}
