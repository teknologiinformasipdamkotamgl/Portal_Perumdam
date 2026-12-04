import { NextRequest, NextResponse } from 'next/server';
import { SigningOrchestratorService } from '@/services/signing-orchestrator.service';
import { getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    if (!hasPermission(session.role, 'SIGN_DOCUMENT')) {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak: Peran Anda tidak memiliki hak akses penandatanganan dokumen.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { documentId, userId, signatureImg } = body;

    if (!documentId || !userId || !signatureImg) {
      return NextResponse.json(
        { success: false, error: 'documentId, userId, dan signatureImg wajib diisi.' },
        { status: 400 }
      );
    }

    // Hanya ADMIN yang diizinkan melakukan simulasi tanda tangan atas nama user lain (untuk mode demo/QA)
    if (session.role !== 'ADMIN' && session.id !== userId) {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak: Anda hanya dapat menandatangani atas nama akun Anda sendiri.' },
        { status: 403 }
      );
    }

    const ipAddress =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      req.headers.get('x-real-ip') ||
      '127.0.0.1';
    const userAgent = req.headers.get('user-agent') || 'Browser';

    const result = await SigningOrchestratorService.executeSigningFlow({
      documentId,
      userId,
      signatureImg,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: result });
  } catch (error: any) {
    console.error('Error saat menandatangani dokumen:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 400 }
    );
  }
}

