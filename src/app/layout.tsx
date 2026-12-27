import type { Metadata } from 'next';
import './globals.css';
import { dir, getLocale } from '@/lib/i18n';

export const metadata: Metadata = {
  title: 'ماركيديا | إدارة الوكالة',
  description: 'نظام إدارة الوكالة: عملاء، محتوى شهري، مهام، وساعات شغل.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = getLocale();

  return (
    <html lang={locale} dir={dir(locale)}  suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;600;700&display=swap"
        />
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
