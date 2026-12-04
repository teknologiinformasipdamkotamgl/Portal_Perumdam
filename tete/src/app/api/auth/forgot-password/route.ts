import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';
import { getSessionUser } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = (body.email || '').trim().toLowerCase();

    if (!email) {
      return NextResponse.json(
        { success: false, error: 'Alamat email wajib diisi.' },
        { status: 400 }
      );
    }

    const session = await getSessionUser();
    const isAdmin = session?.role === 'ADMIN';

    const user = await prisma.user.findUnique({
      where: { email },
    });

    const genericMessage =
      'Jika email terdaftar, permintaan reset kata sandi telah dicatat. Silakan hubungi Administrator atau gunakan Portal SSO.';

    if (!user) {
      // Keamanan: Jangan ungkapkan apakah email terdaftar atau tidak
      return NextResponse.json({
        success: true,
        message: genericMessage,
      });
    }

    // Buat token reset acak (berlaku 1 jam)
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpires = new Date(Date.now() + 1000 * 60 * 60); // 1 jam

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken,
        resetTokenExpires,
      },
    });

    if (!isAdmin) {
      return NextResponse.json({
        success: true,
        message: genericMessage,
      });
    }

    const resetUrl = `/reset-password?token=${resetToken}`;

    return NextResponse.json({
      success: true,
      message: 'Token reset kata sandi berhasil dibuat.',
      resetToken,
      resetUrl,
      email: user.email,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

