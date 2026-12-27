'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { can, getSessionUser } from '@/lib/auth';
import { PERMISSIONS } from '@/lib/permissions';
import { int, nullable, str } from '@/lib/form';
import { notifyUsers } from '@/lib/notify';

function assigneesFrom(fd: FormData): string[] {
  return fd.getAll('assignee_ids').map(String).filter(Boolean);
}

function departmentsFrom(fd: FormData): string[] {
  return fd.getAll('department_ids').map(String).filter(Boolean);
}

export async function createTaskAction(fd: FormData) {
  const user = await getSessionUser();
  if (!user || !can(user, PERMISSIONS.tasksWrite)) redirect('/tasks?err=forbidden');

  const title = str(fd, 'title');
  if (!title) redirect('/tasks/new?err=required');

  const supabase = createClient();
  const { data: task, error } = await supabase
    .from('tasks')
    .insert({
      title,
      description: nullable(fd, 'description'),
      client_id: nullable(fd, 'client_id'),
      status_key: str(fd, 'status_key') || 'todo',
      priority: str(fd, 'priority') || 'medium',
      deadline: nullable(fd, 'deadline'),
      estimated_minutes: int(fd, 'estimated_minutes'),
      created_by: user.id
    })
    .select('id')
    .single();

  if (error || !task) redirect('/tasks/new?err=save_failed');

  const assignees = assigneesFrom(fd);
  if (assignees.length > 0) {
    await supabase.from('task_assignees').insert(
      assignees.map((userId, index) => ({
        task_id: task.id,
        user_id: userId,
        is_primary: index === 0,
        assigned_by: user.id
      }))
    );
    await notifyUsers(assignees, {
      type: 'task_assigned',
      title: `مهمة جديدة: ${title}`,
      body: `اتسندت لك مهمة من ${user.fullName}.`,
      entityType: 'task',
      entityId: task.id
    });
  }

  const departments = departmentsFrom(fd);
  if (departments.length > 0) {
    await supabase
      .from('task_departments')
      .insert(departments.map((departmentId) => ({ task_id: task.id, department_id: departmentId })));
  }

  revalidatePath('/tasks');
  redirect(`/tasks/${task.id}?ok=created`);
}

export async function updateTaskAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'task_id');
  if (!user || !can(user, PERMISSIONS.tasksWrite)) redirect(`/tasks/${id}?err=forbidden`);

  const supabase = createClient();
  const { error } = await supabase
    .from('tasks')
    .update({
      title: str(fd, 'title'),
      description: nullable(fd, 'description'),
      client_id: nullable(fd, 'client_id'),
      priority: str(fd, 'priority') || 'medium',
      deadline: nullable(fd, 'deadline'),
      estimated_minutes: int(fd, 'estimated_minutes')
    })
    .eq('id', id);

  if (error) redirect(`/tasks/${id}?err=save_failed`);
  revalidatePath(`/tasks/${id}`);
  redirect(`/tasks/${id}?ok=saved`);
}

export async function setTaskStatusAction(fd: FormData) {
  const user = await getSessionUser();
  const id = str(fd, 'task_id');
  if (!user) redirect('/login');

  const statusKey = str(fd, 'status_key');
  const supabase = createClient();

  const { data: task } = await supabase
    .from('tasks')
    .select('id, title, created_by')
    .eq('id', id)
    .maybeSingle();

  const { error } = await supabase
    .from('tasks')
    .update({
      status_key: statusKey,
      completed_at: statusKey === 'completed' ? new Date().toISOString() : null
    })
    .eq('id', id);

  if (error) redirect(`/tasks/${id}?err=forbidden`);

  // Closing a task also stops the running timer of whoever closes it.
  if (statusKey === 'completed' || statusKey === 'cancelled') {
    const { data: open } = await supabase
      .from('task_time_logs')
      .select('id, started_at')
      .eq('user_id', user.id)
      .eq('task_id', id)
      .is('ended_at', null)
      .maybeSingle();

    if (open) {
      const endedAt = new Date();
      await supabase
        .from('task_time_logs')
        .update({
          ended_at: endedAt.toISOString(),
          duration_seconds: Math.max(
            0,
            Math.round((endedAt.getTime() - new Date(open.started_at).getTime()) / 1000)
          )
        })
        .eq('id', open.id);
    }
  }

  const { data: assignees } = await supabase.from('task_assignees').select('user_id').eq('task_id', id);

  if (statusKey === 'under_review') {
    const targets = [task?.created_by, ...(assignees ?? []).map((row) => row.user_id)].filter(Boolean) as string[];
    await notifyUsers(targets, {
      type: 'task_review',
      title: `مهمة جاهزة للمراجعة: ${task?.title ?? ''}`,
      body: `${user.fullName} بعت المهمة للمراجعة.`,
      entityType: 'task',
      entityId: id
    });
  }

  if (statusKey === 'completed' && task?.created_by) {
    await notifyUsers([task.created_by], {
      type: 'task_completed',
      title: `مهمة خلصت: ${task.title}`,
      body: `${user.fullName} علّم المهمة كمكتملة.`,
      entityType: 'task',
      entityId: id
    });
  }

  revalidatePath(`/tasks/${id}`);
  revalidatePath('/tasks');
  redirect(`/tasks/${id}?ok=saved`);
}

export async function startTimerAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user) redirect('/login');

  const supabase = createClient();

  const { data: open } = await supabase
    .from('task_time_logs')
    .select('id, task_id')
    .eq('user_id', user.id)
    .is('ended_at', null)
    .maybeSingle();

  if (open) redirect(`/tasks/${taskId}?err=timer_running`);

  const { error } = await supabase.from('task_time_logs').insert({
    task_id: taskId,
    user_id: user.id,
    started_at: new Date().toISOString(),
    source: 'timer'
  });
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  await supabase.from('tasks').update({ status_key: 'in_progress' }).eq('id', taskId).eq('status_key', 'todo');

  revalidatePath(`/tasks/${taskId}`);
  revalidatePath('/tasks');
  redirect(`/tasks/${taskId}?ok=started`);
}

