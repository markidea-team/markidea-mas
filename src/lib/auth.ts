import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';

export type SessionUser = {
  id: string;
  username: string;
  fullName: string;
  roleKey: 'super_admin' | 'manager' | 'team_leader' | 'employee';
  roleNameAr: string;
  roleNameEn: string;
  departmentId: string | null;
  avatarUrl: string | null;
  permissions: string[];
  mustChangePassword: boolean;
};

type ProfileRow = {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
  department_id: string | null;
  must_change_password: boolean;
  roles: { key: SessionUser['roleKey']; name_ar: string; name_en: string } | null;
};

// One profile read per request, shared by every server component that needs it.
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('users')
    .select('id, username, full_name, avatar_url, department_id, must_change_password, roles(key, name_ar, name_en)')
    .eq('id', user.id)
    .is('deleted_at', null)
    .maybeSingle<ProfileRow>();

  if (!profile) return null;

  const [{ data: rolePerms }, { data: overrides }] = await Promise.all([
    supabase.from('role_permissions').select('permission_key, roles!inner(key)').eq('roles.key', profile.roles?.key ?? 'employee'),
    supabase.from('user_permissions').select('permission_key, effect').eq('user_id', user.id)
  ]);

  const set = new Set<string>((rolePerms ?? []).map((r) => r.permission_key as string));
  for (const row of overrides ?? []) {
    if (row.effect === 'grant') set.add(row.permission_key as string);
    if (row.effect === 'deny') set.delete(row.permission_key as string);
  }

  return {
    id: profile.id,
    username: profile.username,
    fullName: profile.full_name,
    roleKey: profile.roles?.key ?? 'employee',
    roleNameAr: profile.roles?.name_ar ?? '',
    roleNameEn: profile.roles?.name_en ?? '',
    departmentId: profile.department_id,
    avatarUrl: profile.avatar_url,
    permissions: Array.from(set),
    mustChangePassword: profile.must_change_password
  };
});

export function can(user: SessionUser | null, permission: string): boolean {
  if (!user) return false;
  return user.permissions.includes(permission);
}
