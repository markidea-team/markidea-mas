# Runbook النشر — من صفر للينك شغال

الوقت المتوقع: ٢٥–٤٠ دقيقة، معظمه انتظار تأكيد الإيميلات.

## ١. Supabase

1. `supabase.com` → New project. الاسم: `markidea-mas`. المنطقة: `eu-central-1`. باسورد الداتابيز يتولّد ويتحفظ في vault.
2. **SQL Editor** → شغّل بالترتيب: `0001_schema.sql` · `0002_rls.sql` · `0003_seed.sql` · `0004_storage_and_time_policy.sql` · `0005_task_update_guard.sql`.
3. **Authentication → Providers → Email**: اقفل *Enable sign-ups*.
4. **Authentication → URL Configuration**: `Site URL` = لينك Vercel، و`Redirect URLs` نفس اللينك + `/login`.
5. **Project Settings → API**: انسخ `Project URL` و`anon public` و`service_role`.

## ٢. Vercel

1. ارفع المشروع على GitHub (ريبو خاص): `git init && git add -A && git commit -m "phase 1"` ثم `gh repo create` أو من الواجهة.
2. `vercel.com` → New Project → اختار الريبو → Framework: Next.js → Deploy.
3. **Settings → Environment Variables** (Production + Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `MAS_DEFAULT_LOCALE=ar`
4. أعد النشر بعد إضافة المتغيرات (Redeploy).

## ٣. أول حساب (مدير النظام)

محليًا مع نفس `.env.local`:

```bash
MAS_USER_PASSWORD='<كلمة مرور عشوائية ٢٠+ حرف>' node scripts/create-user.mjs \
  --username <username> --name "أحمد عبد العزيز" --role super_admin
```

- الباسورد بيتقرأ من env أو stdin، ومش بيتطبع ولا بيتكتب في أي ملف.
- الحساب بيبدأ `must_change_password = true`.

## ٤. التحقق بعد النشر

- افتح اللينك → لازم يحوّلك على `/login`.
- دخول بيوزرنيم وباسورد → الرئيسية بأرقام أصفار (طبيعي، مفيش بيانات).
- الإعدادات → أضف قسم ومسمى لو محتاج.
- الموظفين → أنشئ حساب موظف، ودخول بيه في نافذة خاصة: لازم يشوف "مهامي" بس، ومن غير "العملاء" ولا "الموظفين".
- اعمل عميل → مهمة → ابدأ التايمر → اقفل الصفحة وارجع: الوقت لازم يكون ماشي من نفس نقطة البداية.
- جرّب تايمر تاني على مهمة تانية: لازم يرفض (تايمر شغال بالفعل).

## ٥. لو حصلت مشكلة

- **500 بعد الدخول**: متغيرات البيئة ناقصة أو الميجريشنز مش متشغلة.
- **كل الصفحات فاضية**: RLS واقف صح بس المستخدم من غير صلاحيات — راجع `role_permissions`.
- **الدخول بيرجع لنفس الصفحة**: `Site URL` في Supabase مش مطابق للينك Vercel.
