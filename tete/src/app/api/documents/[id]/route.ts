import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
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
          orderBy: { signOrder: 'asc' },
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true },
            },
            signatureFields: true,
          },
        },
        signatureFields: true,
        auditLogs: {
          orderBy: { createdAt: 'desc' },
          include: {
            actor: {
              select: { id: true, name: true, role: true },
            },
          },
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
        { success: false, error: 'Akses ditolak: Anda tidak memiliki izin untuk melihat dokumen ini.' },
        { status: 403 }
      );
    }

    return NextResponse.json({ success: true, data: document });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

