import Link from 'next/link';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { getDict } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { Badge, ButtonLink, EmptyState, Notice, PageHeader } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDate, formatMoney } from '@/lib/format';

export const dynamic = 'force-dynamic';

const statusTone = { active: 'green', paused: 'amber', completed: 'neutral' } as const;
const statusLabel = { active: 'نشط', paused: 'متوقف', completed: 'منتهي' } as const;

export default async function ClientsPage({
  searchParams
}: {
  searchParams: { q?: string; status?: string; err?: string; ok?: string };
}) {
  const dict = getDict();
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.clientsRead)) {
    return <p className="card p-6 text-sm text-ink-2">{dict.noPermission}</p>;
  }

  const supabase = createClient();
  let query = supabase
    .from('clients')
    .select('id, name, company_name, contact_person, status, contract_end, monthly_value, account_manager:users!clients_account_manager_id_fkey(full_name)')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(200);

  if (searchParams.q) {
    const term = searchParams.q.replace(/[%,]/g, '');
    query = query.or(`name.ilike.%${term}%,company_name.ilike.%${term}%,contact_person.ilike.%${term}%`);
  }
  if (searchParams.status && searchParams.status !== 'all') {
    query = query.eq('status', searchParams.status);
  }

  const { data: clients } = await query;
  const error = errorMessage(searchParams.err);

  return (
    <div>
      <PageHeader
        title={dict.clients}
        action={
          can(user, PERMISSIONS.clientsWrite) ? (
            <ButtonLink href="/clients/new">+ عميل جديد</ButtonLink>
          ) : null
        }
      />

      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
      {searchParams.ok === 'deleted' ? <div className="mb-4"><Notice tone="ok">تم أرشفة العميل.</Notice></div> : null}

      <form className="mb-4 flex flex-wrap gap-2" action="/clients">
        <input name="q" defaultValue={searchParams.q ?? ''} placeholder="بحث بالاسم أو الشركة" className="field max-w-xs" />
        <select name="status" defaultValue={searchParams.status ?? 'all'} className="field max-w-[160px]">
          <option value="all">كل الحالات</option>
          <option value="active">نشط</option>
          <option value="paused">متوقف</option>
          <option value="completed">منتهي</option>
        </select>
        <button type="submit" className="btn btn-ghost">بحث</button>
      </form>

      {!clients || clients.length === 0 ? (
        <EmptyState text={dict.emptyClients} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-surface-2 text-xs text-ink-2">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">العميل</th>
                <th className="px-4 py-3 text-start font-semibold">مسؤول الحساب</th>
                <th className="px-4 py-3 text-start font-semibold">الاشتراك</th>
                <th className="px-4 py-3 text-start font-semibold">نهاية العقد</th>
                <th className="px-4 py-3 text-start font-semibold">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.id} className="border-t border-[var(--line)] hover:bg-surface-2/60">
                  <td className="px-4 py-3">
                    <Link href={`/clients/${client.id}`} className="font-semibold hover:text-brand-700">
                      {client.company_name || client.name}
                    </Link>
                    {client.company_name ? (
                      <span className="block text-xs text-ink-3">{client.name}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-ink-2">
                    {(client.account_manager as { full_name?: string } | null)?.full_name ?? '—'}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{formatMoney(client.monthly_value)}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-2">{formatDate(client.contract_end)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={statusTone[client.status as keyof typeof statusTone] ?? 'neutral'}>
                      {statusLabel[client.status as keyof typeof statusLabel] ?? client.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
