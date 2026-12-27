-- ============================================================
--  Storage bucket for task/client attachments + manual time entries
-- ============================================================

insert into storage.buckets (id, name, public)
values ('attachments', 'attachments', false)
on conflict (id) do nothing;

create policy attachments_storage_read on storage.objects
  for select to authenticated
  using (bucket_id = 'attachments');

create policy attachments_storage_write on storage.objects
  for insert to authenticated
  with check (bucket_id = 'attachments');

-- A manager (time.approve) may add a manual time entry with a reason.
create policy task_time_logs_insert_manual on public.task_time_logs
  for insert to authenticated
  with check (
    app.has_permission(auth.uid(), 'time.approve')
    and source = 'manual'
    and adjustment_reason is not null
  );
