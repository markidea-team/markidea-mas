-- ============================================================
--  Markidea MAS — Row Level Security
--  Every table is protected. Reads follow the permission keys from
--  0003_seed.sql; employees additionally see their own tasks and time.
--  Deletes are never granted: records are soft-deleted (deleted_at).
-- ============================================================

alter table public.roles                 enable row level security;
alter table public.permissions           enable row level security;
alter table public.role_permissions      enable row level security;
alter table public.user_permissions      enable row level security;
alter table public.departments           enable row level security;
alter table public.job_titles            enable row level security;
alter table public.users                 enable row level security;
alter table public.clients               enable row level security;
alter table public.client_team_members   enable row level security;
alter table public.social_platforms      enable row level security;
alter table public.content_types         enable row level security;
alter table public.content_statuses      enable row level security;
alter table public.task_statuses         enable row level security;
alter table public.content_plans         enable row level security;
alter table public.content_items         enable row level security;
alter table public.content_item_platforms enable row level security;
alter table public.tasks                 enable row level security;
alter table public.task_assignees        enable row level security;
alter table public.task_departments      enable row level security;
alter table public.task_time_logs        enable row level security;
alter table public.task_comments         enable row level security;
alter table public.notifications         enable row level security;
alter table public.attachments           enable row level security;
alter table public.activity_logs         enable row level security;
alter table public.system_settings       enable row level security;
alter table public.custom_field_defs     enable row level security;

-- ---------- reference data: readable by any signed-in user ----------

create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

create policy departments_read on public.departments for select to authenticated using (true);
create policy departments_write on public.departments for insert to authenticated
  with check (app.has_permission(auth.uid(), 'settings.manage'));
create policy departments_update on public.departments for update to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));

create policy job_titles_read on public.job_titles for select to authenticated using (true);
create policy job_titles_write on public.job_titles for insert to authenticated
  with check (app.has_permission(auth.uid(), 'settings.manage'));
create policy job_titles_update on public.job_titles for update to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));

create policy social_platforms_read on public.social_platforms for select to authenticated using (true);
create policy social_platforms_write on public.social_platforms for all to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));

create policy content_types_read on public.content_types for select to authenticated using (true);
create policy content_types_write on public.content_types for all to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));

create policy content_statuses_read on public.content_statuses for select to authenticated using (true);
create policy content_statuses_write on public.content_statuses for all to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));

create policy task_statuses_read on public.task_statuses for select to authenticated using (true);
create policy task_statuses_write on public.task_statuses for all to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));

create policy custom_field_defs_read on public.custom_field_defs for select to authenticated using (true);
create policy custom_field_defs_write on public.custom_field_defs for all to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));

-- ---------- users ----------

create policy users_read_self on public.users for select to authenticated using (id = auth.uid());
create policy users_read_all on public.users for select to authenticated
  using (app.has_permission(auth.uid(), 'employees.read'));
create policy users_insert on public.users for insert to authenticated
  with check (app.has_permission(auth.uid(), 'users.manage'));
create policy users_update on public.users for update to authenticated
  using (app.has_permission(auth.uid(), 'users.manage'))
  with check (app.has_permission(auth.uid(), 'users.manage'));

create policy user_permissions_read_self on public.user_permissions for select to authenticated
  using (user_id = auth.uid());
create policy user_permissions_read_admin on public.user_permissions for select to authenticated
  using (app.has_permission(auth.uid(), 'users.manage'));
create policy user_permissions_write on public.user_permissions for all to authenticated
  using (app.has_permission(auth.uid(), 'users.manage'))
  with check (app.has_permission(auth.uid(), 'users.manage'));

-- ---------- clients ----------

create policy clients_read on public.clients for select to authenticated
  using (app.has_permission(auth.uid(), 'clients.read'));
create policy clients_insert on public.clients for insert to authenticated
  with check (app.has_permission(auth.uid(), 'clients.write'));
create policy clients_update on public.clients for update to authenticated
  using (app.has_permission(auth.uid(), 'clients.write'))
  with check (app.has_permission(auth.uid(), 'clients.write'));

create policy client_team_read on public.client_team_members for select to authenticated
  using (app.has_permission(auth.uid(), 'clients.read'));
create policy client_team_write on public.client_team_members for all to authenticated
  using (app.has_permission(auth.uid(), 'clients.write'))
  with check (app.has_permission(auth.uid(), 'clients.write'));

-- ---------- content ----------

