'use server';

import { redirect } from 'next/navigation';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { isConfigured } from '@/lib/env';
import { getDict } from '@/lib/i18n';

export type LoginState = { error: string | null };

const MAX_FAILED_ATTEMPTS = 8;
const WINDOW_MINUTES = 15;

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const dict = getDict();
  const username = String(formData.get('username') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');

  if (!isConfigured()) return { error: dict.loginNotConfigured };
  if (!username || !password) return { error: dict.loginError };

  const admin = createAdminClient();

  const { data: failures } = await admin.rpc('svc_recent_failures', {
    p_username: username,
    p_minutes: WINDOW_MINUTES
  });
  if (typeof failures === 'number' && failures >= MAX_FAILED_ATTEMPTS) {
    return { error: dict.loginLocked };
  }

  // Username -> internal auth email. Accounts never expose this address to the user.
  const { data: authEmail } = await admin.rpc('svc_login_lookup', { p_username: username });

  if (!authEmail) {
    await admin.rpc('svc_log_login_attempt', {
      p_username: username,
      p_success: false,
      p_reason: 'unknown_username'
    });
    return { error: dict.loginError };
  }

  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: authEmail as string,
    password
  });

  if (error || !data.user) {
    await admin.rpc('svc_log_login_attempt', {
      p_username: username,
      p_success: false,
      p_reason: 'bad_password'
    });
    return { error: dict.loginError };
  }

  await admin.rpc('svc_log_login_attempt', { p_username: username, p_success: true, p_reason: null });
  await admin.rpc('svc_touch_login', { p_user_id: data.user.id });

  redirect('/dashboard');
}
