import type { createClient } from '@/lib/supabase/server';

type Supabase = ReturnType<typeof createClient>;

export type PersonStats = {
  assigned: number;
  inProgress: number;
  completed: number;
  overdue: number;
  hoursSeconds: number;
  currentTask: { id: string; title: string } | null;
};

export function emptyStats(): PersonStats {
  return { assigned: 0, inProgress: 0, completed: 0, overdue: 0, hoursSeconds: 0, currentTask: null };
}

export function monthStartIso(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

// One pass over tasks, assignees and time logs; the agency's volume is small
// enough that computing the tiles in memory beats five round trips per person.
export async function loadWorkload(supabase: Supabase) {
  const [tasks, assignees, logs, open] = await Promise.all([
    supabase
      .from('tasks')
      .select('id, title, status_key, deadline')
      .is('deleted_at', null)
      .limit(2000),
    supabase.from('task_assignees').select('task_id, user_id').limit(5000),
    supabase
      .from('task_time_logs')
      .select('user_id, duration_seconds')
      .gte('started_at', monthStartIso())
      .limit(5000),
    supabase
      .from('task_time_logs')
      .select('user_id, task_id, started_at')
      .is('ended_at', null)
      .limit(200)
  ]);

  const taskById = new Map<string, { id: string; title: string; status_key: string; deadline: string | null }>();
  for (const task of tasks.data ?? []) taskById.set(task.id, task);

  const byUser = new Map<string, PersonStats>();
  const ensure = (userId: string) => {
    if (!byUser.has(userId)) byUser.set(userId, emptyStats());
    return byUser.get(userId)!;
  };

  const now = Date.now();

  for (const row of assignees.data ?? []) {
    const task = taskById.get(row.task_id);
    if (!task) continue;
    const stats = ensure(row.user_id);
    stats.assigned += 1;
    if (task.status_key === 'in_progress') stats.inProgress += 1;
    if (task.status_key === 'completed') stats.completed += 1;
    if (
      task.deadline &&
      new Date(task.deadline).getTime() < now &&
      task.status_key !== 'completed' &&
      task.status_key !== 'cancelled'
    ) {
      stats.overdue += 1;
    }
  }

  for (const row of logs.data ?? []) {
    const stats = ensure(row.user_id);
    stats.hoursSeconds += Number(row.duration_seconds ?? 0);
  }

  for (const row of open.data ?? []) {
    const stats = ensure(row.user_id);
    const task = taskById.get(row.task_id);
    if (task) stats.currentTask = { id: task.id, title: task.title };
  }

  return byUser;
}
