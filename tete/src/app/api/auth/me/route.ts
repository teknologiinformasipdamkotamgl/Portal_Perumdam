import { NextResponse } from 'next/server';
import { getSessionUser, AUTH_COOKIE_NAME } from '@/lib/auth';
import { signSessionCookie } from '@/lib/session-token';

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      const response = NextResponse.json(
        { success: false, error: 'Sesi tidak valid atau telah berakhir.', user: null },
        { status: 401 }
      );
      response.cookies.set({
        name: AUTH_COOKIE_NAME,
        value: '',
        path: '/',
        maxAge: 0,
        expires: new Date(0),
      });
      return response;
    }
    const response = NextResponse.json({
      success: true,
      user,
    });
    // Sinkronisasi cookie auth_session lokal tertandatangan dari SSO
    const signedToken = await signSessionCookie(user);
    const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
    const isHttps = (process.env.APP_URL || process.env.NEXT_PUBLIC_TETE_URL || '').startsWith('https://');
    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: signedToken,
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      ...(cookieDomain ? { domain: cookieDomain } : {}),
    });
    return response;
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