export async function stopTimerAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user) redirect('/login');

  const supabase = createClient();
  const { data: open } = await supabase
    .from('task_time_logs')
    .select('id, started_at')
    .eq('user_id', user.id)
    .is('ended_at', null)
    .maybeSingle();

  if (!open) redirect(`/tasks/${taskId}?err=no_open_timer`);

  const endedAt = new Date();
  const duration = Math.max(0, Math.round((endedAt.getTime() - new Date(open.started_at).getTime()) / 1000));

  const { error } = await supabase
    .from('task_time_logs')
    .update({ ended_at: endedAt.toISOString(), duration_seconds: duration })
    .eq('id', open.id);
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  revalidatePath(`/tasks/${taskId}`);
  revalidatePath('/tasks');
  redirect(`/tasks/${taskId}?ok=stopped`);
}

export async function addCommentAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user) redirect('/login');

  const body = str(fd, 'body');
  if (!body) redirect(`/tasks/${taskId}?err=required`);

  const supabase = createClient();
  const handles = Array.from(body.matchAll(/@([a-z0-9._-]{3,32})/g)).map((match) => match[1].toLowerCase());

  let mentioned: string[] = [];
  if (handles.length > 0) {
    const { data: people } = await supabase
      .from('users')
      .select('id, username')
      .in('username', handles)
      .is('deleted_at', null);
    mentioned = (people ?? []).map((person) => person.id);
  }

  const { error } = await supabase.from('task_comments').insert({
    task_id: taskId,
    user_id: user.id,
    body,
    mentioned_user_ids: mentioned
  });
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  const { data: assignees } = await supabase.from('task_assignees').select('user_id').eq('task_id', taskId);
  const targets = [...(assignees ?? []).map((row) => row.user_id), ...mentioned].filter(
    (id) => id !== user.id
  );

  await notifyUsers(targets, {
    type: mentioned.includes(user.id) ? 'mention' : 'task_comment',
    title: `تعليق جديد من ${user.fullName}`,
    body: body.slice(0, 120),
    entityType: 'task',
    entityId: taskId
  });

  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}?ok=comment`);
}

export async function assignTaskAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user || !can(user, PERMISSIONS.tasksAssign)) redirect(`/tasks/${taskId}?err=forbidden`);

  const userId = str(fd, 'user_id');
  if (!userId) redirect(`/tasks/${taskId}?err=required`);

  const supabase = createClient();
  const { error } = await supabase
    .from('task_assignees')
    .upsert({ task_id: taskId, user_id: userId, assigned_by: user.id });
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  await notifyUsers([userId], {
    type: 'task_assigned',
    title: 'اتسندت لك مهمة',
    body: `${user.fullName} أسند لك مهمة.`,
    entityType: 'task',
    entityId: taskId
  });

  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}?ok=saved`);
}

export async function unassignTaskAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user || !can(user, PERMISSIONS.tasksAssign)) redirect(`/tasks/${taskId}?err=forbidden`);

  const supabase = createClient();
  const { error } = await supabase
    .from('task_assignees')
    .delete()
    .eq('task_id', taskId)
    .eq('user_id', str(fd, 'user_id'));
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}?ok=saved`);
}

export async function uploadTaskFileAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user) redirect('/login');

  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) redirect(`/tasks/${taskId}?err=required`);

  const supabase = createClient();
  const safeName = file.name.replace(/[^\w.\-\u0600-\u06FF]+/g, '_');
  const path = `tasks/${taskId}/${randomUUID()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from('attachments')
    .upload(path, file, { contentType: file.type || 'application/octet-stream' });
  if (uploadError) redirect(`/tasks/${taskId}?err=save_failed`);

  const { error } = await supabase.from('attachments').insert({
    entity_type: 'task',
    entity_id: taskId,
    drive_file_id: path,
    name: file.name,
    mime_type: file.type || null,
    size_bytes: file.size,
    uploaded_by: user.id
  });
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}?ok=uploaded`);
}

export async function addManualTimeAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user || !can(user, PERMISSIONS.timeApprove)) redirect(`/tasks/${taskId}?err=forbidden`);

  const minutes = int(fd, 'minutes');
  const reason = str(fd, 'reason');
  const userId = str(fd, 'user_id') || user.id;
  if (!minutes || minutes <= 0 || !reason) redirect(`/tasks/${taskId}?err=reason_required`);

  const supabase = createClient();
  const endedAt = new Date();
  const startedAt = new Date(endedAt.getTime() - minutes * 60 * 1000);

  const { error } = await supabase.from('task_time_logs').insert({
    task_id: taskId,
    user_id: userId,
    started_at: startedAt.toISOString(),
    ended_at: endedAt.toISOString(),
    duration_seconds: minutes * 60,
    source: 'manual',
    adjusted_by: user.id,
    adjustment_reason: reason
  });
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  revalidatePath(`/tasks/${taskId}`);
  redirect(`/tasks/${taskId}?ok=saved`);
}

export async function softDeleteTaskAction(fd: FormData) {
  const user = await getSessionUser();
  const taskId = str(fd, 'task_id');
  if (!user || !can(user, PERMISSIONS.tasksWrite)) redirect(`/tasks/${taskId}?err=forbidden`);

  const supabase = createClient();
  const { error } = await supabase
    .from('tasks')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', taskId);
  if (error) redirect(`/tasks/${taskId}?err=save_failed`);

  revalidatePath('/tasks');
  redirect('/tasks?ok=archived');
}
