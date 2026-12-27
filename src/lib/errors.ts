const messages: Record<string, string> = {
  required: 'فيه حقول مطلوبة فاضية.',
  username_taken: 'اسم المستخدم ده متاخد.',
  username_shape: 'اسم المستخدم لازم ٣–٣٢ حرف: حروف إنجليزي صغيرة، أرقام، أو . _ -',
  weak_password: 'كلمة المرور لازم ١٢ حرف على الأقل.',
  forbidden: 'مالكش صلاحية تعمل العملية دي.',
  not_found: 'الحاجة دي مش موجودة.',
  save_failed: 'الحفظ فشل. جرّب تاني.',
  timer_running: 'فيه تايمر شغال بالفعل. اقفله الأول.',
  no_open_timer: 'مفيش تايمر شغال.',
  reason_required: 'التعديل اليدوي محتاج سبب.',
  db: 'حصل خطأ في قاعدة البيانات.'
};

export function errorMessage(code: string | undefined): string | null {
  if (!code) return null;
  return messages[code] ?? messages.db;
}
