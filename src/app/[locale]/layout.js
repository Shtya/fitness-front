import { Toaster } from 'react-hot-toast';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { notFound } from 'next/navigation';
import { routing } from '../../i18n/routing';
import { Inter, DM_Sans, Plus_Jakarta_Sans, Roboto_Mono, Space_Grotesk, Tajawal } from 'next/font/google';
import './globals.css';
import "./theme-tokens.css";
import "./ui-calm.css";

import React from 'react';
import Layout from '../../components/molecules/Layout';
import AddToHomeGuide from '@/components/atoms/AddToHomeGuide';
import OfflineSyncBoot from '@/components/offline/OfflineSyncBoot';
import ConfigAos from '@/config/Aos';

export const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const robotoMono = Roboto_Mono({
  variable: '--font-roboto-mono',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
});

export const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800', '900'],
  display: 'swap',
});

// Variable font on purpose: fixed weights make Google return /l/font?kit=…&skey= URLs
// that Turbopack's next/font loader cannot resolve (500 on every page).
const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
  display: 'swap',
});

// The English UI face for the whole system (text, titles, numbers). Variable font on purpose,
// see the note above. Arabic keeps Tajawal.
const jakarta = Plus_Jakarta_Sans({
  variable: '--font-jakarta',
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
});

const arabicFont = Tajawal({
  variable: '--font-arabic',
  subsets: ['arabic'],
  weight: ['300', '400', '500', '700', '800'],
  display: 'swap',
});

export function generateStaticParams() {
  return routing.locales.map(locale => ({ locale }));
}

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0b141a' },
  ],
  colorScheme: 'light dark',
  viewportFit: 'cover',
};

export const metadata = {
  manifest: '/manifest.json',
  title: 'so7bafit - Transform Your Body, Transform Your Life',
  description: 'Professional fitness coaching platform with personalized workout plans, nutrition tracking, and progress analytics. Join thousands achieving their fitness goals.',
  keywords: 'fitness, workout, nutrition, personal trainer, exercise, health, wellness, body transformation, muscle building, weight loss',
  verification: {
    google: 'google62432cad2b17f9f3.html',
  },
  appleWebApp: {
    capable: true,
    title: 'so7bafit',
    statusBarStyle: 'default',
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },

  openGraph: {
    title: 'so7bafit - Your Personal Fitness Revolution',
    description: 'AI-powered fitness coaching with personalized plans, real-time progress tracking, and expert guidance. Start your transformation journey today.',
    url: 'so7bafit.com',
    siteName: 'so7bafit Fitness Platform',
    locale: 'en_US',
    type: 'website',
  },

  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: ['/icons/icon-192.png'],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export default async function RootLayout({ children, params }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    <html translate='no' lang={locale} dir={locale == 'en' ? 'ltr' : 'rtl'} suppressHydrationWarning>
      <head>
        <link rel='manifest' href='/manifest.json' />
        <link rel='icon' href='/icons/favicon-32.png' sizes='32x32' type='image/png' />
        <link rel='apple-touch-icon' href='/icons/apple-touch-icon.png' sizes='180x180' />
        {/* Chrome fires beforeinstallprompt once, often before React has hydrated; keep it
            for the install sheet (components/atoms/AddToHomeGuide.jsx) instead of losing it. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__so7baInstallPrompt=e;window.dispatchEvent(new Event('so7ba:installprompt'));});",
          }}
        />
        {/* Blank-screen guard: when the app is reopened after being swiped away, a page whose
            scripts never start (an old saved copy, a stalled load) stays white. If React has not
            come alive after 9 s while the page is on screen, reload once from the network
            (__fresh tells the service worker to wait for it). Once per 2 minutes at most. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var K='so7ba:revived',W=9000;function check(){if(window.__so7baReady||document.visibilityState!=='visible')return;try{var last=+sessionStorage.getItem(K)||0;if(Date.now()-last<120000)return;sessionStorage.setItem(K,String(Date.now()));}catch(e){}var u=new URL(location.href);u.searchParams.set('__fresh',String(Date.now()));location.replace(u.toString());}var t=setTimeout(check,W);document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'&&!window.__so7baReady){clearTimeout(t);t=setTimeout(check,W);}});})();",
          }}
        />
      </head>

      <body className={`bg-[#fff] scroll ${arabicFont.variable} ${dmSans.variable} ${jakarta.variable} ${spaceGrotesk.variable} ${robotoMono.variable} ${inter.variable}`}>
        <NextIntlClientProvider locale={locale}>
          <Layout>
            {children}
            <AddToHomeGuide />
            <OfflineSyncBoot />
						<ConfigAos />
          </Layout>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