create policy content_plans_read on public.content_plans for select to authenticated
  using (app.has_permission(auth.uid(), 'content.read'));
create policy content_plans_write on public.content_plans for all to authenticated
  using (app.has_permission(auth.uid(), 'content.write'))
  with check (app.has_permission(auth.uid(), 'content.write'));

create policy content_items_read on public.content_items for select to authenticated
  using (app.has_permission(auth.uid(), 'content.read'));
create policy content_items_write on public.content_items for all to authenticated
  using (app.has_permission(auth.uid(), 'content.write'))
  with check (app.has_permission(auth.uid(), 'content.write'));

create policy content_item_platforms_read on public.content_item_platforms for select to authenticated
  using (app.has_permission(auth.uid(), 'content.read'));
create policy content_item_platforms_write on public.content_item_platforms for all to authenticated
  using (app.has_permission(auth.uid(), 'content.write'))
  with check (app.has_permission(auth.uid(), 'content.write'));

-- ---------- tasks ----------

create policy tasks_read on public.tasks for select to authenticated
  using (app.can_read_task(id, auth.uid()));
create policy tasks_insert on public.tasks for insert to authenticated
  with check (app.has_permission(auth.uid(), 'tasks.write'));
create policy tasks_update_managers on public.tasks for update to authenticated
  using (app.has_permission(auth.uid(), 'tasks.write'))
  with check (app.has_permission(auth.uid(), 'tasks.write'));
-- an assignee may update their own task (status, progress). Server actions
-- whitelist the fields; the database stops anyone else touching the row.
create policy tasks_update_assignee on public.tasks for update to authenticated
  using (app.is_task_assignee(id, auth.uid()))
  with check (app.is_task_assignee(id, auth.uid()));

create policy task_assignees_read on public.task_assignees for select to authenticated
  using (app.has_permission(auth.uid(), 'tasks.read') or user_id = auth.uid());
create policy task_assignees_write on public.task_assignees for all to authenticated
  using (app.has_permission(auth.uid(), 'tasks.assign'))
  with check (app.has_permission(auth.uid(), 'tasks.assign'));

create policy task_departments_read on public.task_departments for select to authenticated using (true);
create policy task_departments_write on public.task_departments for all to authenticated
  using (app.has_permission(auth.uid(), 'tasks.assign'))
  with check (app.has_permission(auth.uid(), 'tasks.assign'));

create policy task_time_logs_read on public.task_time_logs for select to authenticated
  using (user_id = auth.uid() or app.has_permission(auth.uid(), 'time.approve'));
create policy task_time_logs_insert on public.task_time_logs for insert to authenticated
  with check (
    user_id = auth.uid()
    and source = 'timer'
    and app.is_task_assignee(task_id, auth.uid())
  );
create policy task_time_logs_update on public.task_time_logs for update to authenticated
  using (
    (user_id = auth.uid() and source = 'timer')
    or app.has_permission(auth.uid(), 'time.approve')
  )
  with check (
    (user_id = auth.uid() and source = 'timer')
    or app.has_permission(auth.uid(), 'time.approve')
  );

create policy task_comments_read on public.task_comments for select to authenticated
  using (app.can_read_task(task_id, auth.uid()));
create policy task_comments_insert on public.task_comments for insert to authenticated
  with check (user_id = auth.uid() and app.can_read_task(task_id, auth.uid()));
create policy task_comments_update on public.task_comments for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------- notifications ----------

create policy notifications_read on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------- attachments, audit, settings ----------

create policy attachments_read on public.attachments for select to authenticated
  using (
    app.has_permission(auth.uid(), 'clients.read')
    or app.has_permission(auth.uid(), 'tasks.read')
    or uploaded_by = auth.uid()
  );
create policy attachments_insert on public.attachments for insert to authenticated
  with check (uploaded_by = auth.uid());
create policy attachments_update on public.attachments for update to authenticated
  using (uploaded_by = auth.uid())
  with check (uploaded_by = auth.uid());

create policy activity_logs_read on public.activity_logs for select to authenticated
  using (
    app.has_permission(auth.uid(), 'reports.read')
    or app.has_permission(auth.uid(), 'settings.manage')
  );

create policy system_settings_read on public.system_settings for select to authenticated using (true);
create policy system_settings_write on public.system_settings for all to authenticated
  using (app.has_permission(auth.uid(), 'settings.manage'))
  with check (app.has_permission(auth.uid(), 'settings.manage'));
