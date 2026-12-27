-- ============================================================
--  Markidea MAS — reference data (safe to re-run)
-- ============================================================

insert into public.roles (key, name_ar, name_en, rank) values
  ('super_admin', 'مدير النظام', 'Super Admin', 40),
  ('manager',     'مدير',        'Manager',     30),
  ('team_leader', 'قائد فريق',   'Team Leader', 20),
  ('employee',    'موظف',        'Employee',    10)
on conflict (key) do update
  set name_ar = excluded.name_ar, name_en = excluded.name_en, rank = excluded.rank;

insert into public.permissions (key, module, label_ar, label_en) values
  ('dashboard.view', 'dashboard', 'عرض الرئيسية',            'View dashboard'),
  ('clients.read',   'clients',   'عرض العملاء',             'View clients'),
  ('clients.write',  'clients',   'إضافة وتعديل العملاء',    'Manage clients'),
  ('employees.read', 'employees', 'عرض الموظفين',            'View employees'),
  ('employees.write','employees', 'تعديل بيانات الموظفين',   'Edit employee profiles'),
  ('users.manage',   'users',     'إدارة الحسابات والصلاحيات','Manage accounts and permissions'),
  ('tasks.read',     'tasks',     'عرض كل المهام',           'View all tasks'),
  ('tasks.read_own', 'tasks',     'عرض مهامي',               'View own tasks'),
  ('tasks.write',    'tasks',     'إنشاء وتعديل المهام',     'Create and edit tasks'),
  ('tasks.assign',   'tasks',     'إسناد المهام',            'Assign tasks'),
  ('time.track',     'time',      'تسجيل ساعات العمل',       'Track working time'),
  ('time.approve',   'time',      'تعديل واعتماد الساعات',   'Adjust and approve time'),
  ('content.read',   'content',   'عرض خطط المحتوى',         'View content plans'),
  ('content.write',  'content',   'إدارة خطط المحتوى',       'Manage content plans'),
  ('reports.read',   'reports',   'عرض التقارير',            'View reports'),
  ('settings.manage','settings',  'إدارة إعدادات النظام',    'Manage system settings')
on conflict (key) do update
  set module = excluded.module, label_ar = excluded.label_ar, label_en = excluded.label_en;

-- Super Admin: everything
insert into public.role_permissions (role_id, permission_key)
select r.id, p.key from public.roles r cross join public.permissions p
where r.key = 'super_admin'
on conflict do nothing;

-- Manager: everything except account administration
insert into public.role_permissions (role_id, permission_key)
select r.id, p.key from public.roles r join public.permissions p on true
where r.key = 'manager'
  and p.key <> 'users.manage'
on conflict do nothing;

-- Team Leader: own team's work, review and time approval
insert into public.role_permissions (role_id, permission_key)
select r.id, k.key
from public.roles r
join (values
  ('dashboard.view'), ('clients.read'), ('employees.read'),
  ('tasks.read'), ('tasks.read_own'), ('tasks.write'), ('tasks.assign'),
  ('time.track'), ('time.approve'),
  ('content.read'), ('content.write'), ('reports.read')
) as k(key) on true
where r.key = 'team_leader'
on conflict do nothing;

-- Employee: personal work only
insert into public.role_permissions (role_id, permission_key)
select r.id, k.key
from public.roles r
join (values
  ('dashboard.view'), ('tasks.read_own'), ('time.track'), ('content.read')
) as k(key) on true
where r.key = 'employee'
on conflict do nothing;

insert into public.departments (name_ar, name_en) values
  ('تصميم جرافيك', 'Graphic Design'),
  ('مونتاج فيديو', 'Video Editing'),
  ('كتابة محتوى', 'Copywriting'),
  ('ميديا باينج', 'Media Buying'),
  ('إدارة حسابات', 'Account Management'),
  ('إدارة سوشيال ميديا', 'Social Media Management'),
  ('إدارة', 'Administration')
on conflict do nothing;

