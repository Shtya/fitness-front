import { NextResponse } from 'next/server';
import { hasPersonalWorkouts } from '@/lib/nav-access';

export async function POST(req) {
  try {
    const { accessToken } = await req.json();

    if (!accessToken) {
      return NextResponse.json({ message: 'Missing access token' }, { status: 400 });
    }

    const backendUrl = process.env.NEXT_PUBLIC_BASE_URL;
    if (!backendUrl) {
      return NextResponse.json({ message: 'Authentication service is unavailable' }, { status: 503 });
    }
    const verify = await fetch(`${backendUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
    if (!verify.ok) {
      return NextResponse.json({ message: 'Invalid session' }, { status: 401 });
    }
    const verifiedUser = await verify.json();
    if (!verifiedUser?.id || !verifiedUser?.role) {
      return NextResponse.json({ message: 'Invalid user session' }, { status: 401 });
    }

    const cookieUser = { id: verifiedUser.id, role: verifiedUser.role };
    if (Array.isArray(verifiedUser.allowedPages) && verifiedUser.allowedPages.length) {
      cookieUser.allowedPages = verifiedUser.allowedPages;
    }
    if (Array.isArray(verifiedUser.pageAccess?.locked) && verifiedUser.pageAccess.locked.length) {
      cookieUser.locked = verifiedUser.pageAccess.locked;
    }
    if (Array.isArray(verifiedUser.pageAccess?.granted) && verifiedUser.pageAccess.granted.length) {
      cookieUser.granted = verifiedUser.pageAccess.granted;
    }
    if (hasPersonalWorkouts(verifiedUser.email) && verifiedUser.role !== 'client') {
      cookieUser.granted = [...new Set([...(cookieUser.granted || []), 'myWorkouts'])];
    }
    const res = NextResponse.json({ ok: true, user: cookieUser });
    // Matches the refresh token's life (JWT_REFRESH_EXPIRE, 30d): a one-week cookie sent people
    // with valid tokens back to /auth every week. The app re-issues it while in use.
    const maxAge = 60 * 60 * 24 * 30;

    res.cookies.set('user', JSON.stringify(cookieUser), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge,
    });

    return res;
  } catch (err) {
    console.error('Error setting cookie:', err);
    return NextResponse.json({ message: 'Unexpected error' }, { status: 500 });
  }
}
