import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { Field, Notice, PageHeader } from '@/components/ui';
import { changePasswordAction } from './actions';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  weak: 'كلمة المرور لازم ١٢ حرف على الأقل.',
  mismatch: 'التأكيد مش مطابق لكلمة المرور.',
  failed: 'الحفظ فشل. جرّب تاني.'
};

export default async function AccountPage({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  return (
    <div className="max-w-xl space-y-5">
      <PageHeader title="حسابي" subtitle="بياناتك وكلمة المرور بتاعتك." />

      {searchParams.ok === 'saved' ? <Notice tone="ok">تم تغيير كلمة المرور.</Notice> : null}
      {searchParams.err ? <Notice>{ERRORS[searchParams.err] ?? 'حصلت مشكلة. جرّب تاني.'}</Notice> : null}

      <div className="card space-y-2 p-5">
        <h3 className="font-bold">البيانات</h3>
        <p className="text-sm text-ink-2">
          الاسم: <span className="font-semibold text-ink">{user.fullName}</span>
        </p>
        <p className="text-sm text-ink-2">
          اسم المستخدم: <span dir="ltr" className="font-semibold text-ink">{user.username}</span>
        </p>
        <p className="text-sm text-ink-2">
          الدور: <span className="font-semibold text-ink">{user.roleNameAr}</span>
        </p>
        {user.mustChangePassword ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
            كلمة المرور دي جالك من الإدارة. غيّرها من تحت.
          </p>
        ) : null}
      </div>

      <form action={changePasswordAction} className="card space-y-4 p-5">
        <h3 className="font-bold">تغيير كلمة المرور</h3>
        <Field label="كلمة المرور الجديدة" hint="١٢ حرف على الأقل.">
          <input name="password" type="password" required minLength={12} dir="ltr" autoComplete="new-password" className="field" />
        </Field>
        <Field label="تأكيد كلمة المرور">
          <input name="confirm" type="password" required minLength={12} dir="ltr" autoComplete="new-password" className="field" />
        </Field>
        <button type="submit" className="btn btn-primary">حفظ كلمة المرور</button>
      </form>
    </div>
  );
}
