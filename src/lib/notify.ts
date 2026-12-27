import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';

type Notification = {
  type: string;
  title: string;
  body?: string;
  entityType?: string;
  entityId?: string;
};

// Notifications are written with the service client: they belong to the
// recipient and the API has no insert policy for that table.
export async function notifyUsers(userIds: string[], payload: Notification) {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  if (unique.length === 0) return;

  const admin = createAdminClient();
  await admin.from('notifications').insert(
    unique.map((userId) => ({
      user_id: userId,
      type: payload.type,
      title_ar: payload.title,
      body_ar: payload.body ?? null,
      entity_type: payload.entityType ?? null,
      entity_id: payload.entityId ?? null
    }))
  );
}
