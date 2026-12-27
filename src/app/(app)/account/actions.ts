'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { str } from '@/lib/form';

export async function changePasswordAction(fd: FormData) {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const password = str(fd, 'password');
  const confirm = str(fd, 'confirm');

  if (password.length < 12) redirect('/account?err=weak');
  if (password !== confirm) redirect('/account?err=mismatch');

  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect('/account?err=failed');

  await createAdminClient().from('users').update({ must_change_password: false }).eq('id', user.id);

  revalidatePath('/account');
  redirect('/account?ok=saved');
}
