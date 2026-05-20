import { RootProvider } from 'fumadocs-ui/provider/next';
import '../global.css';
import localFont from 'next/font/local';
import { i18nUI } from '@/lib/i18n';
import { ThemePatch } from '@/components/theme-patch';

const inter = localFont({
  src: '../../public/fonts/Inter-Variable.woff2',
  display: 'swap',
  weight: '100 900',
});

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  return (
    <html lang={lang} className={inter.className} suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <ThemePatch />
        <RootProvider i18n={i18nUI.provider(lang)}>{children}</RootProvider>
      </body>
    </html>
  );
}
