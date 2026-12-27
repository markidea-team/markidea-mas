import { getDict, getLocale } from '@/lib/i18n';
import { isConfigured } from '@/lib/env';
import LoginForm from './LoginForm';

export const dynamic = 'force-dynamic';

export default function LoginPage() {
  const dict = getDict();
  const locale = getLocale();

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-600 text-lg font-bold text-white">
            م
          </div>
          <div>
            <p className="text-lg font-bold leading-tight">{dict.appName}</p>
            <p className="text-sm text-ink-2">{dict.appSub}</p>
          </div>
        </div>

        <div className="card p-6 shadow-sm">
          <h1 className="mb-1 text-xl font-bold">{dict.login}</h1>
          <p className="mb-5 text-sm leading-6 text-ink-2">{dict.loginHint}</p>

          {!isConfigured() ? (
            <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
              {dict.loginNotConfigured}
            </p>
          ) : null}

          <LoginForm
            labels={{
              username: dict.username,
              password: dict.password,
              signIn: dict.signIn,
              signingIn: dict.signingIn
            }}
          />
        </div>

        <p className="mt-4 text-center text-xs text-ink-3" dir="ltr">
          {locale === 'ar' ? 'Markidea MAS' : 'Markidea MAS'}
        </p>
      </div>
    </main>
  );
}
