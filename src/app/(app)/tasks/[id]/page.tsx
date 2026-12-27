import Link from 'next/link';
import { notFound } from 'next/navigation';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Badge, Field, Notice } from '@/components/ui';
import Elapsed from '@/components/Elapsed';
import { formatDateTime, formatHours } from '@/lib/format';
import { errorMessage } from '@/lib/errors';
import {
  addCommentAction,
  addManualTimeAction,
  assignTaskAction,
  setTaskStatusAction,
  softDeleteTaskAction,
  startTimerAction,
  stopTimerAction,
  unassignTaskAction,
  updateTaskAction,
  uploadTaskFileAction
} from '../actions';

export const dynamic = 'force-dynamic';

const priorityLabel = { low: 'منخفضة', medium: 'متوسطة', high: 'عالية', urgent: 'عاجلة' } as const;
const priorityTone = { low: 'neutral', medium: 'blue', high: 'amber', urgent: 'red' } as const;

export default async function TaskPage({
  params,
  searchParams
}: {
  params: { id: string };
  searchParams: { err?: string; ok?: string };
}) {
  const user = await getSessionUser();
  if (!user) notFound();

  const supabase = createClient();
  const { data: task } = await supabase
    .from('tasks')
    .select('*, clients(id, company_name, name), task_statuses(name_ar, color)')
    .eq('id', params.id)
    .is('deleted_at', null)
    .maybeSingle();

  if (!task) notFound();

  const [{ data: statuses }, { data: assignees }, { data: comments }, { data: files }, { data: logs }, { data: openLog }, { data: people }, { data: clients }] =
    await Promise.all([
      supabase.from('task_statuses').select('key, name_ar').eq('is_active', true).order('sort_order'),
      supabase.from('task_assignees').select('user_id, is_primary, users!task_assignees_user_id_fkey(full_name, username)').eq('task_id', task.id),
      supabase
        .from('task_comments')
        .select('id, body, created_at, users(full_name)')
        .eq('task_id', task.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: true }),
      supabase
        .from('attachments')
        .select('id, name, size_bytes, drive_file_id, created_at')
        .eq('entity_type', 'task')
        .eq('entity_id', task.id)
        .is('deleted_at', null)
        .order('created_at', { ascending: false }),
      supabase
        .from('task_time_logs')
        .select('id, started_at, ended_at, duration_seconds, source, adjustment_reason, users!task_time_logs_user_id_fkey(full_name)')
        .eq('task_id', task.id)
        .order('started_at', { ascending: false })
        .limit(50),
      supabase
        .from('task_time_logs')
        .select('id, task_id, started_at')
        .eq('user_id', user.id)
        .is('ended_at', null)
        .maybeSingle(),
      supabase.from('users').select('id, full_name').is('deleted_at', null).eq('employment_status', 'active').order('full_name'),
      supabase.from('clients').select('id, name, company_name').is('deleted_at', null).order('company_name')
    ]);

  const myOpenHere = openLog?.task_id === task.id;
  const openElsewhere = openLog && openLog.task_id !== task.id;
  const canManage = can(user, PERMISSIONS.tasksWrite);
  const canAssign = can(user, PERMISSIONS.tasksAssign);
  const totalSeconds = (logs ?? []).reduce((sum, log) => sum + Number(log.duration_seconds ?? 0), 0);
  const error = errorMessage(searchParams.err);

  const withLinks = await Promise.all(
    (files ?? []).map(async (file) => {
      if (!file.drive_file_id) return { ...file, url: null as string | null };
      const { data } = await supabase.storage.from('attachments').createSignedUrl(file.drive_file_id, 3600);
      return { ...file, url: data?.signedUrl ?? null };
    })
  );

  const assignedIds = new Set((assignees ?? []).map((row) => row.user_id));
  const isAssignee = assignedIds.has(user.id);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/tasks" className="text-xs font-semibold text-ink-3 hover:text-ink">
          ← المهام
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold md:text-2xl">{task.title}</h2>
          <Badge tone={priorityTone[task.priority as keyof typeof priorityTone] ?? 'neutral'}>
            {priorityLabel[task.priority as keyof typeof priorityLabel] ?? task.priority}
          </Badge>
          <Badge tone="neutral">{(task.task_statuses as { name_ar?: string } | null)?.name_ar ?? task.status_key}</Badge>
          {task.deadline && new Date(task.deadline).getTime() < Date.now() && task.status_key !== 'completed' ? (
            <Badge tone="red">متأخرة</Badge>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-ink-2">
          {(task.clients as { id?: string; company_name?: string; name?: string } | null)?.company_name ??
            (task.clients as { name?: string } | null)?.name ??
            'من غير عميل'}
          {' · '}
          آخر ميعاد: {formatDateTime(task.deadline)}
          {' · '}
          الوقت الفعلي: {formatHours(totalSeconds)}
          {task.estimated_minutes ? ` · المتوقع: ${formatHours(task.estimated_minutes * 60)}` : ''}
        </p>
      </div>

      {error ? <Notice>{error}</Notice> : null}
      {searchParams.ok ? (
        <Notice tone="ok">
          {searchParams.ok === 'started'
            ? 'التايمر بدأ. الوقت بيتحسب من الداتابيز حتى لو قفلت الصفحة.'
            : searchParams.ok === 'stopped'
              ? 'تم إيقاف التايمر وتسجيل الجلسة.'
              : 'تم الحفظ.'}
        </Notice>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="card p-5">
            <h3 className="mb-3 font-bold">التايمر</h3>
            {myOpenHere && openLog ? (
              <div className="flex flex-wrap items-center gap-4">
                <p className="text-2xl font-bold text-brand-700">
                  <Elapsed startedAt={openLog.started_at} />
                </p>
                <form action={stopTimerAction}>
                  <input type="hidden" name="task_id" value={task.id} />
                  <button type="submit" className="btn btn-ghost">إيقاف مؤقت</button>
                </form>
                <form action={setTaskStatusAction}>
                  <input type="hidden" name="task_id" value={task.id} />
                  <input type="hidden" name="status_key" value="completed" />
                  <button type="submit" className="btn btn-primary">خلصت المهمة</button>
                </form>
              </div>
            ) : openElsewhere ? (
              <div className="space-y-2">
                <p className="text-sm text-ink-2">فيه تايمر شغال على مهمة تانية. اقفله الأول.</p>
                <Link href={`/tasks/${openLog?.task_id}`} className="text-sm font-semibold text-brand-700 hover:underline">
                  روح للمهمة الشغالة
                </Link>
              </div>
            ) : isAssignee ? (
              <form action={startTimerAction} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="task_id" value={task.id} />
                <button type="submit" className="btn btn-primary">ابدأ المهمة</button>
                <span className="text-xs text-ink-3">الجلسة بتتسجل بتوقيتها في الداتابيز، ومفيش تايمرين مع بعض.</span>
              </form>
            ) : (
              <p className="text-sm text-ink-2">التايمر بيتفعّل للمسندين للمهمة بس. اطلب من مديرك يسندك، أو سجّل وقت يدوي من تحت.</p>
            )}
          </div>

          <div className="card p-5">
            <h3 className="mb-3 font-bold">التفاصيل</h3>
            {canManage ? (
              <form action={updateTaskAction} className="space-y-3">
                <input type="hidden" name="task_id" value={task.id} />
                <Field label="العنوان">
                  <input name="title" defaultValue={task.title} required className="field" />
                </Field>
                <Field label="الوصف">
                  <textarea name="description" rows={4} defaultValue={task.description ?? ''} className="field" />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="العميل">
                    <select name="client_id" defaultValue={task.client_id ?? ''} className="field">
                      <option value="">—</option>
                      {(clients ?? []).map((client) => (
                        <option key={client.id} value={client.id}>{client.company_name || client.name}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="الأولوية">
                    <select name="priority" defaultValue={task.priority} className="field">
                      <option value="low">منخفضة</option>
                      <option value="medium">متوسطة</option>
                      <option value="high">عالية</option>
                      <option value="urgent">عاجلة</option>
                    </select>
                  </Field>
                  <Field label="آخر ميعاد">
                    <input
                      name="deadline"
                      type="datetime-local"
                      defaultValue={task.deadline ? new Date(task.deadline).toISOString().slice(0, 16) : ''}
                      className="field"
                    />
                  </Field>
                  <Field label="الوقت المتوقع (دقايق)">
                    <input
                      name="estimated_minutes"
                      type="number"
                      min="0"
                      step="15"
                      defaultValue={task.estimated_minutes ?? ''}
                      className="field"
                    />
                  </Field>
                </div>
                <button type="submit" className="btn btn-primary">حفظ</button>
              </form>
            ) : (
              <p className="whitespace-pre-line text-sm text-ink-2">{task.description || 'مفيش وصف.'}</p>
            )}
          </div>

          <div className="card p-5">
            <h3 className="mb-3 font-bold">التعليقات</h3>
            <div className="space-y-3">
              {(comments ?? []).length === 0 ? (
                <p className="text-sm text-ink-2">مفيش تعليقات.</p>
              ) : (
                (comments ?? []).map((comment) => (
                  <div key={comment.id} className="rounded-lg bg-surface-2 p-3">
                    <p className="text-xs font-semibold text-ink-2">
                      {(comment.users as { full_name?: string } | null)?.full_name ?? '—'}
                      {' · '}
                      {formatDateTime(comment.created_at)}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm">{comment.body}</p>
                  </div>
                ))
              )}
            </div>

            <form action={addCommentAction} className="mt-4 space-y-2">
              <input type="hidden" name="task_id" value={task.id} />
              <textarea
                name="body"
                rows={3}
                required
                placeholder="اكتب تعليق… استخدم @username عشان تنبّه حد"
                className="field"
              />
              <button type="submit" className="btn btn-primary">إضافة تعليق</button>
            </form>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 font-bold">المرفقات</h3>
            {(withLinks ?? []).length === 0 ? (
              <p className="text-sm text-ink-2">مفيش مرفقات.</p>
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {withLinks.map((file) => (
                  <li key={file.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="flex-1 font-semibold">{file.name}</span>
                    {file.url ? (
                      <a href={file.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-700 hover:underline">
                        تحميل
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            <form action={uploadTaskFileAction} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="task_id" value={task.id} />
              <input type="file" name="file" required className="field flex-1" />
              <button type="submit" className="btn btn-ghost">رفع</button>
            </form>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="mb-3 font-bold">الحالة</h3>
            <form action={setTaskStatusAction} className="flex flex-wrap items-end gap-2">
              <input type="hidden" name="task_id" value={task.id} />
              <select name="status_key" defaultValue={task.status_key} className="field">
                {(statuses ?? []).map((status) => (
                  <option key={status.key} value={status.key}>{status.name_ar}</option>
                ))}
              </select>
              <button type="submit" className="btn btn-primary">تحديث</button>
            </form>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 font-bold">المسؤولين</h3>
            <ul className="space-y-2 text-sm">
              {(assignees ?? []).map((row) => (
                <li key={row.user_id} className="flex items-center gap-2">
                  <span className="flex-1 font-semibold">
                    {(row.users as { full_name?: string } | null)?.full_name ?? '—'}
                  </span>
                  {canAssign ? (
                    <form action={unassignTaskAction}>
                      <input type="hidden" name="task_id" value={task.id} />
                      <input type="hidden" name="user_id" value={row.user_id} />
                      <button type="submit" className="text-xs font-semibold text-red-600 hover:underline">إزالة</button>
                    </form>
                  ) : null}
                </li>
              ))}
              {(assignees ?? []).length === 0 ? <li className="text-ink-2">مفيش حد مسند ليه.</li> : null}
            </ul>

            {canAssign ? (
              <form action={assignTaskAction} className="mt-3 flex flex-wrap items-end gap-2">
                <input type="hidden" name="task_id" value={task.id} />
                <select name="user_id" required className="field flex-1">
                  <option value="">إسناد لـ…</option>
                  {(people ?? [])
                    .filter((person) => !assignedIds.has(person.id))
                    .map((person) => (
                      <option key={person.id} value={person.id}>{person.full_name}</option>
                    ))}
                </select>
                <button type="submit" className="btn btn-ghost">إسناد</button>
              </form>
            ) : null}
          </div>

          <div className="card p-5">
            <h3 className="mb-3 font-bold">جلسات الوقت</h3>
            {(logs ?? []).length === 0 ? (
              <p className="text-sm text-ink-2">مفيش جلسات مسجلة.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {(logs ?? []).map((log) => (
                  <li key={log.id} className="flex flex-wrap justify-between gap-2 border-b border-[var(--line)] pb-2 last:border-0">
                    <span className="font-semibold">{(log.users as { full_name?: string } | null)?.full_name ?? '—'}</span>
                    <span className="tabular-nums text-ink-2">
                      {formatDateTime(log.started_at)}
                      {' → '}
                      {log.ended_at ? formatDateTime(log.ended_at) : 'شغال'}
                    </span>
                    <span className="tabular-nums font-semibold">{formatHours(log.duration_seconds ?? 0)}</span>
                    {log.source === 'manual' ? <Badge tone="amber">تعديل يدوي</Badge> : null}
                  </li>
                ))}
              </ul>
            )}

            {can(user, PERMISSIONS.timeApprove) ? (
              <form action={addManualTimeAction} className="mt-3 space-y-2 border-t border-[var(--line)] pt-3">
                <input type="hidden" name="task_id" value={task.id} />
                <Field label="إضافة وقت يدوي (دقايق)">
                  <input name="minutes" type="number" min="1" step="5" required className="field" />
                </Field>
                <Field label="سبب التعديل">
                  <input name="reason" required className="field" />
                </Field>
                <Field label="لصالح">
                  <select name="user_id" defaultValue={user.id} className="field">
                    {(people ?? []).map((person) => (
                      <option key={person.id} value={person.id}>{person.full_name}</option>
                    ))}
                  </select>
                </Field>
                <button type="submit" className="btn btn-ghost">تسجيل</button>
              </form>
            ) : null}
          </div>

          {canManage ? (
            <div className="card border-red-200 p-5">
              <h3 className="mb-2 font-bold">أرشفة المهمة</h3>
              <form action={softDeleteTaskAction}>
                <input type="hidden" name="task_id" value={task.id} />
                <button type="submit" className="btn btn-ghost text-red-600">أرشفة</button>
              </form>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
