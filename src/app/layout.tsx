import type { Metadata } from 'next';
import { Alexandria } from 'next/font/google';
import './globals.css';
import { dir, getLocale } from '@/lib/i18n';

const alexandria = Alexandria({
  subsets: ['arabic', 'latin'],
  weight: ['300', '400', '600', '700'],
  variable: '--font-sans',
  display: 'swap'
});

export const metadata: Metadata = {
  title: 'ماركيديا | إدارة الوكالة',
  description: 'نظام إدارة الوكالة: عملاء، محتوى شهري، مهام، وساعات شغل.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = getLocale();

  return (
    <html lang={locale} dir={dir(locale)} className={alexandria.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('mas_theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`
          }}
        />
      </head>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
