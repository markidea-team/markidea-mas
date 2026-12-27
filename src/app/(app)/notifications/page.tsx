import { getDict } from '@/lib/i18n';
import { getSessionUser } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const dict = getDict();
  const user = await getSessionUser();
  const supabase = createClient();

  const { data: rows } = await supabase
    .from('notifications')
    .select('id, title_ar, body_ar, created_at, read_at')
    .eq('user_id', user?.id ?? '')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold md:text-2xl">{dict.notifications}</h2>

      {!rows || rows.length === 0 ? (
        <p className="card p-6 text-sm text-ink-2">{dict.emptyNotifications}</p>
      ) : (
        <div className="card divide-y divide-[var(--line)]">
          {rows.map((row) => (
            <div key={row.id} className={`p-4 ${row.read_at ? 'opacity-70' : ''}`}>
              <p className="font-semibold">{row.title_ar}</p>
              {row.body_ar ? <p className="mt-1 text-sm text-ink-2">{row.body_ar}</p> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
