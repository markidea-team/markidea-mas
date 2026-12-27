import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Badge, Field, Notice } from '@/components/ui';
import { formatDate, formatDateTime, formatHours } from '@/lib/format';
import { loadWorkload } from '@/lib/stats';
import { errorMessage } from '@/lib/errors';
import {
  resetPasswordAction,
  setPermissionAction,
  setRoleAction,
  softDeleteEmployeeAction,
  toggleEmploymentAction,
  updateEmployeeAction
} from '../actions';

export const dynamic = 'force-dynamic';

export default async function EmployeeProfilePage({
  params,
  searchParams
}: {
  params: { id: string };
  searchParams: { err?: string; ok?: string };
}) {
  const viewer = await getSessionUser();
  const supabase = createClient();

  const canSee = viewer?.id === params.id || can(viewer, PERMISSIONS.employeesRead);
  if (!canSee) return <p className="card p-6 text-sm text-ink-2">مالكش صلاحية على الصفحة دي.</p>;

  const { data: person } = await supabase
    .from('users')
    .select('*, roles(key, name_ar), departments(name_ar), job_titles(name_ar)')
    .eq('id', params.id)
    .maybeSingle();
  if (!person) notFound();

  const isAdmin = can(viewer, PERMISSIONS.usersManage);
  const canEdit = can(viewer, PERMISSIONS.employeesWrite);

  const [{ data: departments }, { data: jobTitles }, { data: leaders }, { data: roles }, { data: tasks }, workload] =
    await Promise.all([
      supabase.from('departments').select('id, name_ar').is('deleted_at', null).order('name_ar'),
      supabase.from('job_titles').select('id, name_ar').is('deleted_at', null).order('name_ar'),
      supabase.from('users').select('id, full_name').is('deleted_at', null).order('full_name'),
      supabase.from('roles').select('key, name_ar').order('rank', { ascending: false }),
      supabase
        .from('task_assignees')
        .select('tasks(id, title, status_key, deadline, deleted_at)')
        .eq('user_id', params.id)
        .limit(50),
      loadWorkload(supabase)
    ]);

  const stats = workload.get(params.id);
  const error = errorMessage(searchParams.err);
  const roleKey = (person.roles as { key?: string } | null)?.key ?? 'employee';

  return (
    <div className="space-y-5">
      <div>
        <Link href="/employees" className="text-xs font-semibold text-ink-3 hover:text-ink">
          ← الموظفين
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold md:text-2xl">{person.full_name}</h2>
          <Badge tone={person.employment_status === 'active' ? 'green' : 'amber'}>
            {person.employment_status === 'active' ? 'شغال' : person.employment_status === 'suspended' ? 'موقوف' : 'خرج'}
          </Badge>
          <span className="text-xs text-ink-2" dir="ltr">
            @{person.username}
          </span>
        </div>
      </div>

      {error ? <Notice>{error}</Notice> : null}
      {searchParams.ok ? (
        <Notice tone="ok">
          {searchParams.ok === 'created'
            ? 'تم إنشاء الحساب. سلّم الموظف اسم المستخدم والباسورد، وهيتغيروا أول دخول.'
            : searchParams.ok === 'password'
              ? 'تم تغيير كلمة المرور.'
              : 'تم الحفظ.'}
        </Notice>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-4">
        <MiniStat label="مهام مكلف بيها" value={stats?.assigned ?? 0} />
        <MiniStat label="شغال عليها" value={stats?.inProgress ?? 0} />
        <MiniStat label="متأخرة" value={stats?.overdue ?? 0} />
        <MiniStat label="ساعات الشهر" value={formatHours(stats?.hoursSeconds ?? 0)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h3 className="mb-3 font-bold">بيانات الموظف</h3>
          {canEdit ? (
            <form action={updateEmployeeAction} className="space-y-3">
              <input type="hidden" name="user_id" value={person.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="الاسم الكامل">
                  <input name="full_name" defaultValue={person.full_name} required className="field" />
                </Field>
                <Field label="الإيميل">
                  <input name="email" type="email" dir="ltr" defaultValue={person.email ?? ''} className="field" />
                </Field>
                <Field label="الموبايل">
                  <input name="phone" dir="ltr" defaultValue={person.phone ?? ''} className="field" />
                </Field>
                <Field label="تاريخ الانضمام">
                  <input name="joined_on" type="date" defaultValue={person.joined_on ?? ''} className="field" />
                </Field>
                <Field label="القسم">
                  <select name="department_id" defaultValue={person.department_id ?? ''} className="field">
                    <option value="">—</option>
                    {(departments ?? []).map((dept) => (
                      <option key={dept.id} value={dept.id}>{dept.name_ar}</option>
                    ))}
                  </select>
                </Field>
                <Field label="المسمى الوظيفي">
                  <select name="job_title_id" defaultValue={person.job_title_id ?? ''} className="field">
                    <option value="">—</option>
                    {(jobTitles ?? []).map((title) => (
                      <option key={title.id} value={title.id}>{title.name_ar}</option>
                    ))}
                  </select>
                </Field>
                <Field label="قائد الفريق">
                  <select name="team_leader_id" defaultValue={person.team_leader_id ?? ''} className="field">
                    <option value="">—</option>
                    {(leaders ?? [])
                      .filter((leader) => leader.id !== person.id)
                      .map((leader) => (
                        <option key={leader.id} value={leader.id}>{leader.full_name}</option>
                      ))}
                  </select>
                </Field>
              </div>
              <Field label="ملاحظات">
                <textarea name="notes" rows={2} defaultValue={person.notes ?? ''} className="field" />
              </Field>
              <button type="submit" className="btn btn-primary">حفظ</button>
            </form>
          ) : (
            <dl className="space-y-2 text-sm">
              <Line label="القسم" value={(person.departments as { name_ar?: string } | null)?.name_ar} />
              <Line label="المسمى" value={(person.job_titles as { name_ar?: string } | null)?.name_ar} />
              <Line label="الدور" value={(person.roles as { name_ar?: string } | null)?.name_ar} />
              <Line label="تاريخ الانضمام" value={formatDate(person.joined_on)} />
              <Line label="آخر دخول" value={formatDateTime(person.last_login_at)} />
            </dl>
          )}
        </div>

        <div className="space-y-4">
          {isAdmin ? (
            <div className="card p-5">
              <h3 className="mb-3 font-bold">الدور</h3>
              <form action={setRoleAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="user_id" value={person.id} />
                <select name="role_key" defaultValue={roleKey} className="field max-w-[220px]">
                  {(roles ?? []).map((role) => (
                    <option key={role.key} value={role.key}>{role.name_ar}</option>
                  ))}
                </select>
                <button type="submit" className="btn btn-primary">تغيير الدور</button>
              </form>
            </div>
          ) : null}

          {isAdmin ? (
            <div className="card p-5">
              <h3 className="mb-3 font-bold">كلمة المرور</h3>
              <form action={resetPasswordAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="user_id" value={person.id} />
                <input name="password" required minLength={12} dir="ltr" placeholder="كلمة مرور جديدة (١٢ حرف+)" className="field flex-1" />
                <button type="submit" className="btn btn-ghost">تعيين</button>
              </form>
              <p className="mt-2 text-xs text-ink-3">بتتغير فورًا، والموظف مطالب يغيّرها أول دخول.</p>
            </div>
          ) : null}

          {isAdmin ? (
            <div className="card p-5">
              <h3 className="mb-3 font-bold">حالة الحساب</h3>
              <div className="flex flex-wrap gap-2">
                <form action={toggleEmploymentAction}>
                  <input type="hidden" name="user_id" value={person.id} />
                  <input type="hidden" name="employment_status" value={person.employment_status === 'active' ? 'suspended' : 'active'} />
                  <button type="submit" className="btn btn-ghost">
                    {person.employment_status === 'active' ? 'إيقاف مؤقت' : 'تفعيل'}
                  </button>
                </form>
                {person.id !== viewer?.id ? (
                  <form action={softDeleteEmployeeAction}>
                    <input type="hidden" name="user_id" value={person.id} />
                    <button type="submit" className="btn btn-ghost text-red-600">أرشفة</button>
                  </form>
                ) : null}
              </div>
              <p className="mt-2 text-xs text-ink-3">الإيقاف بيمنع الدخول من غير ما يمسح تاريخ الموظف.</p>
            </div>
          ) : null}
        </div>
      </div>

      <Permissions personId={person.id} roleKey={roleKey} isAdmin={isAdmin} />

      <div className="card p-5">
        <h3 className="mb-3 font-bold">مهامه</h3>
        {(tasks ?? []).length === 0 ? (
          <p className="text-sm text-ink-2">مفيش مهام مسندة ليه.</p>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {(tasks ?? []).map((row) => {
              const task = (row.tasks as unknown) as {
                id: string;
                title: string;
                status_key: string;
                deadline: string | null;
                deleted_at: string | null;
              } | null;
              if (!task || task.deleted_at) return null;
              return (
                <li key={task.id} className="flex items-center gap-3 py-2 text-sm">
                  <Link href={`/tasks/${task.id}`} className="flex-1 font-semibold hover:text-brand-700">
                    {task.title}
                  </Link>
                  <span className="text-xs text-ink-2">{task.status_key}</span>
                  <span className="text-xs tabular-nums text-ink-2">{formatDate(task.deadline)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-ink-2">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}

function Line({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[var(--line)] pb-2 last:border-0">
      <dt className="text-ink-2">{label}</dt>
      <dd className="font-semibold">{value || '—'}</dd>
    </div>
  );
}

async function Permissions({
  personId,
  roleKey,
  isAdmin
}: {
  personId: string;
  roleKey: string;
  isAdmin: boolean;
}) {
  const supabase = createClient();
  const [{ data: permissions }, { data: rolePerms }, { data: overrides }] = await Promise.all([
    supabase.from('permissions').select('key, label_ar, module').order('module').order('key'),
    supabase.from('role_permissions').select('permission_key, roles!inner(key)').eq('roles.key', roleKey),
    supabase.from('user_permissions').select('permission_key, effect').eq('user_id', personId)
  ]);

  const roleSet = new Set((rolePerms ?? []).map((row) => row.permission_key as string));
  const overrideMap = new Map((overrides ?? []).map((row) => [row.permission_key as string, row.effect as string]));

  return (
    <div className="card p-5">
      <h3 className="mb-1 font-bold">الصلاحيات</h3>
      <p className="mb-3 text-sm text-ink-2">
        الأصل هو صلاحيات الدور. تقدر تزوّد صلاحية لواحد بعينه أو تسحبها منه، والقرار ده بيلغي الدور.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="text-xs text-ink-2">
            <tr>
              <th className="py-2 text-start font-semibold">الصلاحية</th>
              <th className="py-2 text-start font-semibold">من الدور</th>
              <th className="py-2 text-start font-semibold">للموظف ده</th>
            </tr>
          </thead>
          <tbody>
            {(permissions ?? []).map((permission) => {
              const fromRole = roleSet.has(permission.key);
              const current = overrideMap.get(permission.key) ?? 'default';
              return (
                <tr key={permission.key} className="border-t border-[var(--line)]">
                  <td className="py-2">{permission.label_ar}</td>
                  <td className="py-2">
                    <Badge tone={fromRole ? 'green' : 'neutral'}>{fromRole ? 'مسموح' : 'ممنوع'}</Badge>
                  </td>
                  <td className="py-2">
                    {isAdmin ? (
                      <form action={setPermissionAction} className="flex items-center gap-2">
                        <input type="hidden" name="user_id" value={personId} />
                        <input type="hidden" name="permission_key" value={permission.key} />
                        <select name="effect" defaultValue={current} className="field max-w-[150px] py-1">
                          <option value="default">زي الدور</option>
                          <option value="grant">مسموح</option>
                          <option value="deny">ممنوع</option>
                        </select>
                        <button type="submit" className="text-xs font-semibold text-brand-700 hover:underline">
                          حفظ
                        </button>
                      </form>
                    ) : (
                      <Badge tone={current === 'grant' ? 'green' : current === 'deny' ? 'red' : 'neutral'}>
                        {current === 'grant' ? 'مسموح' : current === 'deny' ? 'ممنوع' : 'زي الدور'}
                      </Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
