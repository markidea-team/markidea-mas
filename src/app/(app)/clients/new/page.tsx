import { redirect } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import ClientForm from '@/components/ClientForm';
import { Notice, PageHeader } from '@/components/ui';
import { createClientAction } from '../actions';
import { errorMessage } from '@/lib/errors';
import { clientFormLabels } from '@/lib/client-labels';

export const dynamic = 'force-dynamic';

export default async function NewClientPage({ searchParams }: { searchParams: { err?: string } }) {
  const user = await getSessionUser();
  if (!can(user, PERMISSIONS.clientsWrite)) redirect('/clients?err=forbidden');

  const supabase = createClient();
  const { data: people } = await supabase
    .from('users')
    .select('id, full_name')
    .is('deleted_at', null)
    .eq('employment_status', 'active')
    .order('full_name');

  const error = errorMessage(searchParams.err);

  return (
    <div>
      <PageHeader title="عميل جديد" subtitle="كل البيانات دي بتظهر في بروفايل العميل وبتتستخدم في التقارير." />
      {error ? <div className="mb-4"><Notice>{error}</Notice></div> : null}
      <ClientForm action={createClientAction} people={people ?? []} labels={clientFormLabels} />
    </div>
  );
}
