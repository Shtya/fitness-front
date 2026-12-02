// /middleware.js
import { NextResponse } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { NAV_HREFS, getEffectiveNavHrefs, isPathLocked } from './lib/nav-access';

export { NAV_HREFS };

const intlMiddleware = createMiddleware({
  locales: ['en', 'ar'],
  defaultLocale: 'ar',
  localePrefix: 'always',
});

const LOCALES = ['en', 'ar'];
const UNAUTH_REDIRECT = '/auth';
const NO_ACCESS_REDIRECT = '/';

const PUBLIC_PREFIXES = [
  '/auth',
  '/public',
  '/thank-you',
  '/workspace',
  '/money',
  '/presentation',
  '/gym',
  '/open',
  '/particle-playground',
  '/dashboard/recipes',
  '/dashboard/my/recipes',
  '/', 
  /^\/form\/\d+\/submit(?:\/|$)/,
  /^\/workouts\/plans(?:\/|$)/, 
  /^\/(?!auth|dashboard|api|_next|favicon\.ico|public|thank-you|form|workouts)([^/]+)(?:\/|$)/,
];
 
function normalize(p) {
  if (!p) return '/';
  if (p !== '/' && p.endsWith('/')) return p.slice(0, -1);
  return p;
}
function getLocaleFromPath(pathname) {
  const seg = pathname.split('/').filter(Boolean);
  return seg.length && LOCALES.includes(seg[0]) ? seg[0] : null;
}
function stripLocale(pathname) {
  const seg = pathname.split('/').filter(Boolean);
  if (seg.length && LOCALES.includes(seg[0])) return '/' + seg.slice(1).join('/');
  return pathname || '/';
}
function withLocale(path, locale) {
  const p = normalize(path || '/');
  const l = locale || 'ar';
  return `/${l}${p === '/' ? '' : p}`;
}
function matchesPublic(pathNoLocale) {
  const p = normalize(pathNoLocale);
  for (const pref of PUBLIC_PREFIXES) {
    if (pref instanceof RegExp) {
      if (pref.test(p)) return true;
    } else {
      const n = normalize(pref);
      if (p === n || p.startsWith(n + '/')) return true;
    }
  }
  return false;
}
function isPathAllowed(pathNoLocale, allowed) {
  const path = normalize(pathNoLocale);
  for (const a of allowed) {
    const x = normalize(a);
    if (path === x) return true;
    if (x !== '/' && path.startsWith(x + '/')) return true;
  }
  return false;
}
function readUserCookie(req) {
  const raw = req.cookies.get('user')?.value;
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export default function middleware(req) {
  const { nextUrl } = req;
  const pathname = nextUrl.pathname;

  // The installed app (manifest start_url /open?source=pwa) must open with a page, not a 307:
  // on iPhone a redirected start page through the service worker could leave the app on a blank
  // screen with Safari's back / share bar. iOS keeps the start address it was installed with, so
  // answer /open itself (Arabic, like the default redirect) instead of changing the manifest.
  if (normalize(pathname) === '/open') {
    const url = nextUrl.clone();
    url.pathname = '/ar/open';
    return NextResponse.rewrite(url);
  }
  const currentLocale = getLocaleFromPath(pathname) || 'ar';

  // Always remove locale before checks to avoid loops
  const pathNoLocale = stripLocale(pathname);

  const user = readUserCookie(req);
  const role = user?.role || null;
  const locked = Array.isArray(user?.locked) ? user.locked : [];

  // Public routes → allow and pass through next-intl (locked pages still blocked for signed-in users)
  if (matchesPublic(pathNoLocale)) {
    const granted = Array.isArray(user?.granted) ? user.granted : [];
    if (role && isPathLocked(pathNoLocale, locked)) {
      const first = getEffectiveNavHrefs(role, user?.allowedPages, locked, granted)[0] || NO_ACCESS_REDIRECT;
      return NextResponse.redirect(new URL(withLocale(first, currentLocale), req.url));
    }
    return intlMiddleware(req);
  }

  if (!role) {
    const to = new URL(withLocale(UNAUTH_REDIRECT, currentLocale), req.url);
    // Preserve deep-link (path + query) so auth can return here after login
    const returnTo = `${pathNoLocale}${nextUrl.search || ''}`;
    if (returnTo && returnTo !== '/' && !returnTo.startsWith('/auth')) {
      to.searchParams.set('next', returnTo);
    }
    return NextResponse.redirect(to);
  }

  const granted = Array.isArray(user?.granted) ? user.granted : [];
  const allowed = getEffectiveNavHrefs(role, user?.allowedPages, locked, granted);
  if (!allowed.length) {
    return NextResponse.redirect(new URL(withLocale(NO_ACCESS_REDIRECT, currentLocale), req.url));
  }

  if (!isPathAllowed(pathNoLocale, allowed) || isPathLocked(pathNoLocale, locked)) {
    const first = allowed[0] || NO_ACCESS_REDIRECT;
    return NextResponse.redirect(new URL(withLocale(first, currentLocale), req.url));
  }

  // All good → let next-intl finalize locale handling
  return intlMiddleware(req);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
