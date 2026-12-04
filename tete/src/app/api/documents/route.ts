import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { SigningOrchestratorService } from '@/services/signing-orchestrator.service';
import { getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    const canViewAll = hasPermission(session.role, 'VIEW_ALL_DOCUMENTS');

    const documents = await prisma.document.findMany({
      where: canViewAll
        ? {}
        : {
            signers: {
              some: {
                userId: session.id,
              },
            },
          },
      orderBy: { createdAt: 'desc' },
      include: {
        signers: {
          orderBy: { signOrder: 'asc' },
          include: {
            user: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: documents });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' },
        { status: 401 }
      );
    }

    if (!hasPermission(session.role, 'INITIATE_DOCUMENT')) {
      return NextResponse.json(
        { success: false, error: 'Akses ditolak: Anda tidak memiliki wewenang untuk membuat dokumen baru.' },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const title = formData.get('title') as string;
    const signersJson = formData.get('signers') as string;
    const file = formData.get('file') as File | null;

    if (!title || !file) {
      return NextResponse.json(
        { success: false, error: 'Judul dan berkas PDF wajib diisi.' },
        { status: 400 }
      );
    }

    const signers = signersJson ? JSON.parse(signersJson) : [];
    const arrayBuffer = await file.arrayBuffer();
    const pdfBuffer = Buffer.from(arrayBuffer);

    const document = await SigningOrchestratorService.createDocumentWithSigners({
      title,
      pdfBuffer,
      signers,
    });

    return NextResponse.json({ success: true, data: document });
  } catch (error: any) {
    console.error('Error saat membuat dokumen:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

