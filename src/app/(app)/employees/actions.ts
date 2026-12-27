'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { nullable, str } from '@/lib/form';

const INTERNAL_DOMAIN = 'users.markidea.local';

export async function createEmployeeAction(fd: FormData) {
  const user = await getSessionUser();
  if (!user || !can(user, PERMISSIONS.usersManage)) redirect('/employees?err=forbidden');

  const username = str(fd, 'username').toLowerCase();
  const fullName = str(fd, 'full_name');
  const password = str(fd, 'password');
  const roleKey = str(fd, 'role_key') || 'employee';

  if (!username || !fullName || !password) redirect('/employees/new?err=required');
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) redirect('/employees/new?err=username_shape');
  if (password.length < 12) redirect('/employees/new?err=weak_password');

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from('users')
    .select('id')
    .ilike('username', username)
    .maybeSingle();
  if (existing) redirect('/employees/new?err=username_taken');

  const authEmail = `${username}@${INTERNAL_DOMAIN}`;
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: authEmail,
    password,
    email_confirm: true,
    user_metadata: { username, full_name: fullName }
  });
  if (authError || !created.user) redirect('/employees/new?err=save_failed');

  const { error: profileError } = await admin.rpc('svc_create_user', {
    p_id: created.user.id,
    p_username: username,
    p_auth_email: authEmail,
    p_full_name: fullName,
    p_role_key: roleKey,
    p_department_id: nullable(fd, 'department_id'),
    p_job_title_id: nullable(fd, 'job_title_id'),
    p_team_leader_id: nullable(fd, 'team_leader_id'),
    p_email: nullable(fd, 'email'),
    p_phone: nullable(fd, 'phone'),
    p_joined_on: nullable(fd, 'joined_on')
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    redirect('/employees/new?err=save_failed');
  }

  revalidatePath('/employees');
  redirect(`/employees/${created.user.id}?ok=created`);
}

export async function updateEmployeeAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'user_id');
  if (!user || !can(user, PERMISSIONS.employeesWrite)) redirect(`/employees/${id}?err=forbidden`);

  const supabase = createClient();
  const { error } = await supabase
    .from('users')
    .update({
      full_name: str(fd, 'full_name'),
      email: nullable(fd, 'email'),
      phone: nullable(fd, 'phone'),
      department_id: nullable(fd, 'department_id'),
      job_title_id: nullable(fd, 'job_title_id'),
      team_leader_id: nullable(fd, 'team_leader_id'),
      joined_on: nullable(fd, 'joined_on'),
      notes: nullable(fd, 'notes')
    })
    .eq('id', id);

  if (error) redirect(`/employees/${id}?err=save_failed`);
  revalidatePath(`/employees/${id}`);
  redirect(`/employees/${id}?ok=saved`);
}

export async function setRoleAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'user_id');
  if (!user || !can(user, PERMISSIONS.usersManage)) redirect(`/employees/${id}?err=forbidden`);

  const roleKey = str(fd, 'role_key');
  const admin = createAdminClient();
  const { data: role } = await admin.from('roles').select('id').eq('key', roleKey).maybeSingle();
  if (!role) redirect(`/employees/${id}?err=required`);

  const supabase = createClient();
  const { error } = await supabase.from('users').update({ role_id: role.id }).eq('id', id);
  if (error) redirect(`/employees/${id}?err=save_failed`);

  revalidatePath(`/employees/${id}`);
  redirect(`/employees/${id}?ok=saved`);
}

export async function setPermissionAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'user_id');
  if (!user || !can(user, PERMISSIONS.usersManage)) redirect(`/employees/${id}?err=forbidden`);

  const key = str(fd, 'permission_key');
  const effect = str(fd, 'effect');
  const supabase = createClient();

  if (effect === 'default') {
    const { error } = await supabase
      .from('user_permissions')
      .delete()
      .eq('user_id', id)
      .eq('permission_key', key);
    if (error) redirect(`/employees/${id}?err=save_failed`);
  } else {
    const { error } = await supabase
      .from('user_permissions')
      .upsert({ user_id: id, permission_key: key, effect, granted_by: user.id });
    if (error) redirect(`/employees/${id}?err=save_failed`);
  }

  revalidatePath(`/employees/${id}`);
  redirect(`/employees/${id}?ok=saved`);
}

export async function resetPasswordAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'user_id');
  if (!user || !can(user, PERMISSIONS.usersManage)) redirect(`/employees/${id}?err=forbidden`);

  const password = str(fd, 'password');
  if (password.length < 12) redirect(`/employees/${id}?err=weak_password`);

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) redirect(`/employees/${id}?err=save_failed`);

  await admin.from('users').update({ must_change_password: true }).eq('id', id);
  revalidatePath(`/employees/${id}`);
  redirect(`/employees/${id}?ok=password`);
}

export async function toggleEmploymentAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'user_id');
  if (!user || !can(user, PERMISSIONS.usersManage)) redirect(`/employees/${id}?err=forbidden`);

  const next = str(fd, 'employment_status');
  const supabase = createClient();
  const { error } = await supabase.from('users').update({ employment_status: next }).eq('id', id);
  if (error) redirect(`/employees/${id}?err=save_failed`);

  revalidatePath(`/employees/${id}`);
  revalidatePath('/employees');
  redirect(`/employees/${id}?ok=saved`);
}

export async function softDeleteEmployeeAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'user_id');
  if (!user || !can(user, PERMISSIONS.usersManage)) redirect(`/employees/${id}?err=forbidden`);
  if (id === user.id) redirect(`/employees/${id}?err=forbidden`);

  const supabase = createClient();
  const { error } = await supabase
    .from('users')
    .update({ deleted_at: new Date().toISOString(), employment_status: 'left' })
    .eq('id', id);
  if (error) redirect(`/employees/${id}?err=save_failed`);

  revalidatePath('/employees');
  redirect('/employees?ok=archived');
}
