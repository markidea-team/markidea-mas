import { notFound, redirect } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import ClientForm from '@/components/ClientForm';
import { Notice, PageHeader } from '@/components/ui';
import { updateClientAction } from '../../actions';
import { errorMessage } from '@/lib/errors';
import { clientFormLabels } from '@/lib/client-labels';

export const dynamic = 'force-dynamic';

export default async function EditClientPage({
  params,
  searchParams
}: {
  params: { id: string };
  searchParams: { err?: string };
}) {
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.clientsWrite)) redirect(`/clients/${params.id}?err=forbidden`);

  const supabase = createClient();
  const [{ data: client }, { data: people }] = await Promise.all([
    supabase.from('clients').select('*').eq('id', params.id).maybeSingle(),
    supabase
      .from('users')
      .select('id, full_name')
      .is('deleted_at', null)
      .eq('employment_status', 'active')
      .order('full_name')
  ]);

  if (!client) notFound();
  const error = errorMessage(searchParams.err);

  return (
    <div>
      <PageHeader title="تعديل بيانات العميل" />
      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
      <ClientForm action={updateClientAction} defaults={client} people={people ?? []} labels={clientFormLabels} />
    </div>
  );
}
