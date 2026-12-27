import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Badge, ButtonLink, EmptyState, Notice } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import {
  addTeamMemberAction,
  removeTeamMemberAction,
  softDeleteClientAction,
  uploadClientFileAction
} from '../actions';

export const dynamic = 'force-dynamic';

const tabs = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'tasks', label: 'المهام' },
  { key: 'team', label: 'الفريق' },
  { key: 'files', label: 'الملفات' }
];

export default async function ClientProfilePage({
  params,
  searchParams
}: {
  params: { id: string };
  searchParams: { tab?: string; err?: string; ok?: string };
}) {
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.clientsRead)) {
    return <p className="card p-6 text-sm text-ink-2">مالكش صلاحية على العملاء.</p>;
  }

  const supabase = createClient();
  const { data: client } = await supabase.from('clients').select('*').eq('id', params.id).maybeSingle();
  if (!client) notFound();

  const tab = searchParams.tab ?? 'overview';
  const error = errorMessage(searchParams.err);
  const canWrite = can(user, PERMISSIONS.clientsWrite);

  const { data: manager } = client.account_manager_id
    ? await supabase.from('users').select('full_name').eq('id', client.account_manager_id).maybeSingle()
    : { data: null };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/clients" className="text-xs font-semibold text-ink-3 hover:text-ink">
            ← العملاء
          </Link>
          <h2 className="mt-1 text-xl font-bold md:text-2xl">{client.company_name || client.name}</h2>
          <p className="text-sm text-ink-2">{client.company_name ? client.name : client.business_category}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={client.status === 'active' ? 'green' : client.status === 'paused' ? 'amber' : 'neutral'}>
            {client.status === 'active' ? 'نشط' : client.status === 'paused' ? 'متوقف' : 'منتهي'}
          </Badge>
          {canWrite ? <ButtonLink href={`/clients/${client.id}/edit`} variant="ghost">تعديل</ButtonLink> : null}
          {canWrite ? <ButtonLink href={`/tasks/new?client=${client.id}`} variant="ghost">+ مهمة للعميل</ButtonLink> : null}
        </div>
      </div>

      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
      {searchParams.ok ? <div className="mb-4"><Notice tone="ok">تم الحفظ.</Notice></div> : null}

      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-[var(--line)]">
        {tabs.map((item) => (
          <Link
            key={item.key}
            href={`/clients/${client.id}?tab=${item.key}`}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${
              tab === item.key
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-ink-2 hover:text-ink'
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {tab === 'overview' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-5">
            <h3 className="mb-3 font-bold">بيانات الحساب</h3>
            <dl className="space-y-2 text-sm">
              <Row label="الشخص المسؤول" value={client.contact_person} />
              <Row label="الموبايل" value={client.phone} ltr />
              <Row label="الإيميل" value={client.email} ltr />
              <Row label="مجال البيزنس" value={client.business_category} />
              <Row label="مسؤول الحساب" value={manager?.full_name ?? null} />
            </dl>
          </div>
          <div className="card p-5">
            <h3 className="mb-3 font-bold">العقد</h3>
            <dl className="space-y-2 text-sm">
              <Row label="بداية العقد" value={formatDate(client.contract_start)} />
              <Row label="نهاية العقد" value={formatDate(client.contract_end)} />
              <Row label="الاشتراك الشهري" value={formatMoney(client.monthly_value)} />
              <Row label="تاريخ الإضافة" value={formatDateTime(client.created_at)} />
            </dl>
          </div>
          {client.notes ? (
            <div className="card p-5 md:col-span-2">
              <h3 className="mb-2 font-bold">ملاحظات</h3>
              <p className="whitespace-pre-line text-sm text-ink-2">{client.notes}</p>
            </div>
          ) : null}
          {canWrite ? (
            <div className="card border-red-200 p-5 md:col-span-2">
              <h3 className="mb-1 font-bold">أرشفة العميل</h3>
              <p className="mb-3 text-sm text-ink-2">
                الأرشفة بتخفي العميل من القوائم من غير ما تمسح تاريخه أو مهامه.
              </p>
              <form action={softDeleteClientAction}>
                <input type="hidden" name="client_id" value={client.id} />
                <button type="submit" className="btn btn-ghost text-red-600">أرشفة</button>
              </form>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'tasks' ? <ClientTasks clientId={client.id} /> : null}
      {tab === 'team' ? <ClientTeam clientId={client.id} canWrite={canWrite} /> : null}
      {tab === 'files' ? <ClientFiles clientId={client.id} canWrite={canWrite} /> : null}
    </div>
  );
}

function Row({ label, value, ltr }: { label: string; value?: string | null; ltr?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[var(--line)] pb-2 last:border-0">
      <dt className="text-ink-2">{label}</dt>
      <dd className="font-semibold" dir={ltr ? 'ltr' : undefined}>
        {value && value !== '—' ? value : '—'}
      </dd>
    </div>
  );
}

async function ClientTasks({ clientId }: { clientId: string }) {
  const supabase = createClient();
  const { data: tasks } = await supabase
    .from('tasks')
    .select('id, title, status_key, priority, deadline, task_statuses(name_ar)')
    .eq('client_id', clientId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(100);

  if (!tasks || tasks.length === 0) return <EmptyState text="مفيش مهام على العميل ده لسه." />;

  return (
    <div className="card divide-y divide-[var(--line)]">
      {tasks.map((task) => (
        <Link key={task.id} href={`/tasks/${task.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-surface-2">
          <span className="flex-1 font-semibold">{task.title}</span>
          <span className="text-xs text-ink-2">
            {(task.task_statuses as { name_ar?: string } | null)?.name_ar ?? task.status_key}
          </span>
          <span className="text-xs tabular-nums text-ink-2">{formatDate(task.deadline)}</span>
        </Link>
      ))}
    </div>
  );
}

async function ClientTeam({ clientId, canWrite }: { clientId: string; canWrite: boolean }) {
  const supabase = createClient();
  const [{ data: members }, { data: people }] = await Promise.all([
    supabase
      .from('client_team_members')
      .select('user_id, role_in_client, users(full_name, username)')
      .eq('client_id', clientId),
    supabase.from('users').select('id, full_name').is('deleted_at', null).order('full_name')
  ]);

  const assigned = new Set((members ?? []).map((m) => m.user_id));

  return (
    <div className="space-y-4">
      {!members || members.length === 0 ? (
        <EmptyState text="مفيش حد من الفريق متخصص على العميل ده." />
      ) : (
        <div className="card divide-y divide-[var(--line)]">
          {members.map((member) => (
            <div key={member.user_id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="flex-1 font-semibold">
                {(member.users as { full_name?: string } | null)?.full_name ?? '—'}
              </span>
              <span className="text-xs text-ink-2">{member.role_in_client ?? '—'}</span>
              {canWrite ? (
                <form action={removeTeamMemberAction}>
                  <input type="hidden" name="client_id" value={clientId} />
                  <input type="hidden" name="user_id" value={member.user_id} />
                  <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">
                    إزالة
                  </button>
                </form>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {canWrite ? (
        <form action={addTeamMemberAction} className="card flex flex-wrap items-end gap-3 p-4">
          <input type="hidden" name="client_id" value={clientId} />
          <label className="block space-y-1.5">
            <span className="block text-sm font-semibold text-ink-2">إضافة موظف</span>
            <select name="user_id" required className="field min-w-[200px]">
              <option value="">اختار…</option>
              {(people ?? [])
                .filter((person) => !assigned.has(person.id))
                .map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.full_name}
                  </option>
                ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="block text-sm font-semibold text-ink-2">دوره على الحساب</span>
            <input name="role_in_client" placeholder="مصمم / مونتير / كاتب" className="field" />
          </label>
          <button type="submit" className="btn btn-primary">إضافة</button>
        </form>
      ) : null}
    </div>
  );
}

async function ClientFiles({ clientId, canWrite }: { clientId: string; canWrite: boolean }) {
  const supabase = createClient();
  const { data: files } = await supabase
    .from('attachments')
    .select('id, name, size_bytes, drive_file_id, created_at')
    .eq('entity_type', 'client')
    .eq('entity_id', clientId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  const withLinks = await Promise.all(
    (files ?? []).map(async (file) => {
      if (!file.drive_file_id) return { ...file, url: null as string | null };
      const { data } = await supabase.storage.from('attachments').createSignedUrl(file.drive_file_id, 3600);
      return { ...file, url: data?.signedUrl ?? null };
    })
  );

  return (
    <div className="space-y-4">
      {withLinks.length === 0 ? (
        <EmptyState text="مفيش ملفات على العميل ده." />
      ) : (
        <div className="card divide-y divide-[var(--line)]">
          {withLinks.map((file) => (
            <div key={file.id} className="flex flex-wrap items-center gap-3 p-4">
              <span className="flex-1 font-semibold">{file.name}</span>
              <span className="text-xs text-ink-2">
                {Math.max(1, Math.round(Number(file.size_bytes ?? 0) / 1024))} ك.ب
              </span>
              {file.url ? (
                <a href={file.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-700 hover:underline">
                  تحميل
                </a>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {canWrite ? (
        <form action={uploadClientFileAction} className="card flex flex-wrap items-end gap-3 p-4">
          <input type="hidden" name="client_id" value={clientId} />
          <label className="block flex-1 space-y-1.5">
            <span className="block text-sm font-semibold text-ink-2">رفع ملف</span>
            <input type="file" name="file" required className="field" />
          </label>
          <button type="submit" className="btn btn-primary">رفع</button>
        </form>
      ) : null}
    </div>
  );
}
