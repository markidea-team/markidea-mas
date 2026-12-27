# ماركيديا MAS — نظام إدارة الوكالة

Next.js 14 (App Router) + Supabase (Postgres + Auth) + Google Drive (ملفات وباك أب).
الواجهة عربية RTL افتراضيًا، وإنجليزي LTR اختياريًا من نفس الشاشة.

## اللي موجود في النسخة دي (المرحلة صفر)

- شاشة دخول بـ**اسم المستخدم وكلمة المرور** (مش إيميل، ومفيش تسجيل ذاتي).
- شل كامل: سايدبار قابل للطي، توب بار، وضع ليلي/نهاري، تبديل اللغة، مركز إشعارات، خروج.
- قراءة حقيقية من قاعدة البيانات: عدادات الرئيسية، قائمة العملاء، الموظفين، المهام، الإشعارات.
- الـschema كامل (٢٥ جدول) + RLS + بيانات الأدوار والصلاحيات.

شاشات الإضافة والتعديل والتايمر والبلانر بتيجي في المرحلة الأولى (٥ يناير).

## التشغيل

```bash
npm install
cp .env.example .env.local     # واملأ بيانات مشروع Supabase
```

### ١. مشروع Supabase (مجاني، من غير كارت)

1. اعمل مشروع جديد على supabase.com (اختر منطقة قريبة: eu-central-1).
2. من **SQL Editor** شغّل الملفات بالترتيب:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_rls.sql`
   - `supabase/migrations/0003_seed.sql`
   - `supabase/migrations/0004_storage_and_time_policy.sql`
   - `supabase/migrations/0005_task_update_guard.sql`
3. من **Authentication → Providers → Email**: اقفل خيار *Enable sign-ups* (الحسابات بتتعمل من السكربت بس).
4. من **Project Settings → API** خد `Project URL`, `anon key`, `service_role key` وحطهم في `.env.local`.

### ٢. أول حساب (مدير النظام)

```bash
MAS_USER_PASSWORD='كلمة-مرور-طويلة-جديدة' node scripts/create-user.mjs \
  --username ahmed --name "أحمد عبد العزيز" --role super_admin
```

كلمة المرور بتتقرأ من متغير البيئة أو من stdin، ومش بتتطبع ولا بتتكتب في أي ملف.
كل حساب جديد بيبدأ بـ `must_change_password = true`.

باقي الموظفين بيتعملوا من نفس السكربت دلوقتي، ومن شاشة الموظفين جوه السيستم بعد المرحلة الأولى:

```bash
MAS_USER_PASSWORD='...' node scripts/create-user.mjs \
  --username sara --name "سارة محمد" --role employee \
  --department <department-uuid> --job-title <job-title-uuid> --team-leader <user-uuid>
```

### ٣. تشغيل محلي

```bash
npm run dev      # http://localhost:3000
npm run build    # تأكيد إن المشروع بيبني
```

### ٤. النشر على Vercel (مجاني)

1. ارفع المجلد على GitHub (ريبو خاص).
2. من Vercel: New Project → اختار الريبو → Framework: Next.js.
3. حط نفس متغيرات `.env.local` في **Environment Variables**.
4. Deploy. اللينك بيكون `https://<project>.vercel.app`.

## بنية المشروع

```
src/
  app/
    login/            شاشة الدخول + server action (يوزرنيم ← auth ← جلسة)
    (app)/            كل الصفحات اللي بعد الدخول (شل واحد)
      dashboard/ clients/ employees/ tasks/ notifications/
    actions.ts        تبديل اللغة + الخروج
  components/         Sidebar, Topbar, icons
  lib/
    auth.ts           قراءة المستخدم الحالي وصلاحياته (مرة واحدة لكل request)
    permissions.ts    مفاتيح الصلاحيات المشتركة
    i18n.ts           القواميس (ar/en) واتجاه الصفحة
    supabase/         server / admin clients
  middleware.ts       تحديث الجلسة + حماية المسارات
supabase/migrations/  0001 schema · 0002 RLS · 0003 seed · 0004 storage · 0005 guard
docs/deploy-runbook.md  خطوات النشر والتحقق خطوة بخطوة
scripts/create-user.mjs
```

## قواعد ثابتة في التصميم

- كل الحسابات بتتعمل بواسطة مدير النظام؛ مفيش تسجيل ذاتي ولا دعوات بالإيميل.
- الصلاحيات = صلاحيات الدور + استثناءات لكل مستخدم (`user_permissions` grant/deny).
- الحذف ناعم (`deleted_at`) للعملاء والموظفين والمهام؛ مفيش حذف نهائي لسجل فيه تاريخ.
- التايمر بيتخزن كـ timestamps في الداتابيز، وسيشن واحد شغال لكل موظف مفروض بـ unique index.
- أي تعديل يدوي على الساعات لازم يكون `source = 'manual'` ومعاه سبب (`adjustment_reason`).
