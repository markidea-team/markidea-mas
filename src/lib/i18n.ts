import { cookies } from 'next/headers';

export type Locale = 'ar' | 'en';

export const LOCALE_COOKIE = 'mas_locale';

const dictionaries = {
  ar: {
    appName: 'ماركيديا',
    appSub: 'إدارة الوكالة',
    login: 'تسجيل الدخول',
    username: 'اسم المستخدم',
    password: 'كلمة المرور',
    signIn: 'دخول',
    signingIn: 'جاري الدخول…',
    loginHint: 'الحساب بيتعمل من مسؤول النظام. لو مش عندك حساب كلّم المدير.',
    loginError: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
    loginLocked: 'محاولات دخول كتير غلط. استنى ربع ساعة وجرب تاني.',
    loginNotConfigured: 'قاعدة البيانات لسه مش متوصلة. محتاج بيانات مشروع Supabase في ملف .env.local.',
    dashboard: 'الرئيسية',
    clients: 'العملاء',
    employees: 'الموظفين',
    tasks: 'المهام',
    notifications: 'الإشعارات',
    content: 'المحتوى',
    reports: 'التقارير',
    settings: 'الإعدادات',
    logout: 'تسجيل خروج',
    noPermission: 'مالكش صلاحية على الصفحة دي.',
    activeClients: 'عملاء نشطين',
    activeEmployees: 'موظفين شغالين',
    activeTasks: 'مهام شغالة',
    overdueTasks: 'مهام متأخرة',
    completedTasks: 'مهام خلصت',
    hoursThisMonth: 'ساعات الشهر',
    emptyClients: 'مفيش عملاء لسه.',
    emptyEmployees: 'مفيش موظفين لسه.',
    emptyTasks: 'مفيش مهام لسه.',
    emptyNotifications: 'مفيش إشعارات.',
    addLater: 'الإضافة والتعديل جايين في المرحلة الأولى.',
    search: 'بحث',
    all: 'الكل',
    client: 'العميل',
    status: 'الحالة',
    deadline: 'آخر ميعاد',
    assignee: 'المسؤول',
    department: 'القسم',
    role: 'الدور',
    lightMode: 'نهاري',
    darkMode: 'ليلي',
    language: 'English',
    you: 'حسابك',
    shellNotice: 'النسخة دي أساس شغال: الدخول، الأدوار، والقراءة من قاعدة البيانات. شاشات الإضافة والتعديل بتيجي في المرحلة الأولى.'
  },
  en: {
    appName: 'Markidea',
    appSub: 'Agency management',
    login: 'Sign in',
    username: 'Username',
    password: 'Password',
    signIn: 'Sign in',
    signingIn: 'Signing in…',
    loginHint: 'Accounts are created by the system administrator.',
    loginError: 'Wrong username or password.',
    loginLocked: 'Too many failed attempts. Try again in 15 minutes.',
    loginNotConfigured: 'The database is not connected yet. Add your Supabase project keys to .env.local.',
    dashboard: 'Dashboard',
    clients: 'Clients',
    employees: 'Employees',
    tasks: 'Tasks',
    notifications: 'Notifications',
    content: 'Content',
    reports: 'Reports',
    settings: 'Settings',
    logout: 'Sign out',
    noPermission: 'You do not have permission for this page.',
    activeClients: 'Active clients',
    activeEmployees: 'Active employees',
    activeTasks: 'Active tasks',
    overdueTasks: 'Overdue tasks',
    completedTasks: 'Completed tasks',
    hoursThisMonth: 'Hours this month',
    emptyClients: 'No clients yet.',
    emptyEmployees: 'No employees yet.',
    emptyTasks: 'No tasks yet.',
    emptyNotifications: 'No notifications.',
    addLater: 'Creating and editing arrive in phase 1.',
    search: 'Search',
    all: 'All',
    client: 'Client',
    status: 'Status',
    deadline: 'Deadline',
    assignee: 'Assignee',
    department: 'Department',
    role: 'Role',
    lightMode: 'Light',
    darkMode: 'Dark',
    language: 'العربية',
    you: 'Your account',
    shellNotice: 'This build is the working base: sign-in, roles and live reads from the database. Create and edit screens arrive in phase 1.'
  }
} as const;

export type Dict = (typeof dictionaries)['ar'];

export function getLocale(): Locale {
  const value = cookies().get(LOCALE_COOKIE)?.value;
  if (value === 'en' || value === 'ar') return value;
  return process.env.MAS_DEFAULT_LOCALE === 'en' ? 'en' : 'ar';
}

export function getDict(locale: Locale = getLocale()): Dict {
  return dictionaries[locale] as Dict;
}

export function dir(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}
