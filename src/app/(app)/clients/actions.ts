'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { nullable, num, str } from '@/lib/form';

async function requireWrite() {
  const user = await getSessionUser();
  if (!user || !can(user, PERMISSIONS.clientsWrite)) return null;
  return user;
}

function payloadFrom(fd: FormData) {
  return {
    name: str(fd, 'name'),
    company_name: nullable(fd, 'company_name'),
    contact_person: nullable(fd, 'contact_person'),
    phone: nullable(fd, 'phone'),
    email: nullable(fd, 'email'),
    business_category: nullable(fd, 'business_category'),
    contract_start: nullable(fd, 'contract_start'),
    contract_end: nullable(fd, 'contract_end'),
    monthly_value: num(fd, 'monthly_value'),
    account_manager_id: nullable(fd, 'account_manager_id'),
    status: str(fd, 'status') || 'active',
    notes: nullable(fd, 'notes')
  };
}

export async function createClientAction(fd: FormData) {
  const user = await requireWrite();
  if (!user) redirect('/clients?err=forbidden');

  const payload = payloadFrom(fd);
  if (!payload.name) redirect('/clients/new?err=required');

  const supabase = createClient();
  const { data, error } = await supabase
    .from('clients')
    .insert({ ...payload, created_by: user.id })
    .select('id')
    .single();

  if (error || !data) redirect('/clients/new?err=save_failed');

  revalidatePath('/clients');
  redirect(`/clients/${data.id}`);
}

export async function updateClientAction(fd: FormData) {
  const user = await requireWrite();
  const id = str(fd, 'client_id');
  if (!user) redirect(`/clients/${id}?err=forbidden`);

  const payload = payloadFrom(fd);
  if (!payload.name) redirect(`/clients/${id}/edit?err=required`);

  const supabase = createClient();
  const { error } = await supabase.from('clients').update(payload).eq('id', id);
  if (error) redirect(`/clients/${id}/edit?err=save_failed`);

  revalidatePath(`/clients/${id}`);
  revalidatePath('/clients');
  redirect(`/clients/${id}?ok=saved`);
}

export async function softDeleteClientAction(fd: FormData) {
  const user = await requireWrite();
  const id = str(fd, 'client_id');
  if (!user) redirect(`/clients/${id}?err=forbidden`);

  const supabase = createClient();
  const { error } = await supabase
    .from('clients')
    .update({ deleted_at: new Date().toISOString(), status: 'completed' })
    .eq('id', id);
  if (error) redirect(`/clients/${id}?err=save_failed`);

  revalidatePath('/clients');
  redirect('/clients?ok=deleted');
}

export async function addTeamMemberAction(fd: FormData) {
  const user = await requireWrite();
  const clientId = str(fd, 'client_id');
  if (!user) redirect(`/clients/${clientId}?err=forbidden`);

  const userId = str(fd, 'user_id');
  if (!userId) redirect(`/clients/${clientId}?tab=team&err=required`);

  const supabase = createClient();
  const { error } = await supabase
    .from('client_team_members')
    .upsert({ client_id: clientId, user_id: userId, role_in_client: nullable(fd, 'role_in_client') });
  if (error) redirect(`/clients/${clientId}?tab=team&err=save_failed`);

  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}?tab=team&ok=saved`);
}

export async function removeTeamMemberAction(fd: FormData) {
  const user = await requireWrite();
  const clientId = str(fd, 'client_id');
  if (!user) redirect(`/clients/${clientId}?err=forbidden`);

  const supabase = createClient();
  const { error } = await supabase
    .from('client_team_members')
    .delete()
    .eq('client_id', clientId)
    .eq('user_id', str(fd, 'user_id'));
  if (error) redirect(`/clients/${clientId}?tab=team&err=save_failed`);

  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}?tab=team&ok=removed`);
}

export async function uploadClientFileAction(fd: FormData) {
  const user = await requireWrite();
  const clientId = str(fd, 'client_id');
  if (!user) redirect(`/clients/${clientId}?err=forbidden`);

  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) {
    redirect(`/clients/${clientId}?tab=files&err=required`);
  }

  const supabase = createClient();
  const safeName = file.name.replace(/[^\w.\-\u0600-\u06FF]+/g, '_');
  const path = `clients/${clientId}/${randomUUID()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from('attachments')
    .upload(path, file, { contentType: file.type || 'application/octet-stream' });
  if (uploadError) redirect(`/clients/${clientId}?tab=files&err=save_failed`);

  const { error } = await supabase.from('attachments').insert({
    entity_type: 'client',
    entity_id: clientId,
    drive_file_id: path,
    name: file.name,
    mime_type: file.type || null,
    size_bytes: file.size,
    uploaded_by: user.id
  });
  if (error) redirect(`/clients/${clientId}?tab=files&err=save_failed`);

  revalidatePath(`/clients/${clientId}`);
  redirect(`/clients/${clientId}?tab=files&ok=uploaded`);
}
