import { createClient } from '@supabase/supabase-js';
import { supabaseServiceKey, supabaseUrl } from '@/lib/env';

// Service-role client. Bypasses RLS: only use it on the server for account
// administration and login lookup. Never import this from a Client Component.
export function createAdminClient() {
  return createClient(supabaseUrl(), supabaseServiceKey(), {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}
