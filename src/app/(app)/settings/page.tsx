import { redirect } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Notice, PageHeader } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import {
  addDepartmentAction,
  addJobTitleAction,
  addTaskStatusAction,
  archiveDepartmentAction,
  archiveJobTitleAction,
  renameDepartmentAction,
  renameTaskStatusAction
} from './actions';

export const dynamic = 'force-dynamic';

export default async function SettingsPage({ searchParams }: { searchParams: { err?: string; ok?: string } }) {
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.settingsManage)) redirect('/dashboard?err=forbidden');

  const supabase = createClient();
  const [{ data: departments }, { data: jobTitles }, { data: statuses }] = await Promise.all([
    supabase.from('departments').select('id, name_ar').is('deleted_at', null).order('name_ar'),
    supabase.from('job_titles').select('id, name_ar, departments(name_ar)').is('deleted_at', null).order('name_ar'),
    supabase.from('task_statuses').select('key, name_ar, sort_order, is_terminal').order('sort_order')
  ]);

  const error = errorMessage(searchParams.err);

  return (
    <div className="space-y-5">
      <PageHeader title="الإعدادات" subtitle="الأقسام والمسميات وحالات المهام — كلها قابلة للتعديل." />
      {error ? <Notice>{error}</Notice> : null}
      {searchParams.ok ? <Notice tone="ok">تم الحفظ.</Notice> : null}

      <section className="card p-5">
        <h3 className="mb-3 font-bold">الأقسام</h3>
        <ul className="space-y-2">
          {(departments ?? []).map((department) => (
            <li key={department.id} className="flex flex-wrap items-center gap-2">
              <form action={renameDepartmentAction} className="flex flex-1 items-center gap-2">
                <input type="hidden" name="department_id" value={department.id} />
                <input name="name_ar" defaultValue={department.name_ar} className="field max-w-xs" />
                <button type="submit" className="text-xs font-semibold text-brand-700 hover:underline">حفظ</button>
              </form>
              <form action={archiveDepartmentAction}>
                <input type="hidden" name="department_id" value={department.id} />
                <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">أرشفة</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addDepartmentAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-[var(--line)] pt-3">
          <input name="name_ar" required placeholder="اسم القسم" className="field max-w-xs" />
          <input name="name_en" placeholder="English name" dir="ltr" className="field max-w-xs" />
          <button type="submit" className="btn btn-ghost">إضافة قسم</button>
        </form>
      </section>

      <section className="card p-5">
        <h3 className="mb-3 font-bold">المسميات الوظيفية</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {(jobTitles ?? []).map((title) => (
            <li key={title.id} className="flex items-center gap-2 text-sm">
              <span className="flex-1 font-semibold">{title.name_ar}</span>
              <span className="text-xs text-ink-2">
                {(title.departments as { name_ar?: string } | null)?.name_ar ?? ''}
              </span>
              <form action={archiveJobTitleAction}>
                <input type="hidden" name="job_title_id" value={title.id} />
                <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">أرشفة</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addJobTitleAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-[var(--line)] pt-3">
          <input name="name_ar" required placeholder="المسمى" className="field max-w-xs" />
          <select name="department_id" defaultValue="" className="field max-w-xs">
            <option value="">بدون قسم</option>
            {(departments ?? []).map((department) => (
              <option key={department.id} value={department.id}>{department.name_ar}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-ghost">إضافة مسمى</button>
        </form>
      </section>

      <section className="card p-5">
        <h3 className="mb-3 font-bold">حالات المهام</h3>
        <ul className="space-y-2">
          {(statuses ?? []).map((status) => (
            <li key={status.key} className="flex flex-wrap items-center gap-2">
              <form action={renameTaskStatusAction} className="flex flex-1 items-center gap-2">
                <input type="hidden" name="key" value={status.key} />
                <input name="name_ar" defaultValue={status.name_ar} className="field max-w-xs" />
                <button type="submit" className="text-xs font-semibold text-brand-700 hover:underline">حفظ</button>
              </form>
              <span className="text-xs text-ink-3" dir="ltr">{status.key}</span>
              {status.is_terminal ? <span className="text-xs text-ink-3">نهائية</span> : null}
            </li>
          ))}
        </ul>
        <form action={addTaskStatusAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-[var(--line)] pt-3">
          <input name="key" required placeholder="key (english)" dir="ltr" className="field max-w-[160px]" />
          <input name="name_ar" required placeholder="الاسم بالعربي" className="field max-w-[180px]" />
          <input name="color" type="color" defaultValue="#64748b" className="h-10 w-14 rounded border border-[var(--line)]" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_terminal" className="h-4 w-4" />
            حالة نهائية
          </label>
          <button type="submit" className="btn btn-ghost">إضافة حالة</button>
        </form>
      </section>
    </div>
  );
}
