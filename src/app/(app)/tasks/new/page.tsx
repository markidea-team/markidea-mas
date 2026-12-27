import { redirect } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Field, Notice, PageHeader } from '@/components/ui';
import { createTaskAction } from '../actions';
import { errorMessage } from '@/lib/errors';

export const dynamic = 'force-dynamic';

export default async function NewTaskPage({
  searchParams
}: {
  searchParams: { client?: string; err?: string };
}) {
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.tasksWrite)) redirect('/tasks?err=forbidden');

  const supabase = createClient();
  const [{ data: clients }, { data: people }, { data: departments }, { data: statuses }] = await Promise.all([
    supabase.from('clients').select('id, name, company_name').is('deleted_at', null).order('company_name'),
    supabase.from('users').select('id, full_name').is('deleted_at', null).eq('employment_status', 'active').order('full_name'),
    supabase.from('departments').select('id, name_ar').is('deleted_at', null).order('name_ar'),
    supabase.from('task_statuses').select('key, name_ar').eq('is_active', true).order('sort_order')
  ]);

  const error = errorMessage(searchParams.err);

  return (
    <div>
      <PageHeader title="مهمة جديدة" subtitle="ممكن تسندها لأكتر من موظف، أو لقسم كامل." />
      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}

      <form action={createTaskAction} className="card space-y-4 p-5">
        <Field label="عنوان المهمة">
          <input name="title" required className="field" />
        </Field>
        <Field label="الوصف">
          <textarea name="description" rows={4} className="field" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="العميل (اختياري)">
            <select name="client_id" defaultValue={searchParams.client ?? ''} className="field">
              <option value="">—</option>
              {(clients ?? []).map((client) => (
                <option key={client.id} value={client.id}>
                  {client.company_name || client.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="الأولوية">
            <select name="priority" defaultValue="medium" className="field">
              <option value="low">منخفضة</option>
              <option value="medium">متوسطة</option>
              <option value="high">عالية</option>
              <option value="urgent">عاجلة</option>
            </select>
          </Field>
          <Field label="آخر ميعاد">
            <input name="deadline" type="datetime-local" className="field" />
          </Field>
          <Field label="الوقت المتوقع (بالدقايق)">
            <input name="estimated_minutes" type="number" min="0" step="15" className="field" />
          </Field>
          <Field label="الحالة">
            <select name="status_key" defaultValue="todo" className="field">
              {(statuses ?? []).map((status) => (
                <option key={status.key} value={status.key}>{status.name_ar}</option>
              ))}
            </select>
          </Field>
        </div>

        <fieldset className="rounded-xl border border-[var(--line)] p-4">
          <legend className="px-1 text-sm font-semibold text-ink-2">الموظفين المسؤولين</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(people ?? []).map((person) => (
              <label key={person.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="assignee_ids" value={person.id} className="h-4 w-4" />
                {person.full_name}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="rounded-xl border border-[var(--line)] p-4">
          <legend className="px-1 text-sm font-semibold text-ink-2">أقسام كاملة (اختياري)</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(departments ?? []).map((department) => (
              <label key={department.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="department_ids" value={department.id} className="h-4 w-4" />
                {department.name_ar}
              </label>
            ))}
          </div>
        </fieldset>

        <button type="submit" className="btn btn-primary">إنشاء المهمة</button>
      </form>
    </div>
  );
}
