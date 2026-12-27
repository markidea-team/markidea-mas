-- ============================================================
--  Markidea MAS — core schema
--  Postgres 15 (Supabase). Run in the SQL editor or with the Supabase CLI.
--  Order: 0001_schema.sql -> 0002_rls.sql -> 0003_seed.sql
-- ============================================================

create extension if not exists pgcrypto;

create schema if not exists app;
create schema if not exists private;

-- ---------- helpers ----------

create or replace function app.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- roles, permissions ----------

create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique check (key in ('super_admin', 'manager', 'team_leader', 'employee')),
  name_ar     text not null,
  name_en     text not null,
  rank        smallint not null default 0,
  created_at  timestamptz not null default now()
);

create table public.permissions (
  key       text primary key,
  module    text not null,
  label_ar  text not null,
  label_en  text not null
);

create table public.role_permissions (
  role_id        uuid not null references public.roles (id) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_id, permission_key)
);

-- ---------- organisation ----------

create table public.departments (
  id          uuid primary key default gen_random_uuid(),
  name_ar     text not null,
  name_en     text,
  is_active   boolean not null default true,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index departments_name_ar_key on public.departments (lower(name_ar)) where deleted_at is null;

create table public.job_titles (
  id            uuid primary key default gen_random_uuid(),
  name_ar       text not null,
  name_en       text,
  department_id uuid references public.departments (id) on delete set null,
  is_active     boolean not null default true,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------- users (profile of an auth.users row) ----------

create table public.users (
  id                   uuid primary key references auth.users (id) on delete restrict,
  username             text not null,
  full_name            text not null,
  role_id              uuid not null references public.roles (id) on delete restrict,
  department_id        uuid references public.departments (id) on delete set null,
  job_title_id         uuid references public.job_titles (id) on delete set null,
  team_leader_id       uuid references public.users (id) on delete set null,
  email                text,
  phone                text,
  avatar_url           text,
  joined_on            date,
  employment_status    text not null default 'active'
                       check (employment_status in ('active', 'suspended', 'left')),
  must_change_password boolean not null default true,
  last_login_at        timestamptz,
  notes                text,
  custom               jsonb not null default '{}'::jsonb,
  deleted_at           timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint users_username_shape check (username ~ '^[a-z0-9._-]{3,32}$')
);
create unique index users_username_lower_key on public.users (lower(username));
create index users_department_idx on public.users (department_id);
create index users_team_leader_idx on public.users (team_leader_id);
create index users_active_idx on public.users (employment_status) where deleted_at is null;

-- per-user overrides on top of the role defaults (Super Admin only)
create table public.user_permissions (
  user_id        uuid not null references public.users (id) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  effect         text not null check (effect in ('grant', 'deny')),
  granted_by     uuid references public.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  primary key (user_id, permission_key)
);


-- ---------- clients ----------

create table public.clients (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null,
  company_name        text,
  contact_person      text,
  phone               text,
  email               text,
  business_category   text,
  contract_start      date,
  contract_end        date,
  monthly_value       numeric(12, 2) check (monthly_value is null or monthly_value >= 0),
  currency            text not null default 'EGP',
  account_manager_id  uuid references public.users (id) on delete set null,
  status              text not null default 'active' check (status in ('active', 'paused', 'completed')),
  logo_url            text,
  notes               text,
  custom              jsonb not null default '{}'::jsonb,
  created_by          uuid references public.users (id) on delete set null,
  deleted_at          timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint clients_contract_dates check (contract_end is null or contract_start is null or contract_end >= contract_start)
);
create index clients_status_idx on public.clients (status) where deleted_at is null;
create index clients_manager_idx on public.clients (account_manager_id);

create table public.client_team_members (
  client_id       uuid not null references public.clients (id) on delete cascade,
  user_id         uuid not null references public.users (id) on delete cascade,
  role_in_client  text,
  created_at      timestamptz not null default now(),
  primary key (client_id, user_id)
);
create index client_team_members_user_idx on public.client_team_members (user_id);

-- ---------- customisable lookups ----------

create table public.social_platforms (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  name_ar    text not null,
  name_en    text not null,
  is_active  boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table public.content_types (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  name_ar    text not null,
  name_en    text not null,
  is_active  boolean not null default true,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);

create table public.content_statuses (
  id         uuid primary key default gen_random_uuid(),
  key        text not null unique,
  name_ar    text not null,
  name_en    text not null,
  color      text not null default '#64748b',
  sort_order smallint not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.task_statuses (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique,
  name_ar     text not null,
  name_en     text not null,
  color       text not null default '#64748b',
  sort_order  smallint not null default 0,
  is_terminal boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- monthly content ----------

create table public.content_plans (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete restrict,
  month       date not null,
  title       text,
  status      text not null default 'draft' check (status in ('draft', 'approved', 'archived')),
  notes       text,
  created_by  uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint content_plans_month_first_day check (date_trunc('month', month) = month)
);
create unique index content_plans_client_month_key on public.content_plans (client_id, month);
create index content_plans_month_idx on public.content_plans (month);

create table public.content_items (
  id               uuid primary key default gen_random_uuid(),
  plan_id          uuid not null references public.content_plans (id) on delete cascade,
  client_id        uuid not null references public.clients (id) on delete restrict,
  title            text not null,
  description      text,
  caption          text,
  content_type_key text not null references public.content_types (key) on delete restrict,
  status_key       text not null references public.content_statuses (key) on delete restrict,
  planned_date     date,
  planned_time     time,
  designer_id      uuid references public.users (id) on delete set null,
  video_editor_id  uuid references public.users (id) on delete set null,
  copywriter_id    uuid references public.users (id) on delete set null,
  media_buyer_id   uuid references public.users (id) on delete set null,
  is_paid          boolean not null default false,
  ad_platform      text,
  campaign_name    text,
  ad_objective     text,
  ad_budget        numeric(12, 2) check (ad_budget is null or ad_budget >= 0),
  campaign_status  text,
  final_attachment_id uuid,
  custom           jsonb not null default '{}'::jsonb,
  created_by       uuid references public.users (id) on delete set null,
  deleted_at       timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint content_items_paid_fields check (is_paid or (ad_platform is null and campaign_name is null and ad_budget is null))
);
create index content_items_plan_idx on public.content_items (plan_id);
create index content_items_client_date_idx on public.content_items (client_id, planned_date);
create index content_items_status_idx on public.content_items (status_key);

create table public.content_item_platforms (
  content_item_id uuid not null references public.content_items (id) on delete cascade,
  platform_id     uuid not null references public.social_platforms (id) on delete cascade,
  primary key (content_item_id, platform_id)
);

-- ---------- tasks ----------

create table public.tasks (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  description       text,
  client_id         uuid references public.clients (id) on delete set null,
  content_item_id   uuid references public.content_items (id) on delete set null,
  status_key        text not null references public.task_statuses (key) on delete restrict,
  priority          text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  created_by        uuid references public.users (id) on delete set null,
  start_date        date,
  deadline          timestamptz,
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes >= 0),
  completed_at      timestamptz,
  custom            jsonb not null default '{}'::jsonb,
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index tasks_status_idx on public.tasks (status_key) where deleted_at is null;
create index tasks_deadline_idx on public.tasks (deadline) where deleted_at is null;
create index tasks_client_idx on public.tasks (client_id);
create index tasks_content_item_idx on public.tasks (content_item_id);

create table public.task_assignees (
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null references public.users (id) on delete cascade,
  is_primary  boolean not null default false,
  assigned_by uuid references public.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (task_id, user_id)
);
create index task_assignees_user_idx on public.task_assignees (user_id);

-- tasks can also be assigned to a whole department ("team")
create table public.task_departments (
  task_id       uuid not null references public.tasks (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete cascade,
  primary key (task_id, department_id)
);

create table public.task_time_logs (
  id                 uuid primary key default gen_random_uuid(),
  task_id            uuid not null references public.tasks (id) on delete cascade,
  user_id            uuid not null references public.users (id) on delete restrict,
  started_at         timestamptz not null,
  ended_at           timestamptz,
  duration_seconds   integer check (duration_seconds is null or duration_seconds >= 0),
  source             text not null default 'timer' check (source in ('timer', 'manual')),
  note               text,
  adjusted_by        uuid references public.users (id) on delete set null,
  adjustment_reason  text,
  created_at         timestamptz not null default now(),
  constraint task_time_logs_order check (ended_at is null or ended_at >= started_at),
  constraint task_time_logs_manual_reason check (source <> 'manual' or adjustment_reason is not null)
);
-- one running timer per employee, enforced by the database
create unique index task_time_logs_one_open_per_user on public.task_time_logs (user_id) where ended_at is null;
create index task_time_logs_task_idx on public.task_time_logs (task_id);
create index task_time_logs_user_started_idx on public.task_time_logs (user_id, started_at desc);

create table public.task_comments (
  id                 uuid primary key default gen_random_uuid(),
  task_id            uuid not null references public.tasks (id) on delete cascade,
  user_id            uuid not null references public.users (id) on delete restrict,
  body               text not null,
  mentioned_user_ids uuid[] not null default '{}',
  created_at         timestamptz not null default now(),
  deleted_at         timestamptz
);
create index task_comments_task_idx on public.task_comments (task_id, created_at);

-- ---------- notifications, files, audit ----------

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  type        text not null,
  title_ar    text not null,
  body_ar     text,
  entity_type text,
  entity_id   uuid,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;

create table public.attachments (
  id            uuid primary key default gen_random_uuid(),
  entity_type   text not null,
  entity_id     uuid not null,
  drive_file_id text,
  name          text not null,
  mime_type     text,
  size_bytes    bigint,
  uploaded_by   uuid references public.users (id) on delete set null,
  deleted_at    timestamptz,
  created_at    timestamptz not null default now()
);
create index attachments_entity_idx on public.attachments (entity_type, entity_id);

create table public.activity_logs (
  id          bigserial primary key,
  actor_id    uuid references public.users (id) on delete set null,
  action      text not null,
  entity_type text not null,
  entity_id   uuid,
  before      jsonb,
  after       jsonb,
  ip          inet,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index activity_logs_entity_idx on public.activity_logs (entity_type, entity_id, created_at desc);
create index activity_logs_actor_idx on public.activity_logs (actor_id, created_at desc);

create table public.system_settings (
  key        text primary key,
  value      jsonb not null,
  updated_by uuid references public.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.custom_field_defs (
  id          uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('client', 'employee', 'task', 'content_item')),
  key         text not null,
  label_ar    text not null,
  field_type  text not null check (field_type in ('text', 'number', 'date', 'select', 'checkbox')),
  options     jsonb not null default '[]'::jsonb,
  is_required boolean not null default false,
  sort_order  smallint not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (entity_type, key)
);

-- ---------- private: never exposed to the API ----------

create table private.user_credentials (
  user_id    uuid primary key references public.users (id) on delete cascade,
  auth_email text not null unique,
  created_at timestamptz not null default now()
);

create table private.login_attempts (
  id         bigserial primary key,
  username   text not null,
  success    boolean not null,
  reason     text,
  ip         inet,
  created_at timestamptz not null default now()
);
create index login_attempts_username_idx on private.login_attempts (lower(username), created_at desc);

-- ---------- updated_at triggers ----------

create trigger users_updated_at before update on public.users
  for each row execute function app.set_updated_at();
create trigger clients_updated_at before update on public.clients
  for each row execute function app.set_updated_at();
create trigger content_plans_updated_at before update on public.content_plans
  for each row execute function app.set_updated_at();
create trigger content_items_updated_at before update on public.content_items
  for each row execute function app.set_updated_at();
create trigger tasks_updated_at before update on public.tasks
  for each row execute function app.set_updated_at();
create trigger departments_updated_at before update on public.departments
  for each row execute function app.set_updated_at();
create trigger job_titles_updated_at before update on public.job_titles
  for each row execute function app.set_updated_at();

-- ---------- permission helpers ----------

create or replace function app.has_permission(p_user uuid, p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    case
      when not exists (
        select 1 from public.users u
        where u.id = p_user and u.deleted_at is null and u.employment_status = 'active'
      ) then false
      when exists (
        select 1 from public.user_permissions up
        where up.user_id = p_user and up.permission_key = p_key and up.effect = 'deny'
      ) then false
      when exists (
        select 1 from public.user_permissions up
        where up.user_id = p_user and up.permission_key = p_key and up.effect = 'grant'
      ) then true
      else exists (
        select 1
        from public.role_permissions rp
        join public.users u on u.role_id = rp.role_id
        where u.id = p_user and rp.permission_key = p_key
      )
    end;
$$;

create or replace function app.is_super_admin(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    join public.roles r on r.id = u.role_id
    where u.id = p_user and r.key = 'super_admin' and u.deleted_at is null
  );
$$;

create or replace function app.is_task_assignee(p_task uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.task_assignees ta
    where ta.task_id = p_task and ta.user_id = p_user
  );
$$;

-- assigned directly, assigned to the employee's department, or @mentioned
create or replace function app.can_read_task(p_task uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    app.has_permission(p_user, 'tasks.read')
    or app.is_task_assignee(p_task, p_user)
    or exists (
      select 1
      from public.task_departments td
      join public.users u on u.department_id = td.department_id
      where td.task_id = p_task and u.id = p_user
    )
    or exists (
      select 1
      from public.task_comments tc
      where tc.task_id = p_task and p_user = any (tc.mentioned_user_ids)
    );
$$;

-- ---------- service-role RPCs (account admin + login) ----------

create or replace function public.svc_login_lookup(p_username text)
returns text
language sql
stable
security definer
set search_path = public, private
as $$
  select c.auth_email
  from public.users u
  join private.user_credentials c on c.user_id = u.id
  where lower(u.username) = lower(p_username)
    and u.deleted_at is null
    and u.employment_status = 'active'
  limit 1;
$$;

create or replace function public.svc_log_login_attempt(
  p_username text,
  p_success boolean,
  p_reason text default null,
  p_ip text default null
)
returns void
language sql
security definer
set search_path = private
as $$
  insert into private.login_attempts (username, success, reason, ip)
  values (lower(p_username), p_success, p_reason, nullif(p_ip, '')::inet);
$$;

create or replace function public.svc_recent_failures(p_username text, p_minutes integer default 15)
returns integer
language sql
stable
security definer
set search_path = private
as $$
  select count(*)::integer
  from private.login_attempts
  where lower(username) = lower(p_username)
    and not success
    and created_at > now() - make_interval(mins => p_minutes);
$$;

create or replace function public.svc_touch_login(p_user_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.users set last_login_at = now() where id = p_user_id;
$$;

create or replace function public.svc_create_user(
  p_id uuid,
  p_username text,
  p_auth_email text,
  p_full_name text,
  p_role_key text,
  p_department_id uuid default null,
  p_job_title_id uuid default null,
  p_team_leader_id uuid default null,
  p_email text default null,
  p_phone text default null,
  p_joined_on date default current_date
)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_role_id uuid;
begin
  select id into v_role_id from public.roles where key = p_role_key;
  if v_role_id is null then
    raise exception 'unknown role %', p_role_key;
  end if;

  insert into public.users (
    id, username, full_name, role_id, department_id, job_title_id, team_leader_id,
    email, phone, joined_on, employment_status, must_change_password
  )
  values (
    p_id, lower(p_username), p_full_name, v_role_id, p_department_id, p_job_title_id, p_team_leader_id,
    p_email, p_phone, p_joined_on, 'active', true
  );

  insert into private.user_credentials (user_id, auth_email)
  values (p_id, lower(p_auth_email));

  return p_id;
end;
$$;

revoke all on function public.svc_login_lookup(text) from public, anon, authenticated;
revoke all on function public.svc_log_login_attempt(text, boolean, text, text) from public, anon, authenticated;
revoke all on function public.svc_recent_failures(text, integer) from public, anon, authenticated;
revoke all on function public.svc_touch_login(uuid) from public, anon, authenticated;
revoke all on function public.svc_create_user(uuid, text, text, text, text, uuid, uuid, uuid, text, text, date) from public, anon, authenticated;

grant execute on function public.svc_login_lookup(text) to service_role;
grant execute on function public.svc_log_login_attempt(text, boolean, text, text) to service_role;
grant execute on function public.svc_recent_failures(text, integer) to service_role;
grant execute on function public.svc_touch_login(uuid) to service_role;
grant execute on function public.svc_create_user(uuid, text, text, text, text, uuid, uuid, uuid, text, text, date) to service_role;

grant usage on schema app to authenticated, service_role;
grant execute on function app.has_permission(uuid, text) to authenticated, service_role;
grant execute on function app.is_super_admin(uuid) to authenticated, service_role;
grant execute on function app.is_task_assignee(uuid, uuid) to authenticated, service_role;
grant execute on function app.can_read_task(uuid, uuid) to authenticated, service_role;
