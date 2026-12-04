import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { downloadFileFromStorage } from '@/lib/storage';
import { getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    const { id } = await params;

    const document = await prisma.document.findUnique({
      where: { id },
      include: {
        signers: {
          select: { userId: true },
        },
      },
    });

    if (!document) {
      return NextResponse.json(
        { success: false, error: 'Dokumen tidak ditemukan.' },
        { status: 404 }
      );
    }

    const canViewAll = hasPermission(session.role, 'VIEW_ALL_DOCUMENTS');
    const isSigner = document.signers.some((s) => s.userId === session.id);

    if (!canViewAll && !isSigner) {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak: Anda tidak memiliki izin untuk mengunduh dokumen ini.' },
        { status: 403 }
      );
    }

    // Prioritaskan berkas final jika sudah ada, atau intermediate terakhir, atau berkas asli
    const targetFilePath =
      document.fileFinalPath ||
      document.fileCurrentPath ||
      document.fileOriginalPath;

    const pdfBuffer = await downloadFileFromStorage(targetFilePath);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${encodeURIComponent(document.title)}.pdf"`,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