insert into public.job_titles (name_ar, name_en, department_id)
select v.name_ar, v.name_en, d.id
from (values
  ('مصمم جرافيك', 'Graphic Designer', 'تصميم جرافيك'),
  ('مونتير', 'Video Editor', 'مونتاج فيديو'),
  ('كاتب محتوى', 'Copywriter', 'كتابة محتوى'),
  ('ميديا باير', 'Media Buyer', 'ميديا باينج'),
  ('مدير حسابات', 'Account Manager', 'إدارة حسابات'),
  ('مسؤول سوشيال ميديا', 'Social Media Manager', 'إدارة سوشيال ميديا'),
  ('مدير إداري', 'Administrator', 'إدارة')
) as v(name_ar, name_en, dept)
join public.departments d on d.name_ar = v.dept and d.deleted_at is null
where not exists (select 1 from public.job_titles jt where jt.name_ar = v.name_ar);

insert into public.social_platforms (key, name_ar, name_en, sort_order) values
  ('facebook',  'فيسبوك',   'Facebook',  10),
  ('instagram', 'إنستجرام', 'Instagram', 20),
  ('tiktok',    'تيك توك',  'TikTok',    30),
  ('linkedin',  'لينكد إن', 'LinkedIn',  40),
  ('youtube',   'يوتيوب',   'YouTube',   50),
  ('snapchat',  'سناب شات', 'Snapchat',  60),
  ('other',     'أخرى',     'Other',     70)
on conflict (key) do update
  set name_ar = excluded.name_ar, name_en = excluded.name_en, sort_order = excluded.sort_order;

insert into public.content_types (key, name_ar, name_en, sort_order) values
  ('static_design', 'تصميم ثابت', 'Static design', 10),
  ('carousel',      'كاروسيل',    'Carousel',      20),
  ('reel',          'ريل',        'Reel',          30),
  ('video',         'فيديو',      'Video',         40),
  ('story',         'ستوري',      'Story',         50),
  ('other',         'أخرى',       'Other',         60)
on conflict (key) do update
  set name_ar = excluded.name_ar, name_en = excluded.name_en, sort_order = excluded.sort_order;

insert into public.content_statuses (key, name_ar, name_en, color, sort_order) values
  ('planned',          'مخطط',           'Planned',          '#94a3b8', 10),
  ('in_progress',      'جاري التنفيذ',   'In progress',      '#2563eb', 20),
  ('under_review',     'تحت المراجعة',   'Under review',     '#a855f7', 30),
  ('changes_required', 'مطلوب تعديلات',  'Changes required', '#f97316', 40),
  ('approved',         'معتمد',          'Approved',         '#0ea5e9', 50),
  ('scheduled',        'مجدول',          'Scheduled',        '#14b8a6', 60),
  ('published',        'منشور',          'Published',        '#16a34a', 70)
on conflict (key) do update
  set name_ar = excluded.name_ar, name_en = excluded.name_en,
      color = excluded.color, sort_order = excluded.sort_order;

insert into public.task_statuses (key, name_ar, name_en, color, sort_order, is_terminal) values
  ('todo',         'للتنفيذ',        'To do',        '#94a3b8', 10, false),
  ('in_progress',  'جاري التنفيذ',   'In progress',  '#2563eb', 20, false),
  ('under_review', 'تحت المراجعة',   'Under review', '#a855f7', 30, false),
  ('on_hold',      'معلق',           'On hold',      '#f59e0b', 40, false),
  ('completed',    'مكتمل',          'Completed',    '#16a34a', 50, true),
  ('cancelled',    'ملغي',           'Cancelled',    '#ef4444', 60, true)
on conflict (key) do update
  set name_ar = excluded.name_ar, name_en = excluded.name_en, color = excluded.color,
      sort_order = excluded.sort_order, is_terminal = excluded.is_terminal;

insert into public.system_settings (key, value) values
  ('company', '{"name_ar": "ماركيديا للتسويق والدعاية", "name_en": "Markidea", "timezone": "Africa/Cairo", "currency": "EGP", "locale": "ar"}'::jsonb),
  ('work_rules', '{"workday_minutes": 480, "week_start": 6, "one_timer_per_employee": true}'::jsonb),
  ('backup', '{"enabled": false, "drive_folder_id": null, "retention_days": 30}'::jsonb)
on conflict (key) do update set value = excluded.value;
