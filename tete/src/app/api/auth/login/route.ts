import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { AUTH_COOKIE_NAME } from '@/lib/auth';
import { signSessionCookie } from '@/lib/session-token';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password } = body;

    const identifier = (username || body.email || '').trim().toLowerCase();

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, error: 'Username/Email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    // Cari user berdasarkan email atau username (NIK atau keyword)
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier },
          { email: `${identifier}@perumdam.co.id` },
          ...(identifier === 'admin' ? [{ email: 'admin@internal.corp' }] : []),
          ...(identifier === 'direktur' ? [{ email: 'direktur@perumdam.co.id' }] : []),
        ],
      },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Email atau kata sandi tidak cocok.' },
        { status: 401 }
      );
    }

    if (user.isActive === false) {
      return NextResponse.json(
        {
          success: false,
          error: 'Akun Anda telah dinonaktifkan oleh Administrator.',
        },
        { status: 403 }
      );
    }

    if (!user.password) {
      return NextResponse.json(
        { success: false, error: 'Akun belum memiliki kata sandi. Silakan login melalui Portal SSO.' },
        { status: 401 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return NextResponse.json(
        { success: false, error: 'Email atau kata sandi tidak cocok.' },
        { status: 401 }
      );
    }

    const sessionData = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
    };

    const response = NextResponse.json({
      success: true,
      message: 'Berhasil masuk ke sistem.',
      user: sessionData,
    });

    const signedToken = await signSessionCookie(sessionData);
    const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
    const isHttps = (process.env.APP_URL || process.env.NEXT_PUBLIC_TETE_URL || '').startsWith('https://');

    // Simpan ke HTTP-only cookie selama 7 hari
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

