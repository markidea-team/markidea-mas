import { redirect } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Field, Notice, PageHeader } from '@/components/ui';
import { createEmployeeAction } from '../actions';
import { errorMessage } from '@/lib/errors';

export const dynamic = 'force-dynamic';

export default async function NewEmployeePage({ searchParams }: { searchParams: { err?: string } }) {
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.usersManage)) redirect('/employees?err=forbidden');

  const supabase = createClient();
  const [{ data: departments }, { data: jobTitles }, { data: leaders }, { data: roles }] = await Promise.all([
    supabase.from('departments').select('id, name_ar').is('deleted_at', null).order('name_ar'),
    supabase.from('job_titles').select('id, name_ar, department_id').is('deleted_at', null).order('name_ar'),
    supabase.from('users').select('id, full_name').is('deleted_at', null).order('full_name'),
    supabase.from('roles').select('key, name_ar').order('rank', { ascending: false })
  ]);

  const error = errorMessage(searchParams.err);

  return (
    <div>
      <PageHeader
        title="موظف جديد"
        subtitle="بتعمل الحساب من هنا: اسم المستخدم والباسورد اللي هيدخل بيهم، والدور والصلاحيات."
      />
      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}

      <form action={createEmployeeAction} className="card space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الاسم الكامل">
            <input name="full_name" required className="field" />
          </Field>
          <Field label="اسم المستخدم" hint="حروف إنجليزي صغيرة وأرقام بس، من غير مسافات.">
            <input name="username" required dir="ltr" pattern="[a-z0-9._-]{3,32}" className="field" />
          </Field>
          <Field label="كلمة المرور" hint="١٢ حرف على الأقل. الموظف بيغيّرها أول دخول.">
            <input name="password" type="password" required minLength={12} dir="ltr" autoComplete="new-password" className="field" />
          </Field>
          <Field label="الدور">
            <select name="role_key" defaultValue="employee" className="field">
              {(roles ?? []).map((role) => (
                <option key={role.key} value={role.key}>
                  {role.name_ar}
                </option>
              ))}
            </select>
          </Field>
          <Field label="القسم">
            <select name="department_id" defaultValue="" className="field">
              <option value="">—</option>
              {(departments ?? []).map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name_ar}
                </option>
              ))}
            </select>
          </Field>
          <Field label="المسمى الوظيفي">
            <select name="job_title_id" defaultValue="" className="field">
              <option value="">—</option>
              {(jobTitles ?? []).map((title) => (
                <option key={title.id} value={title.id}>
                  {title.name_ar}
                </option>
              ))}
            </select>
          </Field>
          <Field label="قائد الفريق">
            <select name="team_leader_id" defaultValue="" className="field">
              <option value="">—</option>
              {(leaders ?? []).map((leader) => (
                <option key={leader.id} value={leader.id}>
                  {leader.full_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="تاريخ الانضمام">
            <input name="joined_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className="field" />
          </Field>
          <Field label="الإيميل (اختياري)">
            <input name="email" type="email" dir="ltr" className="field" />
          </Field>
          <Field label="الموبايل (اختياري)">
            <input name="phone" dir="ltr" className="field" />
          </Field>
        </div>

        <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-ink-2">
          الصلاحيات بتيجي من الدور، وبعد إنشاء الحساب تقدر تزوّد أو تسحب أي صلاحية لكل موظف لوحده من صفحته.
        </p>

        <button type="submit" className="btn btn-primary">إنشاء الحساب</button>
      </form>
    </div>
  );
}
