'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { nullable, str } from '@/lib/form';

async function guard() {
  const user = await getSessionUser();
  if (!user || !can(user, PERMISSIONS.settingsManage)) return null;
  return user;
}

export async function addDepartmentAction(fd: FormData) {
  if (!(await guard())) redirect('/settings?err=forbidden');
  const nameAr = str(fd, 'name_ar');
  if (!nameAr) redirect('/settings?err=required');

  const supabase = createClient();
  const { error } = await supabase.from('departments').insert({ name_ar: nameAr, name_en: nullable(fd, 'name_en') });
  if (error) redirect('/settings?err=save_failed');

  revalidatePath('/settings');
  redirect('/settings?ok=saved');
}

export async function renameDepartmentAction(fd: FormData) {
  if (!(await guard())) redirect('/settings?err=forbidden');
  const id = str(fd, 'department_id');
  const nameAr = str(fd, 'name_ar');
  if (!id || !nameAr) redirect('/settings?err=required');

  const supabase = createClient();
  const { error } = await supabase.from('departments').update({ name_ar: nameAr }).eq('id', id);
  if (error) redirect('/settings?err=save_failed');

  revalidatePath('/settings');
  redirect('/settings?ok=saved');
}

export async function archiveDepartmentAction(fd: FormData) {
  if (!(await guard())) redirect('/settings?err=forbidden');
  const id = str(fd, 'department_id');

  const supabase = createClient();
  const { error } = await supabase
    .from('departments')
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq('id', id);
  if (error) redirect('/settings?err=save_failed');

  revalidatePath('/settings');
  redirect('/settings?ok=saved');
}

export async function addJobTitleAction(fd: FormData) {
  if (!(await guard())) redirect('/settings?err=forbidden');
  const nameAr = str(fd, 'name_ar');
  if (!nameAr) redirect('/settings?err=required');

  const supabase = createClient();
  const { error } = await supabase.from('job_titles').insert({
    name_ar: nameAr,
    name_en: nullable(fd, 'name_en'),
    department_id: nullable(fd, 'department_id')
  });
  if (error) redirect('/settings?err=save_failed');

  revalidatePath('/settings');
  redirect('/settings?ok=saved');
}

export async function archiveJobTitleAction(fd: FormData) {
  if (!(await guard())) redirect('/settings?err=forbidden');
  const id = str(fd, 'job_title_id');

  const supabase = createClient();
  const { error } = await supabase
    .from('job_titles')
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq('id', id);
  if (error) redirect('/settings?err=save_failed');

  revalidatePath('/settings');
  redirect('/settings?ok=saved');
}

export async function addTaskStatusAction(fd: FormData) {
  if (!(await guard())) redirect('/settings?err=forbidden');
  const key = str(fd, 'key').toLowerCase();
  const nameAr = str(fd, 'name_ar');
  if (!key || !nameAr) redirect('/settings?err=required');

  const supabase = createClient();
  const { error } = await supabase.from('task_statuses').insert({
    key,
    name_ar: nameAr,
    name_en: str(fd, 'name_en') || nameAr,
    color: str(fd, 'color') || '#64748b',
    sort_order: Number(str(fd, 'sort_order') || '100'),
    is_terminal: str(fd, 'is_terminal') === 'on'
  });
  if (error) redirect('/settings?err=save_failed');

  revalidatePath('/settings');
  redirect('/settings?ok=saved');
}

export async function renameTaskStatusAction(fd: FormData) {
  if (!(await guard())) redirect('/settings?err=forbidden');
  const key = str(fd, 'key');
  const nameAr = str(fd, 'name_ar');
  if (!key || !nameAr) redirect('/settings?err=required');

  const supabase = createClient();
  const { error } = await supabase.from('task_statuses').update({ name_ar: nameAr }).eq('key', key);
  if (error) redirect('/settings?err=save_failed');

  revalidatePath('/settings');
  redirect('/settings?ok=saved');
}
