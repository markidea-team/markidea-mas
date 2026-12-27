-- ============================================================
--  Assignees may move their task's status, nothing else.
--  Managers (tasks.write) keep full control of the row.
-- ============================================================

create or replace function app.guard_task_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if app.has_permission(auth.uid(), 'tasks.write') then
    return new;
  end if;

  if new.title is distinct from old.title
     or new.description is distinct from old.description
     or new.client_id is distinct from old.client_id
     or new.priority is distinct from old.priority
     or new.deadline is distinct from old.deadline
     or new.estimated_minutes is distinct from old.estimated_minutes
     or new.created_by is distinct from old.created_by
     or new.deleted_at is distinct from old.deleted_at then
    raise exception 'assignees may only change the task status';
  end if;

  return new;
end;
$$;

create trigger tasks_update_guard before update on public.tasks
  for each row execute function app.guard_task_update();

grant execute on function app.guard_task_update() to authenticated;
